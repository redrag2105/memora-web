import { guestOrderQuery, readGuestInvoice, readGuestOrder, readGuestOrderPage, readGuestQuotes } from "../../../../lib/guest-orders.ts";
import type { GuestOrderArtwork } from "../../../../lib/guest-orders.ts";
import { accountPickupProgressSchema, orderListPath, readOrderPickupProgress, readOrderRings } from "../../../../lib/account-orders.ts";
import { readGuestPayment, readGuestPaymentHistory, readGuestReceipt } from "../../../../lib/guest-payments.ts";
import { canResumePayOs } from "../../../../lib/pay-os-resume.ts";
import { productionAuthorizationStatus, productionAuthorizationUnavailable, readOrderProductionView } from "../../../../lib/order-production-lock.ts";
import { pickupAppointmentRoute, pickupBookingFields } from "../../../../server/account/pickup-appointment.ts";
import { readSalesDocumentPdf, salesDocumentDownload } from "../../../../server/account/sales-document.ts";
import {
  hasGuestConfirmationIdentity, loadGuestQuote, readGuestFinalConfirmation, reviewGuestFinalQuote,
} from "../../../../server/guest/final-confirmation.ts";
import { guestOrderCookie, guestOrderLinkCookie } from "../../../../server/guest/order-session.ts";
import { orderHistoryIncomplete, readCompleteOrderHistory } from "../../../../lib/orders/order-history.ts";
import {
  fetchGuestOrderPdf, GuestOrderUpstreamError, guestOrdersJson as json, guestOrdersRequest, guestOrdersUnavailable, guestOrdersUpstream,
} from "../../../../server/guest/orders-http.ts";

const missing = "This guest order or quote is unavailable.";
const documentMissing = "This guest order or document is unavailable.";
const documentUnavailable = "The document is temporarily unavailable. Please try again.";
const verificationNeeded = "Verify your email to view your guest orders.";

export async function GET(request: Request) {
  const config = guestOrdersRequest(request);
  if (!config) return json({ error: "Guest orders are unavailable." }, 404);
  const params = config.url.searchParams;
  const query = guestOrderQuery(Object.fromEntries(params));
  if (!query || params.size !== new Set(params.keys()).size) return json({ error: "Choose a valid order, quote or page." }, 400);
  const { baseUrl, session } = config;
  if (session?.kind !== "access") return json({
    error: verificationNeeded, ...(session?.kind === "challenge" && { verification: "pending" }),
  }, 401);
  const download = "download" in query;
  const receiptId = "receipt" in query ? query.receipt : undefined;
  const invoiceSubview = "invoice" in query || (download && !receiptId);
  const paymentSubview = "payments" in query || "payment" in query || Boolean(receiptId);

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12000)]);
  const read = guestOrdersUpstream(baseUrl, session, signal);

  try {
    if ("designOrders" in query) {
      const artwork: GuestOrderArtwork[] = [];
      for (let start = 0; start < query.designOrders.length && !signal.aborted; start += 3) {
        const batch = await Promise.all(query.designOrders.slice(start, start + 3).map(async (orderId) => {
          try {
            const record = readGuestOrder(await read(`/orders/${orderId}`), orderId);
            if (!record) return;
            return { id: orderId, rings: record.rings.map(({ itemNo, templateName, materialName, targetSize, preview }) =>
              ({ itemNo, templateName, materialName, targetSize, preview })) };
          } catch (error) {
            if (error instanceof GuestOrderUpstreamError && error.status === 401) throw error;
          }
        }));
        for (const record of batch) if (record) artwork.push(record);
      }
      return json(artwork);
    }
    if ("history" in query) {
      const result = await readCompleteOrderHistory(async (page) => readGuestOrderPage(await read(orderListPath(page)), page), signal);
      return result ? json(result) : json({ code: orderHistoryIncomplete, error: "The full order history could not be searched." }, 409);
    }
    if ("page" in query) {
      const { page, status } = query;
      return json(readGuestOrderPage(await read(orderListPath(page, status)), page, status));
    }
    if ("quote" in query) {
      const selected = await loadGuestQuote(read, query.order, query.quote, query.quoteVersion, "display");
      if (!selected) return json({ error: missing }, 404);
      if (!hasGuestConfirmationIdentity(session)) return json(selected.detail);
      const current = reviewGuestFinalQuote(query.order, selected, session, config.secret);
      if (!current) return json(selected.detail);
      if (current.quote.status === "ISSUED") return json({ ...selected.detail, review: current.review });
      try {
        const confirmation = await readGuestFinalConfirmation(read, query.order, current, session);
        return json({ ...selected.detail, ...(confirmation && { confirmation: { ...confirmation, snapshot: current.review.snapshot } }) });
      } catch (error) {
        if (error instanceof GuestOrderUpstreamError && error.status === 401) throw error;
        return json(selected.detail);
      }
    }
    const orderPath = `/orders/${query.order}`;
    const orderPayload = await read(orderPath);
    const result = readGuestOrder(orderPayload, query.order);
    if (!result) return json({ error: missing }, 404);
    const { order, rings, cancellation } = result;
    if ("production" in query) {
      if (!session.identityId || !productionAuthorizationStatus.safeParse(order.status).success) {
        return json({ error: productionAuthorizationUnavailable }, 404);
      }
      try {
        const lock = readOrderProductionView(await read(`${orderPath}/production-lock`), order, readOrderRings(orderPayload));
        return lock ? json(lock) : json({ error: productionAuthorizationUnavailable }, 409);
      } catch (error) {
        if (error instanceof GuestOrderUpstreamError && error.status === 404 && order.status === "AWAITING_FINAL_CONFIRMATION") {
          return json({ orderId: order.id, status: "NO_LOCK_RECORDED" });
        }
        throw error;
      }
    }
    const storeHandoverStatusAvailable = order.fulfillmentMode === "PICKUP";
    if ("pickup" in query) {
      if (!storeHandoverStatusAvailable) return json({ error: "Store handover status is unavailable for this order." }, 404);
      const progress = readOrderPickupProgress(await read(`${orderPath}/handover`), order.status);
      return json(accountPickupProgressSchema.parse({
        ...progress, ...pickupBookingFields(progress, order.id, config.secret, { "X-Guest-Access": session.credential }),
      }));
    }
    const verifiedGuest = session;
    async function downloadDocument(path: string, paymentId?: string) {
      const upstream = await fetchGuestOrderPdf(baseUrl, path, verifiedGuest, signal);
      const pdf = await readSalesDocumentPdf(upstream, signal);
      const current = readGuestOrder(await read(orderPath), order.id);
      if (!current || current.order.orderNo !== order.orderNo) return json({ error: documentMissing }, 404);
      return salesDocumentDownload(pdf, order.id, paymentId);
    }

    if (invoiceSubview) {
      try {
        const path = `${orderPath}/invoice`;
        const value = readGuestInvoice(await read(path), order);
        if (download) return await downloadDocument(path);
        return json({ orderId: order.id, invoice: { state: "ready", value } });
      } catch (error) {
        if (download || !(error instanceof GuestOrderUpstreamError) || error.status !== 404) throw error;
        // Commerce returns 404 both for absent invoices and when order access no longer holds.
        const current = readGuestOrder(await read(orderPath), query.order);
        if (!current || current.order.orderNo !== order.orderNo) return json({ error: "This guest order is unavailable." }, 404);
        return json({ orderId: order.id, invoice: { state: "not-issued" } });
      }
    }
    if ("payments" in query) {
      const payments = readGuestPaymentHistory(await read(`${orderPath}/payments`), order.id);
      return json({ orderId: order.id, payments });
    }
    const paymentId = "payment" in query ? query.payment : receiptId;
    if (paymentId) {
      const paymentPath = `${orderPath}/payments/${paymentId}`;
      const paymentPayload = await read(paymentPath);
      const payment = readGuestPayment(paymentPayload, order.id, paymentId);
      if (!payment) return json({ error: "This payment attempt is unavailable." }, 404);
      const receiptAvailable = payment.status === "SUCCEEDED";
      if ("payment" in query) return json({ orderId: order.id, payment, ...(receiptAvailable && { receiptAvailable }),
        ...(session.identityId && canResumePayOs(orderPayload, paymentPayload, order.id, paymentId, true) && { canResumePayOs: true }) });
      if (!receiptAvailable) return json({ error: "This payment attempt is unavailable." }, 404);
      try {
        const path = `${paymentPath}/receipt`;
        const value = readGuestReceipt(await read(path), order, payment);
        if (download) return await downloadDocument(path, paymentId);
        return json({ orderId: order.id, paymentId, receipt: { state: "ready", value } });
      } catch (error) {
        if (download || !(error instanceof GuestOrderUpstreamError) || error.status !== 404) throw error;
        // A missing receipt and lost access can both return 404.
        const current = readGuestOrder(await read(orderPath), query.order);
        if (!current || current.order.orderNo !== order.orderNo) return json({ error: "This guest order is unavailable." }, 404);
        const currentPayment = readGuestPayment(await read(paymentPath), order.id, paymentId);
        if (currentPayment?.status !== "SUCCEEDED") return json({ error: "This payment attempt is unavailable." }, 404);
        return json({ orderId: order.id, paymentId, receipt: { state: "not-issued" } });
      }
    }
    const view = { order, rings, cancellation, ...(storeHandoverStatusAvailable && { storeHandoverStatusAvailable: true }),
      invoiceAvailable: true, paymentsAvailable: true };
    const quotePath = `${orderPath}/quotes`;
    try {
      const quotes = readGuestQuotes(await read(quotePath), query.order);
      return json({ ...view, quotes: { state: "ready", value: quotes } });
    } catch (error) {
      if (error instanceof GuestOrderUpstreamError && error.status === 401) throw error;
      return json({ ...view, quotes: { state: "unavailable" } });
    }
  } catch (error) {
    if (error instanceof GuestOrderUpstreamError) {
      if (error.status === 401) return json({ error: verificationNeeded }, 401);
      if (error.status === 403 || error.status === 404) {
        return json({ error: download ? documentMissing : paymentSubview ? "This guest order or payment attempt is unavailable." : missing }, 404);
      }
      if (error.status === 429) return json({ error: "Too many requests. Try again shortly." }, 429);
    }
    return json({ error: download ? documentUnavailable : "production" in query ? productionAuthorizationUnavailable : guestOrdersUnavailable }, 502);
  }
}

export function PUT(request: Request) {
  const config = guestOrdersRequest(request);
  const session = config?.session;
  return pickupAppointmentRoute(request, config, session?.kind === "access" ? {
    credentials: { "X-Guest-Access": session.credential }, expiresAt: session.expiresAt,
  } : undefined);
}

export async function DELETE(request: Request) {
  const config = guestOrdersRequest(request);
  if (!config) return json({ error: "Guest orders are unavailable." }, 404);
  if (!config.sameOrigin || config.url.search) return json({ error: "This request could not be verified." }, 403);
  return json({ ok: true }, 200, [guestOrderCookie(null, config.secret, config.secure),
    guestOrderLinkCookie(null, config.secret, config.secure)]);
}
