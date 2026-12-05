import { z } from "zod";
import { readPublishedOrderQuote } from "../../../../lib/account-order-quote.ts";
import { readOrderTimeline } from "../../../../lib/account-order-timeline.ts";
import {
  readAccountOrderDetail, readOrderConfirmations, readOrderConsents, readOrderInvoice, readOrderPage, readOrderPayment,
  readOrderPayments, readOrderPersonalizationSources, readOrderPickupProgress, readOrderQuotes, readOrderReceipt, readOrderRings, readRingVersions,
} from "../../../../lib/account-orders.ts";
import { readFingerprintConstraints } from "../../../../lib/account-ring-constraints.ts";
import { getAccountConfig } from "../../../../server/account/config.ts";
import { readSalesDocumentPdf } from "../../../../server/account/sales-document.ts";
import { readAccountSessionCookie } from "../../../../server/account/session.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const querySchema = z.strictObject({
  page: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().positive()).optional(),
  order: id.optional(),
  receipt: id.optional(),
  payment: id.optional(),
  ring: id.optional(),
  pickup: z.literal("status").optional(),
  timeline: z.literal("activity").optional(),
  quote: id.optional(),
  quoteVersion: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.int().min(1).max(2147483647)).optional(),
  placement: id.optional(),
  placementVersion: id.optional(),
  download: z.literal("pdf").optional(),
}).refine(({ page, order, receipt, payment, ring, pickup, timeline, quote, quoteVersion, placement, placementVersion, download }) => {
  const subviews = [payment, ring, pickup, timeline, quote, placement].filter(Boolean).length;
  return !(page && order) && (!(receipt || download || subviews) || Boolean(order)) &&
    subviews + Number(Boolean(receipt)) <= 1 && !(download && subviews) &&
    Boolean(quote) === Boolean(quoteVersion) && Boolean(placement) === Boolean(placementVersion);
});

const unavailable = "Orders are temporarily unavailable. Please try again.";
const missing = "This order or document is unavailable.";
const documentUnavailable = "This document is temporarily unavailable. Please try again.";
const paymentUnavailable = "Payment details are temporarily unavailable. Please try again.";
const placementUnavailable = "Engraving limits are unavailable for this ring.";

class OrderReadError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(unavailable);
    this.status = status;
  }
}

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function readSection<T>(read: () => Promise<T>, allowMissing = false) {
  try {
    return { state: "ready" as const, value: await read() };
  } catch (cause) {
    if (cause instanceof OrderReadError) {
      if (cause.status === 401) throw cause;
      if (allowMissing && cause.status === 404) return { state: "absent" as const };
    }
    return { state: "unavailable" as const };
  }
}

export async function GET(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: unavailable }, 503);
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) {
    return respond({ error: "Sign in to view your orders." }, 401);
  }

  const query = new URL(request.url).searchParams;
  const selection = querySchema.safeParse(Object.fromEntries(query));
  if (!selection.success || query.size !== new Set(query.keys()).size) {
    return respond({ error: "Choose a valid order, document or page." }, 400);
  }

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]);
  const { baseUrl } = config;
  const { accessToken, accessExpiresAt } = session;
  async function fetchRecord(path: string, accept: "application/json" | "application/pdf") {
    if (accessExpiresAt <= Date.now()) throw new OrderReadError(401);
    const response = await fetch(baseUrl + path, {
      headers: { Accept: accept, Authorization: `Bearer ${accessToken}` },
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new OrderReadError(response.status);
    }
    return response;
  }
  const read = async (path: string): Promise<unknown> => (await fetchRecord(path, "application/json")).json();

  const {
    order: orderId, page = 1, receipt: transactionId, payment: paymentId, ring: ringId, pickup, timeline,
    quote: quoteId, quoteVersion, placement: placementRingId, placementVersion, download,
  } = selection.data;
  try {
    // The BE scopes both Order reads to the bearer account and omits customer identity fields.
    if (!orderId) {
      return respond(readOrderPage(await read(`/orders?page=${page}&limit=12`), page));
    }

    const path = `/orders/${orderId}`;
    const payload = await read(path);
    const detail = readAccountOrderDetail(payload, orderId);
    if (!detail) return respond({ error: missing }, 404);
    const { order, nextPayment } = detail;

    if (download) {
      const documentPath = transactionId ? `${path}/payments/${transactionId}/receipt` : `${path}/invoice`;
      const details = await read(documentPath);
      if (transactionId) {
        if (!readOrderReceipt(details, orderId, transactionId, order.orderNo)) return respond({ error: missing }, 404);
      } else {
        readOrderInvoice(details, orderId, order.orderNo);
      }

      const pdf = await readSalesDocumentPdf(await fetchRecord(`${documentPath}?format=pdf`, "application/pdf"), signal);
      const filename = transactionId ? `receipt-${transactionId}.pdf` : `invoice-${orderId}.pdf`;
      return new Response(pdf, { headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(pdf.length),
        "X-Content-Type-Options": "nosniff",
      } });
    }

    if (transactionId) {
      const payload = await read(`${path}/payments/${transactionId}/receipt`);
      const receipt = readOrderReceipt(payload, orderId, transactionId, order.orderNo);
      return receipt ? respond({ receipt }) : respond({ error: missing }, 404);
    }

    if (paymentId) {
      const payment = readOrderPayment(await read(`${path}/payments/${paymentId}`), orderId, paymentId);
      return payment ? respond({ order, payment }) : respond({ error: "This payment is unavailable." }, 404);
    }

    if (timeline) return respond(readOrderTimeline(await read(`${path}/timeline`), order));

    const rings = readOrderRings(payload);
    if (quoteId) {
      const selected = readOrderQuotes(await read(`${path}/quotes`), orderId)
        .find(({ id, versionNo }) => id === quoteId && versionNo === quoteVersion);
      if (!selected) return respond({ error: "This quote is unavailable for this order." }, 404);
      const quote = readPublishedOrderQuote(await read(`${path}/quotes/${quoteId}`), selected, rings);
      return quote ? respond(quote) : respond({ error: "This quote changed. Refresh the order to see its latest details." }, 409);
    }
    if (placementRingId) {
      const ring = rings.find(({ id }) => id === placementRingId);
      if (!ring || ring.personalizationPackage !== "FINGERPRINT") return respond({ error: placementUnavailable }, 404);
      if (ring.currentVersionId !== placementVersion) {
        return respond({ error: "The current ring version changed. Reopen its version history." }, 409);
      }
      const limits = await readFingerprintConstraints({
        orderId, ring, read,
        readCurrentRing: async () => {
          const latest = await read(path);
          return readAccountOrderDetail(latest, orderId)
            ? readOrderRings(latest).find(({ id }) => id === ring.id)
            : undefined;
        },
      });
      return limits ? respond(limits) : respond({ error: placementUnavailable }, 404);
    }

    const storeHandoverStatusAvailable = order.fulfillmentMode === "PICKUP" && rings.length > 0 &&
      rings.every(({ personalizationPackage }) => personalizationPackage === "NONE");
    if (pickup) {
      if (!storeHandoverStatusAvailable) return respond({ error: "Store handover status is unavailable for this order." }, 404);
      return respond(readOrderPickupProgress(await read(`${path}/handover`)));
    }
    if (ringId) {
      const ring = rings.find(({ id }) => id === ringId);
      if (!ring) return respond({ error: "This ring is unavailable." }, 404);
      const versions = readRingVersions(await read(`${path}/items/${ring.id}/versions`), orderId, ring);
      return respond({ order, ring: { id: ring.id, itemNo: ring.itemNo, templateName: ring.templateName }, versions });
    }

    const [quotes, confirmations, payments, invoice, consents, personalizationSources] = await Promise.all([
      readSection(async () => readOrderQuotes(await read(`${path}/quotes`), orderId)),
      readSection(async () => readOrderConfirmations(await read(`${path}/final-confirmations`), orderId)),
      readSection(async () => readOrderPayments(await read(`${path}/payments`), orderId)),
      readSection(async () => readOrderInvoice(await read(`${path}/invoice`), orderId, order.orderNo), true),
      readSection(async () => readOrderConsents(await read(`${path}/consents`), orderId)),
      readSection(async () => readOrderPersonalizationSources(await read(`${path}/personalization-sources`))),
    ]);
    return respond({ order, rings: rings.map(({ id, itemNo, templateName }) => ({ id, itemNo, templateName })),
      storeHandoverStatusAvailable, quotes, confirmations, nextPayment, payments, invoice, consents, personalizationSources });
  } catch (cause) {
    if (cause instanceof OrderReadError) {
      if (cause.status === 401) return respond({ error: "Sign in to view your orders." }, 401);
      if (orderId && ([403, 404].includes(cause.status) || ((transactionId || download) && cause.status === 400))) {
        return respond({ error: missing }, 404);
      }
    }
    if (placementRingId && cause instanceof OrderReadError && cause.status === 409) {
      return respond({ error: placementUnavailable }, 409);
    }
    return respond({ error: timeline ? "Order activity is temporarily unavailable. Please try again."
      : quoteId ? "Quote details are temporarily unavailable. Please try again."
      : placementRingId ? placementUnavailable
      : pickup ? "Store handover status is temporarily unavailable. Please try again."
      : paymentId ? paymentUnavailable : download ? documentUnavailable : unavailable }, 502);
  }
}
