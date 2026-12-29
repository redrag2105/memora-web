import { fetchFromGateway } from "../trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { orderPaymentInput, orderPaymentQuery, orderPaymentReceipt, readPayOsConfirmation } from "../../lib/order-payment.ts";
import { pendingPayOsOrder, readPayableOrder, readPendingPayOsCheckout, readPayOsQrCode } from "../../lib/pay-os-resume.ts";
import { GuestOrderUpstreamError, guestOrdersJson as respond, guestOrdersRequest, readGuestOrdersBody } from "../guest/orders-http.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";

const unavailable = "Payment is temporarily unavailable. Check the latest payment status.";
const changed = "The quote, stage or amount due changed. Review the current payment before continuing.";
const uncertain = "The PayOS link could not be confirmed. Check the current payment before continuing.";

export async function orderPaymentRoute(request: Request, scope: "account" | "guest") {
  const guestConfig = scope === "guest" ? guestOrdersRequest(request) : null;
  const config = scope === "guest" ? guestConfig : getAccountConfig();
  if (!config) return respond({ error: unavailable }, 404);
  const url = new URL(request.url);
  const origin = config.origin ?? url.origin;
  const post = request.method === "POST";
  if (post && (url.search || request.headers.get("Origin") !== origin)) return respond({ error: "This payment request could not be verified." }, 403);

  const guest = guestConfig?.session;
  const account = scope === "account" ? readAccountSessionCookie(request.headers.get("Cookie"), config.secret) : null;
  const credential = scope === "guest" ? (guest?.kind === "access" && guest.identityId ? guest.credential : null) : account?.accessToken;
  const expiresAt = scope === "guest" ? guest?.expiresAt : account?.accessExpiresAt;
  const auth = scope === "guest" ? "Verify your email again to view this payment." : "Sign in again to view this payment.";
  if (!credential || !expiresAt || expiresAt <= Date.now()) return respond({ error: auth }, 401);

  const input = post ? orderPaymentInput.safeParse(await readGuestOrdersBody(request, 512)).data : undefined;
  const query = !post && new Set(url.searchParams.keys()).size === url.searchParams.size
    ? orderPaymentQuery.safeParse(Object.fromEntries(url.searchParams)).data : undefined;
  const selectedOrder = input?.orderId ?? query?.order;
  const expectedQuote = input?.quote ?? query?.quote;
  if (!selectedOrder || expectedQuote) return respond({ error: "Select an order and review its payment amount." }, 400);
  const orderId = selectedOrder;
  const sessionExpiry = expiresAt;
  const authorization: Record<string, string> = scope === "guest" ? { "X-Guest-Access": credential } : { Authorization: `Bearer ${credential}` };
  const { baseUrl, secret } = config;

  async function call(suffix: string, body?: object) {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(body ? 12_000 : 5_000)]);
    signal.throwIfAborted();
    if (sessionExpiry <= Date.now()) throw new GuestOrderUpstreamError(401);
    const response = await fetchFromGateway(`${baseUrl}/orders/${orderId}${suffix}`, {
      method: body ? "POST" : "GET", body: body && JSON.stringify(body),
      headers: { Accept: "application/json", ...authorization, ...(body && { "Content-Type": "application/json" }) },
      credentials: "omit", redirect: "error", cache: "no-store", signal,
    });
    if (response.status !== (body ? 201 : 200)) {
      void response.body?.cancel().catch(() => undefined);
      throw new GuestOrderUpstreamError(response.ok ? 502 : response.status);
    }
    return response.json() as Promise<unknown>;
  }

  async function review() {
    const payload = await call("");
    const current = readPayableOrder(payload, orderId);
    if (!current || (scope === "guest" && !current.allNone)) return;
    if (current.pendingAttempt && Date.parse(current.pendingAttempt.expiresAt) <= Date.now()) return;
    const proof = createHmac("sha256", secret).update(JSON.stringify([
      "order-payment", scope, credential, orderId, current.pricingSnapshotId, current.quoteId, current.stage, current.amount, current.pendingAttempt, current.allNone,
    ])).digest();
    return { payload, current, proof };
  }

  let sent = false;
  try {
    if (query?.attempt) {
      const transaction = await call(`/payments/${query.attempt}`);
      const confirmed = readPayOsConfirmation(transaction, orderId, query.attempt);
      if (confirmed && (confirmed.stage === "DEPOSIT_P1" || confirmed.stage === "FINAL_P3")) return respond(confirmed);
    }
    const first = await review();
    if (!first || (input && !timingSafeEqual(first.proof, Buffer.from(input.snapshot, "hex")))) {
      return post ? respond({ error: changed }, 409) : respond({ state: "unavailable" });
    }
    const { amount, stage, quoteId, pricingSnapshotId, pendingAttempt, expiresAt: deadline } = first.current;
    if (input?.returnToCheckout && stage !== "DEPOSIT_P1") return respond({ error: changed }, 409);
    if (!input) {
      const pending = pendingAttempt && pendingPayOsOrder(first.payload, orderId, pendingAttempt.transactionId);
      const checkout = pending && pendingAttempt && readPendingPayOsCheckout(
        await call(`/payments/${pendingAttempt.transactionId}`).catch(() => null), orderId, pendingAttempt.transactionId, pending);
      return respond({ state: "review", amount, stage, deadline, snapshot: first.proof.toString("hex"), pending: Boolean(pendingAttempt),
        ...(checkout && pendingAttempt && { checkout: { ...checkout, attemptId: pendingAttempt.transactionId } }) });
    }

    let transactionId = pendingAttempt?.transactionId;
    let created: ReturnType<typeof orderPaymentReceipt.parse>["data"] | undefined;
    if (!transactionId) {
      const destination = new URL(input.returnToCheckout ? "/checkout" : "/orders", origin);
      destination.searchParams.set(input.returnToCheckout ? "deposit" : "order", orderId);
      if (scope === "account" && input.returnToCheckout) destination.searchParams.set("scope", "account");
      if (scope === "guest" && !input.returnToCheckout) destination.searchParams.set("view", "guest");
      sent = true;
      created = orderPaymentReceipt.parse(await call("/payments", {
        paymentStage: stage, ...(pricingSnapshotId ? { expectedPricingSnapshotId: pricingSnapshotId } : { expectedQuoteId: quoteId }),
        expectedAmountDue: amount, returnUrl: destination.href, cancelUrl: destination.href,
      })).data;
      if (created.paymentStage !== stage || created.amount !== amount) return respond({ error: uncertain }, 502);
      transactionId = created.transactionId;
    }

    const [latest, transaction] = await Promise.all([review(), call(`/payments/${transactionId}`)]);
    const pending = latest && pendingPayOsOrder(latest.payload, orderId, transactionId);
    if (!pending || pending.pricingSnapshotId !== pricingSnapshotId || pending.quoteId !== quoteId || pending.stage !== stage || pending.amount !== amount ||
        (!sent && pending.expiresAt !== pendingAttempt?.expiresAt)) return respond({ error: sent ? uncertain : changed }, sent ? 502 : 409);
    const checkout = readPendingPayOsCheckout(transaction, orderId, transactionId, pending);
    if (!checkout || (created && (created.checkoutUrl !== checkout.url || Date.parse(created.expiresAt) !== Date.parse(pending.expiresAt)))) {
      return respond({ error: uncertain }, 502);
    }
    const qrCode = created?.qrCode === undefined ? checkout.qrCode : readPayOsQrCode(created.qrCode, amount);
    return respond({ state: "checkout", url: checkout.url, expiresAt: checkout.expiresAt, attemptId: transactionId,
      ...(qrCode && qrCode === checkout.qrCode && { qrCode }) });
  } catch (error) {
    const status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    if (status === 401) return respond({ error: auth }, 401);
    if (status === 403 || (status === 404 && !sent)) return respond({ error: "Payment is unavailable for this order." }, 404);
    if (status === 429) return respond({ error: "Wait before checking this payment again." }, 429);
    if (status && [400, 409, 422].includes(status)) return respond({ error: changed }, 409);
    return respond({ error: sent ? uncertain : unavailable }, 502);
  }
}
