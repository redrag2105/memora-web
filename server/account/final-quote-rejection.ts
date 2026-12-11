import { fetchFromGateway } from "../trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { finalQuoteAwaitingConfirmation, readIssuedP2QuoteId } from "../../lib/account-final-confirmation.ts";
import { loadOrderQuote, readPublishedOrderQuote, type accountQuoteDetailSchema } from "../../lib/account-order-quote.ts";
import { readAccountOrderDetail, readOrderPayments, readOrderRings } from "../../lib/account-orders.ts";
import { finalQuoteRejectionInput, finalQuoteRejectionReceipt } from "../../lib/final-quote-rejection.ts";
import { readGuestOrdersBody } from "../guest/orders-http.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";

const quoteBinding = z.object({
  data: z.object({
    currentQuote: z.object({ quoteId: z.uuid(), quoteNo: z.string(), quoteType: z.literal("FINAL"), status: z.literal("ISSUED"),
      subtotalAmount: z.number().default(0), deliveryAmount: z.number().default(0), adjustmentAmount: z.number().default(0),
      totalAmount: z.number(), currency: z.string() }),
  }),
});
const replySchema = z.object({
  statusCode: z.literal(200),
  data: z.object({ orderId: z.uuid(), quoteId: z.uuid(), status: z.literal("REJECTED"), reason: z.string() }),
});
const missing = "This quote is unavailable for this order.";
const stale = "This quote can no longer be declined. Refresh the quote and review its current status.";
const uncertain = "We could not confirm whether the quote was declined. Refresh quote details before trying again.";
const unavailable = "Quote details are temporarily unavailable. Please try again.";
const signIn = "Sign in again to decline the final quote.";
const p2PaymentStarted = "P2_PAYMENT_STARTED";
const paymentStartedMessage = "A production payment has already started for this order. Check its status before making changes.";

class QuoteRejectionUpstreamError extends Error {
  readonly status: number;
  readonly paymentStarted: boolean;
  constructor(status: number, paymentStarted = false) {
    super(unavailable);
    this.status = status;
    this.paymentStarted = paymentStarted;
  }
}

type Detail = z.infer<typeof accountQuoteDetailSchema>;

function reviewedTerms({ quote, lines }: Detail) {
  const { id, versionNo, quoteNo, quoteType, issuedAt, createdAt, subtotalAmount, deliveryAmount, adjustmentAmount, totalAmount, currency } = quote;
  return JSON.stringify([id, versionNo, quoteNo, quoteType, issuedAt, createdAt, subtotalAmount, deliveryAmount, adjustmentAmount,
    totalAmount, currency, lines.map((line) => JSON.stringify(line)).sort()]);
}

function hasStartedP2(payments: ReturnType<typeof readOrderPayments>) {
  return payments.some(({ transactionType, paymentStage, status }) => transactionType === "PAYMENT" &&
    (paymentStage === "MILESTONE_P2" || paymentStage === "P2") && (status === "PENDING" || status === "SUCCEEDED"));
}

export function reviewFinalQuoteRejection(orderId: string, orderPayload: unknown, detail: Detail, secret: Buffer, accessToken: string,
  payments?: ReturnType<typeof readOrderPayments>) {
  const { quote } = detail;
  if (quote.quoteType !== "FINAL" || quote.status !== "ISSUED" || !quote.issuedAt) return null;
  const order = readAccountOrderDetail(orderPayload, orderId);
  const current = quoteBinding.safeParse(orderPayload).data?.data.currentQuote;
  const rings = readOrderRings(orderPayload);
  const canReject = order?.order.status === finalQuoteAwaitingConfirmation ||
    (readIssuedP2QuoteId(orderPayload, orderId) === quote.id && payments && !hasStartedP2(payments));
  if (!canReject || !current || !rings.length ||
      current.quoteId !== quote.id || current.quoteNo !== quote.quoteNo || current.totalAmount !== quote.totalAmount ||
      current.subtotalAmount !== quote.subtotalAmount || current.deliveryAmount !== quote.deliveryAmount ||
      current.adjustmentAmount !== quote.adjustmentAmount || current.currency !== quote.currency) return null;
  return createHmac("sha256", secret).update(JSON.stringify([
    "account-final-quote-rejection-v1", accessToken, orderId, reviewedTerms(detail),
    rings.map(({ id, itemNo, currentVersionId, versionNo }) => [id, itemNo, currentVersionId, versionNo]),
  ])).digest("hex");
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function rejectAccountFinalQuote(request: Request) {
  const config = getAccountConfig();
  if (!config) return json({ error: unavailable }, 503);
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return json({ error: "This account request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return json({ error: signIn }, 401);
  const input = finalQuoteRejectionInput.safeParse(await readGuestOrdersBody(request, 7168)).data;
  if (!input) return json({ error: "Review the final quote and enter a reason for declining it." }, 400);

  const { orderId, quoteId, quoteVersion, snapshot, reason } = input;
  const { baseUrl, secret } = config;
  const orderPath = `/orders/${orderId}`;
  const quotePath = `${orderPath}/quotes/${quoteId}`;
  const { accessExpiresAt, accessToken } = session;
  function upstream(timeout: number) {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]);
    return async (path: string, body?: { quoteId: string; reason: string }): Promise<unknown> => {
      signal.throwIfAborted();
      if (accessExpiresAt <= Date.now()) throw new QuoteRejectionUpstreamError(401);
      const response = await fetchFromGateway(baseUrl + path, {
        method: body ? "POST" : "GET", ...(body && { body: JSON.stringify(body) }),
        headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}`, ...(body && { "Content-Type": "application/json" }) },
        cache: "no-store", credentials: "omit", redirect: "error", signal,
      });
      if (response.status === 200) return response.json();
      if (body && response.status === 409) {
        const issue = z.object({ message: z.string() }).safeParse(await response.json().catch(() => null)).data;
        throw new QuoteRejectionUpstreamError(409, issue?.message === p2PaymentStarted);
      }
      void response.body?.cancel().catch(() => undefined);
      throw new QuoteRejectionUpstreamError(response.ok ? 502 : response.status);
    };
  }

  let attempted = false;
  try {
    const read = upstream(9000);
    const owned = await read(orderPath);
    if (!readAccountOrderDetail(owned, orderId)) return json({ error: missing }, 404);
    const rings = readOrderRings(owned);
    const p2 = readIssuedP2QuoteId(owned, orderId) === quoteId;
    const [selection, payments] = await Promise.all([
      loadOrderQuote(read, { orderId, quoteId, version: quoteVersion, rings, source: "confirmation" }),
      p2 ? read(`${orderPath}/payments`).then((payload) => readOrderPayments(payload, orderId)) : undefined,
    ]);
    if (payments && hasStartedP2(payments)) return json({ code: p2PaymentStarted, error: paymentStartedMessage }, 409);
    const detail = selection?.detail;
    const current = detail && reviewFinalQuoteRejection(orderId, owned, detail, secret, accessToken, payments);
    if (!detail || !current || !timingSafeEqual(Buffer.from(snapshot, "hex"), Buffer.from(current, "hex"))) {
      return json({ error: stale }, 409);
    }

    attempted = true;
    const command = upstream(6500);
    let reply: z.infer<typeof replySchema>["data"] | undefined;
    let writeError: number | undefined;
    try {
      reply = replySchema.safeParse(await command(p2 ? `${quotePath}/reject` : `${orderPath}/quotes/reject`, { quoteId, reason })).data?.data;
    } catch (error) {
      if (error instanceof QuoteRejectionUpstreamError && error.paymentStarted) {
        return json({ code: p2PaymentStarted, error: paymentStartedMessage }, 409);
      }
      if (error instanceof QuoteRejectionUpstreamError) writeError = error.status;
    }
    if (writeError === 401) return json({ error: signIn }, 401);
    if (writeError === 429) return json({ error: "Wait before trying again, then refresh the quote." }, 429);
    const readBack = upstream(5000);
    const saved = readPublishedOrderQuote(await readBack(quotePath), detail.quote, rings, orderId);
    if (saved?.rejection?.reason === reason && reviewedTerms(saved) === reviewedTerms(detail) &&
        (!reply || (reply.orderId === orderId && reply.quoteId === quoteId && reply.reason === reason))) {
      return json(finalQuoteRejectionReceipt.parse({ orderId, quoteId, ...saved.rejection }));
    }
    if (saved?.rejection || (writeError && [400, 403, 404, 409, 422].includes(writeError))) {
      return json({ error: stale }, 409);
    }
    return json({ error: uncertain }, 502);
  } catch (error) {
    const status = error instanceof QuoteRejectionUpstreamError ? error.status : undefined;
    if (status === 401) return json({ error: signIn }, 401);
    if (!attempted && (status === 403 || status === 404)) return json({ error: missing }, 404);
    if (status === 429) return json({ error: "Wait before checking the quote again." }, 429);
    return json({ error: attempted ? uncertain : unavailable }, 502);
  }
}
