import { createHash } from "node:crypto";
import { z } from "zod";
import {
  canAddClaimEvidence, canReviewClaimQuote, claimEvidenceInput, claimPageNumber, claimPageSize, claimStatus,
  claimQuoteAcceptanceInput, discloseClaimsPage, readClaimDetail, readClaimEvidenceReceipt,
  readClaimPage, readClaimQuoteAcceptanceReceipt, readClaimQuoteReview, readClaimQuotes,
  type AccountClaimView, type ClaimStatus,
} from "../../../../lib/account-claims.ts";
import { getAccountConfig } from "../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../server/account/session.ts";

const selectionSchema = z.strictObject({
  page: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(claimPageNumber).optional(),
  claim: z.uuid().transform((id) => id.toLowerCase()).optional(),
  status: claimStatus.optional(),
}).refine(({ page, claim }) => !claim || page !== undefined);

const unavailable = "Claims are temporarily unavailable. Please try again.";
const signIn = "Sign in to view your claims.";
const missing = "This claim is unavailable.";
const evidenceClosed = "This claim no longer accepts notes or this request could not be repeated.";
const evidenceUnavailable = "We could not confirm whether the note was saved. Try again with the same note.";
const quoteChanged = "This quote can no longer be accepted. Refresh the service quotes and review the current version.";
const quoteUnavailable = "We could not confirm the acceptance. Refresh your service quotes to check its status.";
const maxClaimBodyBytes = 8_192;
type ClaimUpstreamWrite = { body?: object; successStatuses: readonly number[] };

class ClaimReadError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(unavailable);
    this.status = status;
  }
}

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function quoteAcceptanceEnabled() {
  return process.env.MEMORA_ACCOUNT_CLAIM_QUOTE_ACCEPTANCE === "true";
}

function reviewClaimQuote(
  payload: unknown,
  claim: Parameters<typeof readClaimQuoteReview>[1],
) {
  if (!canReviewClaimQuote(claim)) return undefined;
  const review = readClaimQuoteReview(payload, claim, Date.now());
  if (!review) return undefined;
  const snapshot = createHash("sha256")
    .update(JSON.stringify({ claimId: claim.claimId, orderId: claim.orderId, ...review }))
    .digest("hex");
  return { terms: review.terms, snapshot };
}

function claimsUpstream(request: Request, baseUrl: string, accessToken: string, accessExpiresAt: number) {
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]);
  return async function send(path: string, write?: ClaimUpstreamWrite): Promise<unknown> {
    signal.throwIfAborted();
    if (accessExpiresAt <= Date.now()) throw new ClaimReadError(401);
    const body = write?.body;
    const response = await fetch(`${baseUrl}${path}`, {
      method: write ? "POST" : "GET",
      headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}`, ...(body && { "Content-Type": "application/json" }) },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store", credentials: "omit", redirect: "error", signal,
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      throw new ClaimReadError(response.status);
    }
    if (write && !write.successStatuses.includes(response.status)) throw new ClaimReadError(502);
    const data: unknown = await response.json();
    signal.throwIfAborted();
    return data;
  };
}

async function loadClaimPage(read: ReturnType<typeof claimsUpstream>, page: number, status?: ClaimStatus) {
  const query = new URLSearchParams({ page: String(page), limit: String(claimPageSize) });
  if (status) query.set("status", status);
  return readClaimPage(await read(`/claims?${query}`), page, status);
}

export async function GET(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: unavailable }, 503);
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: signIn }, 401);

  const query = new URL(request.url).searchParams;
  const selection = selectionSchema.safeParse(Object.fromEntries(query));
  if (!selection.success || query.size !== new Set(query.keys()).size) {
    return respond({ error: "Choose a valid claim, page or status." }, 400);
  }

  const { page = 1, claim, status } = selection.data;
  const read = claimsUpstream(request, config.baseUrl, session.accessToken, session.accessExpiresAt);

  try {
    const pageData = await loadClaimPage(read, page, status);
    if (!claim) return respond(discloseClaimsPage(pageData));

    const selected = pageData.proofs.find(({ claimId }) => claimId === claim);
    if (!selected) return respond({ error: missing }, 404);

    const path = `/claims/${selected.claimId}`;
    const detail = readClaimDetail(await read(path), selected);
    if (!detail) return respond({ error: missing }, 404);
    let quotes: AccountClaimView["quotes"];
    try {
      const payload = await read(`${path}/quotes`);
      const items = readClaimQuotes(payload, selected);
      const review = quoteAcceptanceEnabled() ? reviewClaimQuote(payload, { ...selected, ...detail.summary }) : undefined;
      quotes = { state: "ready", items, ...(review && { review }) };
    } catch (error) {
      if (request.signal.aborted || (error instanceof ClaimReadError && error.status === 401)) throw error;
      quotes = { state: "unavailable" };
    }
    return respond({ detail, quotes });
  } catch (error) {
    if (error instanceof ClaimReadError) {
      if (error.status === 401) return respond({ error: signIn }, 401);
      if (claim && [403, 404].includes(error.status)) return respond({ error: missing }, 404);
      if (error.status === 403) return respond({ error: "This account cannot view claims." }, 403);
    }
    return respond({ error: unavailable }, 502);
  }
}

async function readClaimForm(request: Request) {
  const contentType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json" || Number(request.headers.get("Content-Length")) > maxClaimBodyBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode()) as unknown;
      length += value.byteLength;
      if (length > maxClaimBodyBytes) return null;
      body += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

async function acceptClaimQuote(
  form: z.infer<typeof claimQuoteAcceptanceInput>, send: ReturnType<typeof claimsUpstream>,
) {
  const { claimId, page, listStatus, quoteId, snapshot } = form;
  try {
    const { proofs } = await loadClaimPage(send, page, listStatus);
    const selected = proofs.find((claim) => claim.claimId === claimId);
    if (!selected) return respond({ error: missing }, 404);
    const path = `/claims/${selected.claimId}`;
    const detail = readClaimDetail(await send(path), selected);
    if (!detail) return respond({ error: missing }, 404);
    if (!canReviewClaimQuote(detail.summary)) return respond({ error: quoteChanged }, 409);
    const payload = await send(`${path}/quotes`);
    const review = reviewClaimQuote(payload, { ...selected, ...detail.summary });
    if (review?.terms.quoteId !== quoteId || review.snapshot !== snapshot) {
      return respond({ error: quoteChanged }, 409);
    }
    // The Swagger documents 200; the POST controller can return Nest's default 201.
    const receipt = await send(`${path}/quotes/${quoteId}/accept`, { successStatuses: [200, 201] });
    return respond(readClaimQuoteAcceptanceReceipt(receipt, quoteId));
  } catch (error) {
    if (error instanceof ClaimReadError) {
      if (error.status === 401) return respond({ error: "Sign in again to accept this quote." }, 401);
      if ([403, 404].includes(error.status)) return respond({ error: missing }, 404);
      if ([400, 409, 422].includes(error.status)) return respond({ error: quoteChanged }, 409);
      if (error.status === 429) return respond({ error: "Too many attempts. Wait a moment, then try again." }, 429);
    }
    return respond({ error: quoteUnavailable }, 502);
  }
}

export async function POST(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: evidenceUnavailable }, 503);
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return respond({ error: "This account request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: "Sign in again to update this claim." }, 401);
  if (url.search) return respond({ error: "Choose a valid claim update." }, 400);
  const payload = await readClaimForm(request);
  const send = claimsUpstream(request, config.baseUrl, session.accessToken, session.accessExpiresAt);
  if (z.object({ action: z.literal("acceptQuote") }).safeParse(payload).success) {
    if (!quoteAcceptanceEnabled()) return respond({ error: "Quote acceptance is unavailable." }, 404);
    const acceptance = claimQuoteAcceptanceInput.safeParse(payload);
    if (!acceptance.success) return respond({ error: "Review the current quote and confirm the charges." }, 400);
    return acceptClaimQuote(acceptance.data, send);
  }
  const form = claimEvidenceInput.safeParse(payload);
  if (!form.success) return respond({ error: "Enter a note of up to 1,000 characters for a valid claim." }, 400);
  const { claimId, page, listStatus, requestId, evidenceNote } = form.data;
  try {
    const pageData = await loadClaimPage(send, page, listStatus);
    const selected = pageData.proofs.find((claim) => claim.claimId === claimId);
    if (!selected) return respond({ error: missing }, 404);
    const path = `/claims/${selected.claimId}`;
    const detail = readClaimDetail(await send(path), selected);
    if (!detail) return respond({ error: missing }, 404);
    const existing = detail.evidence.find(({ evidenceId }) => evidenceId === requestId);
    if (existing) {
      return existing.evidenceNote === evidenceNote
        ? respond({ evidenceId: existing.evidenceId, createdAt: existing.createdAt }, 201)
        : respond({ error: evidenceClosed }, 409);
    }
    if (!canAddClaimEvidence(detail.summary.status)) return respond({ error: evidenceClosed }, 409);
    const receipt = await send(`${path}/evidence`, { body: { requestId, evidenceNote }, successStatuses: [201] });
    return respond(readClaimEvidenceReceipt(receipt, requestId), 201);
  } catch (error) {
    if (error instanceof ClaimReadError) {
      if (error.status === 401) return respond({ error: "Sign in again to save your note." }, 401);
      if ([403, 404].includes(error.status)) return respond({ error: missing }, 404);
      if (error.status === 409) return respond({ error: evidenceClosed }, 409);
      if (error.status === 429) return respond({ error: "Too many attempts. Wait a moment, then try again." }, 429);
      if ([400, 422].includes(error.status)) return respond({ error: "This note was not accepted. Check the text and try again." }, 400);
    }
    return respond({ error: evidenceUnavailable }, 502);
  }
}
