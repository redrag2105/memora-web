import { fetchFromGateway } from "../trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { canDeclineServiceQuote, canReviewClaimQuote, matchesClaimSelection, readClaimQuotes, readCurrentServiceQuote, readOwnedClaim, type ClaimProof } from "../../lib/account-claims.ts";
import { claimQuoteDeclineInput, claimQuoteDeclineQuery, claimQuoteDeclineView } from "../../lib/claim-quote-decline.ts";
import { GuestOrderUpstreamError, guestOrdersJson as json, readGuestOrdersBody } from "../guest/orders-http.ts";
import { resolveClaimAccess, type ClaimAudience } from "./claim-access.ts";

const unavailable = "Service quotes are temporarily unavailable. Check the current quote again.";
const missing = "This service quote is unavailable.";
const changed = "This quote can no longer be declined here. Check the current quote.";
const uncertain = "The result could not be confirmed. Check the quote status before trying again.";

export async function declineServiceQuote(request: Request, audience: ClaimAudience, writing: boolean) {
  const { config, access } = resolveClaimAccess(request, audience);
  if (!config) return json({ error: unavailable }, 503);
  const url = new URL(request.url);
  if (writing && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return json({ error: "This request could not be verified." }, 403);
  }
  const signIn = audience === "guest" ? "Verify your email again to view this quote." : "Sign in again to view this quote.";
  if (!access) return json({ error: signIn }, 401);
  const input = writing ? claimQuoteDeclineInput.safeParse(await readGuestOrdersBody(request, 7000)).data : undefined;
  const selection = !writing && url.searchParams.size === 2
    ? claimQuoteDeclineQuery.safeParse(Object.fromEntries(url.searchParams)).data : undefined;
  const claimId = input?.claimId ?? selection?.claim;
  const quoteId = input?.quoteId ?? selection?.quote;
  if (!claimId || !quoteId) return json({ error: "Select the service quote and confirm the decline." }, 400);

  const { baseUrl, secret } = config;
  const { headers, expiresAt } = access;
  const credentials = new Headers(headers);
  const accessKey = credentials.get(audience === "guest" ? "X-Guest-Access" : "Authorization");
  credentials.set("Accept", "application/json");
  const path = `/claims/${claimId}`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(14_000)]);
  async function send(suffix = "", command?: { reason?: string }) {
    if (expiresAt <= Date.now()) throw new GuestOrderUpstreamError(401);
    const response = await fetchFromGateway(baseUrl + path + suffix, {
      method: command ? "POST" : "GET", body: command && JSON.stringify(command),
      headers: command ? new Headers([...credentials, ["Content-Type", "application/json"]]) : credentials,
      credentials: "omit", cache: "no-store", redirect: "error", signal,
    });
    if (response.status === 200) return response.json() as Promise<unknown>;
    void response.body?.cancel().catch(() => undefined);
    throw new GuestOrderUpstreamError(response.ok ? 502 : response.status);
  }

  async function quotesFor(claim: ClaimProof) {
    const payload = await send("/quotes");
    return { current: readCurrentServiceQuote(payload, claim), quotes: readClaimQuotes(payload, claim) };
  }
  const declined = () => json({ state: "declined", quoteId });
  let sent = false;
  try {
    const detail = readOwnedClaim(await send(), claimId);
    if (!detail) return json({ error: missing }, 404);
    const claim = detail.summary;
    const initial = await quotesFor(claim);
    const quote = initial.quotes.find(({ id }) => id === quoteId);
    if (initial.current?.current.id !== quoteId || !quote) return json({ error: changed }, 409);
    if (quote.status === "DECLINED") return declined();
    if (initial.current.hasDraft || !canDeclineServiceQuote(quote, [...initial.current.prior, initial.current.current]) ||
        !canReviewClaimQuote(claim)) {
      return json({ error: changed }, 409);
    }
    const fingerprint = createHmac("sha256", secret).update(JSON.stringify([
      "service-quote-decline", audience, accessKey, claim, quote, initial.current.prior,
    ])).digest();
    const view = claimQuoteDeclineView.parse({ state: "review", quoteId, snapshot: fingerprint.toString("hex"),
      quoteNo: quote.quoteNo, totalAmount: quote.totalAmount, currency: quote.currency,
      servicePaymentsReceived: quote.balance?.paidAmount });
    if (!input) return json(view);
    if (!timingSafeEqual(fingerprint, Buffer.from(input.snapshot, "hex"))) return json({ error: changed }, 409);

    let receipt: unknown, status: number | undefined;
    sent = true;
    try {
      receipt = await send(`/quotes/${quoteId}/decline`, { reason: input.reason });
    } catch (error) {
      status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    }
    if (status === 401) return json({ error: signIn }, 401);
    if (status === 429) return json({ error: "Wait before checking this quote again." }, 429);
    const after = readOwnedClaim(await send(), claimId);
    if (!after || !matchesClaimSelection(after.summary, claim)) return json({ error: uncertain }, 502);
    const saved = (await quotesFor(after.summary)).quotes.find(({ id }) => id === quoteId);
    const matchesDecline = (entry: typeof saved) => entry?.status === "DECLINED" && entry.versionNo === quote.versionNo &&
      entry.id === quote.id && entry.quoteNo === quote.quoteNo && entry.totalAmount === quote.totalAmount &&
      entry.currency === quote.currency && Date.parse(entry.issuedAt) === Date.parse(quote.issuedAt);
    if (matchesDecline(saved)) {
      if (receipt !== undefined) {
        const wrapped = z.object({ statusCode: z.literal(200), data: z.unknown() }).parse(receipt);
        const [record] = readClaimQuotes({ statusCode: 200, data: { quotes: [wrapped.data] } }, claim);
        if (!matchesDecline(record)) return json({ error: uncertain }, 502);
      }
      return declined();
    }
    if (status && [400, 403, 404, 409, 422].includes(status)) return json({ error: changed }, 409);
    return json({ error: uncertain }, 502);
  } catch (error) {
    const status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    if (status === 401) return json({ error: signIn }, 401);
    if (!sent && (status === 403 || status === 404)) return json({ error: missing }, 404);
    if (status === 429) return json({ error: "Wait before checking this quote again." }, 429);
    return json({ error: sent ? uncertain : unavailable }, 502);
  }
}
