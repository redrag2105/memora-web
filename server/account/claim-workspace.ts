import { fetchFromGateway } from "../trusted-client-ip.ts";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { claimHandbackHeader, readAccountClaimHandback } from "../../lib/account-claim-handback.ts";
import {
  canAddClaimEvidence, canCancelClaim, canReviewClaimQuote, claimCancellationInput, claimEvidenceInput, claimPhotoAttachment,
  claimPageNumber, claimPageSize, claimQuoteAcceptanceInput, claimStatus, discloseClaimsPage, matchesClaimSelection,
  readClaimCancellationReceipt, readClaimCancellationState, readClaimDetail, readClaimEligibility, readClaimMaintenanceCoverage,
  readClaimEvidenceReceipt, readClaimPage, readClaimQuoteAcceptanceReceipt, readClaimQuoteReview, readClaimQuotes,
  readOwnedClaim, type AccountClaimView, type ClaimProof, type ClaimStatus,
} from "../../lib/account-claims.ts";
import { resolveClaimAccess, type ClaimAudience } from "./claim-access.ts";
import { issueClaimPhotoTicket, putClaimPhoto, readClaimPhoto, readClaimPhotoTicket } from "./claim-photos.ts";

const selectionSchema = z.strictObject({
  page: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(claimPageNumber).optional(),
  claim: z.uuid().transform((id) => id.toLowerCase()).optional(),
  status: claimStatus.optional(),
  eligibility: z.literal("summary").optional(),
  handback: z.literal("qr").optional(),
}).refine(({ page, claim, eligibility, handback }) => (!eligibility || !handback) &&
  (claim ? page !== undefined : !eligibility && !handback));

const unavailable = "Claims are temporarily unavailable. Please try again.";
const signIn = "Sign in to view your claims.";
const missing = "This claim is unavailable.";
const evidenceClosed = "This claim no longer accepts notes or this request could not be repeated.";
const evidenceUnavailable = "We could not confirm whether the note was saved. Try again with the same note.";
const photosUnavailable = "The photos could not be confirmed. Check the claim before trying again.";
const photosChanged = "This claim changed or the photos are no longer available. Check the claim and try again.";
const quoteChanged = "This quote can no longer be accepted. Refresh the service quotes and review the current version.";
const quoteUnavailable = "We could not confirm the acceptance. Refresh your service quotes to check its status.";
const cancellationChanged = "This claim could not be cancelled. Check its current status in Claims.";
const cancellationUnavailable = "We could not confirm whether this claim was cancelled. Try again to check.";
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

function cancellationSnapshot(
  secret: Buffer, { claimId, claimNo, orderId, ringItemId }: ClaimProof, page: number, status?: ClaimStatus,
) {
  return createHmac("sha256", secret)
    .update(JSON.stringify(["cancelClaim", claimId, claimNo, orderId, ringItemId, page, status ?? null]))
    .digest("hex");
}

function reviewClaimQuote(
  payload: unknown,
  claim: Parameters<typeof readClaimQuoteReview>[1],
  secret: Buffer, credentials: HeadersInit, allowAccepted = false,
) {
  if (!canReviewClaimQuote(claim)) return undefined;
  const review = readClaimQuoteReview(payload, claim, Date.now(), allowAccepted);
  if (!review) return undefined;
  const { status, acceptedAt, ...quote } = review.quote;
  const snapshot = createHmac("sha256", secret)
    .update(JSON.stringify(["service-quote-accept", [...new Headers(credentials)], claim.claimId, claim.orderId, quote, review.terms]))
    .digest("hex");
  return { terms: review.terms, snapshot, status, acceptedAt };
}

function claimsUpstream(request: Request, baseUrl: string, credentials: HeadersInit, accessExpiresAt: number, timeout = 12_000) {
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]);
  return async function send(path: string, write?: ClaimUpstreamWrite): Promise<unknown> {
    signal.throwIfAborted();
    if (accessExpiresAt <= Date.now()) throw new ClaimReadError(401);
    const body = write?.body;
    const headers = new Headers(credentials);
    headers.set("Accept", "application/json");
    if (body) headers.set("Content-Type", "application/json");
    const response = await fetchFromGateway(`${baseUrl}${path}`, {
      method: write ? "POST" : "GET",
      headers,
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

export async function readClaimWorkspace(request: Request, audience: ClaimAudience) {
  const { config, access } = resolveClaimAccess(request, audience);
  if (!config) return respond({ error: unavailable }, 503);
  const missingSession = audience === "guest" ? "Verify your email to view your guest claims." : signIn;
  if (!access) return respond({ error: missingSession }, 401);

  const query = new URL(request.url).searchParams;
  const selection = selectionSchema.safeParse(Object.fromEntries(query));
  if (!selection.success || query.size !== new Set(query.keys()).size) {
    return respond({ error: "Choose a valid claim, page or status." }, 400);
  }

  const { page = 1, claim, status, eligibility, handback } = selection.data;
  if (handback && request.headers.get(claimHandbackHeader) !== "show") {
    return respond({ error: "Open the pickup code from your claim." }, 400);
  }
  const read = claimsUpstream(request, config.baseUrl, access.headers, access.expiresAt);

  try {
    const pageData = await loadClaimPage(read, page, status);
    if (!claim) return respond(discloseClaimsPage(pageData));

    const selected = pageData.proofs.find(({ claimId }) => claimId === claim);
    if (!selected) return respond({ error: missing }, 404);

    const path = `/claims/${selected.claimId}`;
    const detail = readClaimDetail(await read(path), selected);
    if (!detail) return respond({ error: missing }, 404);
    if (handback) {
      const noSession = { claimId: claim, state: "unavailable" };
      if (detail.summary.status !== "READY_FOR_RETURN") return respond(noSession);
      try {
        return respond(readAccountClaimHandback(await read(`${path}/handback-session`), claim));
      } catch (error) {
        if (error instanceof ClaimReadError && [404, 409].includes(error.status)) return respond(noSession);
        throw error;
      }
    }
    if (eligibility) {
      const eligibilityPath = `${path}/maintenance-eligibility`;
      const summary = readClaimEligibility(await read(eligibilityPath), detail.handedOverAt);
      if (summary.plan) {
        const service = await read(`${eligibilityPath}?serviceCode=STANDARD_POLISHING`).catch(() => undefined);
        summary.plan.coverage = readClaimMaintenanceCoverage(service, selected, summary.plan);
      }
      return respond({ claimId: detail.summary.claimId, eligibility: summary });
    }
    let quotes: AccountClaimView["quotes"];
    try {
      const payload = await read(`${path}/quotes`);
      const items = readClaimQuotes(payload, selected);
      const review = reviewClaimQuote(payload, { ...selected, ...detail.summary }, config.secret, access.headers);
      quotes = { state: "ready", items, ...(review && { review: { terms: review.terms, snapshot: review.snapshot } }) };
    } catch (error) {
      if (request.signal.aborted || (error instanceof ClaimReadError && error.status === 401)) throw error;
      quotes = { state: "unavailable" };
    }
    const cancellation = canCancelClaim(detail.summary.status)
      ? { snapshot: cancellationSnapshot(config.secret, selected, page, status) }
      : undefined;
    return respond({ detail, quotes, ...(cancellation && { cancellation }) });
  } catch (error) {
    if (error instanceof ClaimReadError) {
      if (error.status === 401) return respond({ error: missingSession }, 401);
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
  secret: Buffer, credentials: HeadersInit,
) {
  const { claimId, page, listStatus, quoteId, snapshot } = form;
  let sent = false;
  try {
    const { proofs } = await loadClaimPage(send, page, listStatus);
    const selected = proofs.find((claim) => claim.claimId === claimId);
    if (!selected) return respond({ error: missing }, 404);
    const path = `/claims/${selected.claimId}`;
    const detail = readClaimDetail(await send(path), selected);
    if (!detail) return respond({ error: missing }, 404);
    if (!canReviewClaimQuote(detail.summary)) return respond({ error: quoteChanged }, 409);
    const claim = { ...selected, ...detail.summary };
    const readReviewed = async () => reviewClaimQuote(await send(`${path}/quotes`), claim, secret, credentials, true);
    const matches = (quote: Awaited<ReturnType<typeof readReviewed>>) => quote?.terms.quoteId === quoteId &&
      timingSafeEqual(Buffer.from(quote.snapshot, "hex"), Buffer.from(snapshot, "hex"));
    const review = await readReviewed();
    if (!review || !matches(review)) {
      return respond({ error: quoteChanged }, 409);
    }
    if (review.status === "ACCEPTED" && review.acceptedAt) return respond({ quoteId, acceptedAt: review.acceptedAt });
    sent = true;
    let receipt: unknown;
    try {
      // Swagger documents 200; the POST controller can return Nest's default 201.
      receipt = await send(`${path}/quotes/${quoteId}/accept`, { successStatuses: [200, 201] });
    } catch (error) {
      if (error instanceof ClaimReadError && error.status < 500) throw error;
    }
    const observed = await readReviewed();
    if (!observed || !matches(observed) || observed.status !== "ACCEPTED" || !observed.acceptedAt) {
      return respond({ error: quoteUnavailable }, 502);
    }
    if (receipt !== undefined && Date.parse(readClaimQuoteAcceptanceReceipt(receipt, quoteId).acceptedAt) !== Date.parse(observed.acceptedAt)) {
      return respond({ error: quoteUnavailable }, 502);
    }
    return respond({ quoteId, acceptedAt: observed.acceptedAt });
  } catch (error) {
    if (error instanceof ClaimReadError) {
      if (error.status === 401) return respond({ error: "Sign in again to accept this quote." }, 401);
      if ([403, 404].includes(error.status)) return respond({ error: missing }, 404);
      if ([400, 409, 422].includes(error.status)) return respond({ error: sent ? quoteUnavailable : quoteChanged }, 409);
      if (error.status === 429) return respond({ error: "Too many attempts. Wait a moment, then try again." }, 429);
    }
    return respond({ error: quoteUnavailable }, 502);
  }
}

async function cancelClaim(
  { claimId, page, listStatus, requestId, snapshot }: z.infer<typeof claimCancellationInput>,
  send: ReturnType<typeof claimsUpstream>,
  secret: Buffer,
) {
  const path = `/claims/${claimId}`;
  try {
    const { proofs } = await loadClaimPage(send, page, listStatus);
    const selected = proofs.find((claim) => claim.claimId === claimId);
    const current = readOwnedClaim(await send(path), claimId);
    if (!current || (selected && !matchesClaimSelection(current.summary, selected))) {
      return respond({ error: missing }, 404);
    }
    const expected = cancellationSnapshot(secret, current.summary, page, listStatus);
    if (!timingSafeEqual(Buffer.from(snapshot, "hex"), Buffer.from(expected, "hex"))) {
      return respond({ error: missing }, 404);
    }
    // A cancelled claim may have left the selected filter. Only a previously reviewed
    // exact claim can be recovered this way, and a write still requires current list membership.
    if (current.summary.status === "CANCELLED") {
      const cancelled = readClaimCancellationState(current);
      if (cancelled) return respond(cancelled);
      return respond({ error: cancellationUnavailable }, 502);
    }
    if (!selected || !canCancelClaim(current.summary.status)) return respond({ error: cancellationChanged }, 409);

    try {
      // AFTER-019 tests custody and status in the same transaction as the cancellation.
      const receipt = await send(`${path}/cancel`, { body: { requestId }, successStatuses: [200] });
      return respond(readClaimCancellationReceipt(receipt, claimId));
    } catch (error) {
      if (error instanceof ClaimReadError && error.status < 500) throw error;
      const payload = await send(path).catch(() => null);
      const updated = payload === null ? null : readClaimDetail(payload, selected);
      const cancelled = updated && readClaimCancellationState(updated);
      return cancelled ? respond(cancelled) : respond({ error: cancellationUnavailable }, 502);
    }
  } catch (error) {
    if (error instanceof ClaimReadError) {
      if (error.status === 401) return respond({ error: "Sign in again to update this claim." }, 401);
      if ([403, 404].includes(error.status)) return respond({ error: missing }, 404);
      if ([400, 409, 422].includes(error.status)) return respond({ error: cancellationChanged }, 409);
      if (error.status === 429) return respond({ error: "Too many attempts. Wait a moment, then try again." }, 429);
    }
    return respond({ error: cancellationUnavailable }, 502);
  }
}

const photoUploadQuery = z.strictObject({
  photo: z.literal("upload"), claim: z.uuid().transform((id) => id.toLowerCase()),
  page: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(claimPageNumber), status: claimStatus.optional(),
});

function photoScope({ claimId, orderId, ringItemId }: ClaimProof) {
  return `${claimId}:${orderId}:${ringItemId}`;
}

function photoFailure(error: unknown) {
  if (error instanceof ClaimReadError) {
    if (error.status === 401) return respond({ error: "Sign in again to add evidence to this claim." }, 401);
    if ([403, 404].includes(error.status)) return respond({ error: missing }, 404);
    if ([400, 409, 422].includes(error.status)) return respond({ error: photosChanged }, 409);
    if (error.status === 429) return respond({ error: "Too many attempts. Wait a moment, then try again." }, 429);
  }
  return respond({ error: photosUnavailable }, 502);
}

async function uploadClaimPhoto(request: Request, query: URLSearchParams, send: ReturnType<typeof claimsUpstream>, secret: Buffer) {
  const selection = photoUploadQuery.safeParse(Object.fromEntries(query));
  if (!selection.success || query.size !== new Set(query.keys()).size) return respond({ error: "Choose a valid claim." }, 400);
  const photo = await readClaimPhoto(request);
  if (!photo) return respond({ error: "Choose a valid JPEG, PNG or WebP photo up to 10 MB." }, 400);
  const { claim, page, status } = selection.data;
  try {
    const { proofs } = await loadClaimPage(send, page, status);
    const selected = proofs.find(({ claimId }) => claimId === claim);
    if (!selected) return respond({ error: missing }, 404);
    const path = `/claims/${claim}`;
    const current = readClaimDetail(await send(path), selected);
    if (!current) return respond({ error: missing }, 404);
    if (!canAddClaimEvidence(current.summary.status)) return respond({ error: photosChanged }, 409);
    const uploadId = randomUUID();
    const payload = await send(`${path}/evidence/uploads`, {
      body: { requestId: uploadId, byteSize: photo.bytes.byteLength, contentType: photo.contentType }, successStatuses: [201],
    });
    await putClaimPhoto(request, payload, { claimId: claim, uploadId }, photo);
    return respond({ ticket: issueClaimPhotoTicket(secret, photoScope(selected), uploadId) }, 201);
  } catch (error) {
    return photoFailure(error);
  }
}

async function attachClaimPhotos(
  { claimId, page, listStatus, requestId, evidenceNote, tickets }: z.infer<typeof claimPhotoAttachment>,
  send: ReturnType<typeof claimsUpstream>, readback: () => ReturnType<typeof claimsUpstream>, secret: Buffer,
) {
  const path = `/claims/${claimId}`;
  try {
    const { proofs } = await loadClaimPage(send, page, listStatus);
    const selected = proofs.find((claim) => claim.claimId === claimId);
    const current = readOwnedClaim(await send(path), claimId);
    if (!current || (selected && !matchesClaimSelection(current.summary, selected))) return respond({ error: missing }, 404);
    const scope = photoScope(current.summary);
    const uploadIds = tickets.flatMap((ticket) => readClaimPhotoTicket(secret, scope, ticket) ?? []);
    if (uploadIds.length !== tickets.length || new Set(uploadIds).size !== uploadIds.length) return respond({ error: photosChanged }, 409);
    uploadIds.sort();
    const exact = (detail: typeof current) => detail.evidencePhotos.find(({ evidenceId, evidenceNote: note, uploads }) =>
      evidenceId === requestId && note === (evidenceNote ?? "") && uploads.join() === uploadIds.join());
    const existing = exact(current);
    if (existing) return respond(claimEvidenceReceipt(existing), 201);
    if (!selected || !canAddClaimEvidence(current.summary.status) || current.evidence.some(({ evidenceId }) => evidenceId === requestId) ||
        current.evidencePhotos.some(({ evidenceId, uploads }) => evidenceId === requestId || uploads.some((id) => uploadIds.includes(id)))) {
      return respond({ error: photosChanged }, 409);
    }

    let conflict = false;
    try {
      const receipt = await send(`${path}/evidence`, { body: { requestId, evidenceNote, uploadIds }, successStatuses: [201] });
      readClaimEvidenceReceipt(receipt, requestId);
    } catch (error) {
      if (error instanceof ClaimReadError && error.status < 500 && error.status !== 409) throw error;
      conflict = error instanceof ClaimReadError && error.status === 409;
    }
    const updated = readOwnedClaim(await readback()(path), claimId);
    const saved = updated && matchesClaimSelection(updated.summary, current.summary) && exact(updated);
    if (saved) return respond(claimEvidenceReceipt(saved), 201);
    return conflict ? respond({ error: photosChanged }, 409) : respond({ error: photosUnavailable }, 502);
  } catch (error) {
    return photoFailure(error);
  }
}

function claimEvidenceReceipt({ evidenceId, createdAt }: { evidenceId: string; createdAt: string }) {
  return { evidenceId, createdAt };
}

export async function updateClaimWorkspace(request: Request, audience: ClaimAudience) {
  const { config, access } = resolveClaimAccess(request, audience);
  if (!config) return respond({ error: evidenceUnavailable }, 503);
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const missingSession = audience === "guest" ? "Verify your email again to update this claim." : "Sign in again to update this claim.";
  if (!access) return respond({ error: missingSession }, 401);
  const send = claimsUpstream(request, config.baseUrl, access.headers, access.expiresAt);
  if (url.searchParams.has("photo")) return uploadClaimPhoto(request, url.searchParams, send, config.secret);
  if (url.search) return respond({ error: "Choose a valid claim update." }, 400);
  const payload = await readClaimForm(request);
  if (z.object({ action: z.literal("attachPhotos") }).safeParse(payload).success) {
    const attachment = claimPhotoAttachment.safeParse(payload);
    if (!attachment.success) return respond({ error: "Choose up to five photos to add to this claim." }, 400);
    const read = () => claimsUpstream(request, config.baseUrl, access.headers, access.expiresAt);
    const write = claimsUpstream(request, config.baseUrl, access.headers, access.expiresAt, 40_000);
    return attachClaimPhotos(attachment.data, write, read, config.secret);
  }
  if (z.object({ action: z.literal("cancelClaim") }).safeParse(payload).success) {
    const cancellation = claimCancellationInput.safeParse(payload);
    if (!cancellation.success) return respond({ error: "Review the selected claim and confirm cancellation." }, 400);
    return cancelClaim(cancellation.data, send, config.secret);
  }
  if (z.object({ action: z.literal("acceptQuote") }).safeParse(payload).success) {
    const acceptance = claimQuoteAcceptanceInput.safeParse(payload);
    if (!acceptance.success) return respond({ error: "Review the current quote and confirm the charges." }, 400);
    return acceptClaimQuote(acceptance.data, send, config.secret, access.headers);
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
    if (detail.photoEvidence?.some(({ evidenceId }) => evidenceId === requestId)) return respond({ error: evidenceClosed }, 409);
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
      if (error.status === 401) return respond({ error: missingSession }, 401);
      if ([403, 404].includes(error.status)) return respond({ error: missing }, 404);
      if (error.status === 409) return respond({ error: evidenceClosed }, 409);
      if (error.status === 429) return respond({ error: "Too many attempts. Wait a moment, then try again." }, 429);
      if ([400, 422].includes(error.status)) return respond({ error: "This note was not accepted. Check the text and try again." }, 400);
    }
    return respond({ error: evidenceUnavailable }, 502);
  }
}
