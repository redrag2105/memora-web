import { createHmac, timingSafeEqual } from "node:crypto";
import { canReviewClaimQuote, claimPageHref, matchesClaimSelection, readClaimQuoteReview, readOwnedClaim } from "../../lib/account-claims.ts";
import { claimPaymentInput, claimPaymentQuery, claimPaymentReceipt } from "../../lib/claim-payment.ts";
import { GuestOrderUpstreamError, guestOrdersJson as respond, readGuestOrdersBody } from "../guest/orders-http.ts";
import { resolveClaimAccess, type ClaimAudience } from "./claim-access.ts";

const unavailable = "Service payment is unavailable. Check the current quote.";
const changed = "The service quote or its remaining balance changed. Refresh the claim before paying.";
const uncertain = "The PayOS link could not be confirmed. Check the quote and review the payment again before continuing.";

export async function claimPaymentRoute(request: Request, audience: ClaimAudience) {
  const { config, access } = resolveClaimAccess(request, audience);
  if (!config) return respond({ error: unavailable }, 404);
  const url = new URL(request.url);
  const origin = config.origin ?? url.origin;
  const post = request.method === "POST";
  if (post && (url.search || request.headers.get("Origin") !== origin)) {
    return respond({ error: "This payment request could not be verified." }, 403);
  }
  const signIn = audience === "guest" ? "Verify your email again to pay this quote." : "Sign in again to pay this quote.";
  if (!access) return respond({ error: signIn }, 401);
  const { headers, expiresAt } = access;
  const { baseUrl, secret } = config;
  const input = post ? claimPaymentInput.safeParse(await readGuestOrdersBody(request, 1024)).data : undefined;
  const query = !post && url.searchParams.size === 2 ? claimPaymentQuery.safeParse(Object.fromEntries(url.searchParams)).data : undefined;
  const claimId = input?.claimId ?? query?.claim;
  const quoteId = input?.quoteId ?? query?.quote;
  if (!claimId || !quoteId) return respond({ error: "Select a service quote to pay." }, 400);
  const selectedClaimId = claimId;
  const credentials = new Headers(headers);
  const authorization = [...credentials];
  credentials.set("Accept", "application/json");
  const path = `/claims/${claimId}`;

  async function send(suffix = "", body?: object) {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(body ? 12_000 : 5_000)]);
    signal.throwIfAborted();
    if (expiresAt <= Date.now()) throw new GuestOrderUpstreamError(401);
    const response = await fetch(baseUrl + path + suffix, {
      method: body ? "POST" : "GET", body: body && JSON.stringify(body), signal,
      headers: body ? new Headers([...credentials, ["Content-Type", "application/json"]]) : credentials,
      credentials: "omit", redirect: "error", cache: "no-store",
    });
    if (response.status === (body ? 201 : 200)) return response.json() as Promise<unknown>;
    void response.body?.cancel().catch(() => undefined);
    throw new GuestOrderUpstreamError(response.ok ? 502 : response.status);
  }

  async function review() {
    const detail = readOwnedClaim(await send(), selectedClaimId);
    if (!detail || !canReviewClaimQuote(detail.summary)) return;
    const claim = detail.summary;
    const payload = await send("/quotes");
    const terms = readClaimQuoteReview(payload, claim, Date.now(), true);
    if (!terms || terms.quote.id !== quoteId || terms.quote.status !== "ACCEPTED") return;
    const balance = terms.terms.balance;
    if (!balance || balance.amountDue <= 0) return;
    const proof = createHmac("sha256", secret).update(JSON.stringify([
      "claim-service-payment", audience, authorization, claim, terms, balance,
    ])).digest();
    return { claim, amount: balance.amountDue, proof };
  }

  let sent = false;
  try {
    const before = await review();
    if (!before || (input && !timingSafeEqual(before.proof, Buffer.from(input.snapshot, "hex")))) return respond({ error: changed }, 409);
    if (!input) return respond({ quoteId, amount: before.amount, snapshot: before.proof.toString("hex") });
    const destination = new URL(claimPageHref(audience), origin);
    destination.searchParams.set("claim", claimId);
    destination.searchParams.set("page", String(input.page));
    if (input.listStatus) destination.searchParams.set("status", input.listStatus);
    sent = true;
    const { data: receipt } = claimPaymentReceipt.parse(await send("/payments", {
      expectedQuoteId: quoteId, expectedAmountDue: before.amount, returnUrl: destination.href, cancelUrl: destination.href,
    }));
    if (receipt.amount !== before.amount || receipt.amountDue !== before.amount || Date.parse(receipt.expiresAt) <= Date.now()) {
      return respond({ error: uncertain }, 502);
    }
    const after = await review();
    if (!after || !matchesClaimSelection(after.claim, before.claim) || !timingSafeEqual(after.proof, before.proof) ||
        Date.parse(receipt.expiresAt) <= Date.now()) return respond({ error: uncertain }, 502);
    return respond({ url: receipt.checkoutUrl, expiresAt: receipt.expiresAt });
  } catch (error) {
    const status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    if (status === 401) return respond({ error: signIn }, 401);
    if (!sent && (status === 403 || status === 404)) return respond({ error: unavailable }, 404);
    if (status === 429) return respond({ error: "Wait before checking this payment again." }, 429);
    if (status === 409 && sent) return respond({ error: uncertain }, 409);
    if (status && [400, 409, 422].includes(status)) return respond({ error: changed }, 409);
    return respond({ error: sent ? uncertain : unavailable }, 502);
  }
}
