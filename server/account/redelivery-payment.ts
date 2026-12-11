import { fetchFromGateway } from "../trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readOrderPayments } from "../../lib/account-orders.ts";
import {
  feeAmount, redeliveryOrder, redeliveryPaymentDetail, redeliveryPaymentInput, redeliveryPaymentMetadata,
  redeliveryPaymentReceipt, redeliveryProgress, redeliveryQuery,
} from "../../lib/redelivery-payment.ts";
import { GuestOrderUpstreamError, guestOrdersJson as respond, guestOrdersRequest, readGuestOrdersBody } from "../guest/orders-http.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";

const unavailable = "Redelivery fee details are temporarily unavailable.";
const changed = "The redelivery fee or payment changed. Check the latest fee details.";
const uncertain = "We could not confirm the PayOS link. Check the fee status before continuing.";
const fee = { amount: feeAmount, currency: "VND" } as const;

export async function redeliveryPaymentRoute(request: Request, scope: "account" | "guest") {
  const guestConfig = scope === "guest" ? guestOrdersRequest(request) : null;
  const config = scope === "guest" ? guestConfig : getAccountConfig();
  if (!config) return respond({ error: unavailable }, 404);
  const url = new URL(request.url);
  const post = request.method === "POST";
  const origin = config.origin ?? url.origin;
  if (post && (url.search || request.headers.get("Origin") !== origin)) return respond({ error: "This payment request could not be verified." }, 403);
  const guest = guestConfig?.session;
  const account = scope === "account" ? readAccountSessionCookie(request.headers.get("Cookie"), config.secret) : null;
  const credential = scope === "guest" ? (guest?.kind === "access" && guest.identityId ? guest.credential : null) : account?.accessToken;
  const expiresAt = scope === "guest" ? guest?.expiresAt : account?.accessExpiresAt;
  const auth = scope === "guest" ? "Verify your email again to manage this delivery." : "Sign in again to manage this delivery.";
  if (!credential || !expiresAt || expiresAt <= Date.now()) return respond({ error: auth }, 401);

  const input = post ? redeliveryPaymentInput.safeParse(await readGuestOrdersBody(request, 512)).data : undefined;
  const query = !post && url.searchParams.size === 1 ? redeliveryQuery.safeParse(Object.fromEntries(url.searchParams)).data : undefined;
  const orderId = input?.orderId ?? query?.order;
  if (!orderId) return respond({ error: "Select a delivery order and review its fee." }, 400);
  const { baseUrl, secret } = config;
  const sessionExpiry = expiresAt;
  const authorization: Record<string, string> = scope === "guest" ? { "X-Guest-Access": credential } : { Authorization: `Bearer ${credential}` };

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

  async function currentFee() {
    const order = redeliveryOrder.safeParse(await call("")).data?.data;
    if (!order || order.id !== orderId || (scope === "guest" &&
        (!order.items?.length || order.items.some(({ personalizationPackage }) => personalizationPackage !== "NONE")))) {
      throw new GuestOrderUpstreamError(404);
    }
    const quote = order.currentQuote;
    if (order.status !== "READY_FOR_HANDOVER" || quote?.quoteType !== "FINAL" || quote.status !== "ACCEPTED" || quote.currency !== "VND") return null;

    const { data: progress } = redeliveryProgress.parse(await call("/handover"));
    if (progress.orderStatus !== order.status || progress.handoverStatus !== progress.status ||
        !["NOT_STARTED", "CANCELLED", "EXPIRED"].includes(progress.status) ||
        !progress.redeliveryId || progress.redeliveryAmountDue !== feeAmount) return null;
    const deliveryId = progress.redeliveryId;
    const expectedQuoteId = quote.quoteId;
    const snapshot = createHmac("sha256", secret).update(JSON.stringify([
      "redelivery-payment", scope, credential, orderId, deliveryId, expectedQuoteId, feeAmount,
    ])).digest("hex");
    return { deliveryId, expectedQuoteId, snapshot };
  }

  async function readPayment(id: string) {
    const { data } = redeliveryPaymentDetail.parse(await call(`/payments/${id}`));
    if (data.id !== id || data.orderId !== orderId) throw new Error("Unexpected redelivery payment");
    const metadata = redeliveryPaymentMetadata.parse(JSON.parse(data.metadataJson));
    return { status: data.status, completedAt: data.completedAt, ...metadata };
  }

  async function readFeeState(id: string, deliveryId: string) {
    const rows = readOrderPayments(await call("/payments"), id);
    const candidates = rows.filter((row) => row.paymentStage === "REDELIVERY_FEE" && row.transactionType === "PAYMENT" &&
      ["SUCCEEDED", "PENDING"].includes(row.status));
    if (candidates.length > 8 || new Set(candidates.map(({ id }) => id)).size !== candidates.length) throw new Error("Unexpected redelivery payments");
    const records = (await Promise.all(candidates.map(({ id }) => readPayment(id)))).filter(({ redeliveryId }) => redeliveryId === deliveryId);
    if (records.some(({ status, completedAt }) => status === "SUCCEEDED" && completedAt)) return "paid";
    if (records.some(({ status }) => status === "SUCCEEDED")) throw new Error("Missing redelivery settlement time");
    return records.some(({ status }) => status === "PENDING") ? "pending" : "due";
  }

  let sent = false;
  try {
    const current = await currentFee();
    if (!current || (input && !timingSafeEqual(Buffer.from(input.snapshot, "hex"), Buffer.from(current.snapshot, "hex")))) {
      return post ? respond({ error: changed }, 409) : respond({ state: "unavailable" });
    }
    const state = await readFeeState(orderId, current.deliveryId);
    if (state === "paid") return respond({ state, ...fee });
    if (!input) return respond({ state, ...fee, snapshot: current.snapshot });

    const returnUrl = new URL("/order-status", origin);
    returnUrl.searchParams.set("order", orderId);
    if (scope === "guest") returnUrl.searchParams.set("view", "guest");
    sent = true;
    const { data: receipt } = redeliveryPaymentReceipt.parse(await call("/payments", {
      expectedQuoteId: current.expectedQuoteId, deliveryId: current.deliveryId, paymentStage: "REDELIVERY_FEE",
      returnUrl: returnUrl.href, cancelUrl: returnUrl.href,
    }));
    const [payment, latest] = await Promise.all([readPayment(receipt.transactionId), currentFee()]);
    if (latest?.snapshot !== current.snapshot || payment.redeliveryId !== current.deliveryId) return respond({ error: changed }, 409);
    if (payment.status === "SUCCEEDED" && payment.completedAt) return respond({ state: "paid", ...fee });
    if (payment.status !== "PENDING" || payment.checkoutUrl !== receipt.checkoutUrl || Date.parse(receipt.expiresAt) <= Date.now()) {
      return respond({ error: uncertain }, 502);
    }
    return respond({ state: "checkout", ...fee, checkoutUrl: receipt.checkoutUrl, expiresAt: receipt.expiresAt });
  } catch (error) {
    const status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    if (status === 401) return respond({ error: auth }, 401);
    if (status === 403 || (status === 404 && !sent)) return respond({ error: "Redelivery payments are unavailable for this order." }, 404);
    if (status === 429) return respond({ error: "Wait before checking the redelivery fee again." }, 429);
    if (sent && status && [400, 404, 409, 422].includes(status)) return respond({ error: changed }, 409);
    return respond({ error: sent ? uncertain : unavailable }, 502);
  }
}
