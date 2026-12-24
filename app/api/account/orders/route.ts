import { z } from "zod";
import { finalQuoteAwaitingConfirmation, finalQuoteConfirmationInput, readIssuedP2QuoteId } from "../../../../lib/account-final-confirmation.ts";
import { loadOrderQuote } from "../../../../lib/account-order-quote.ts";
import { readOrderTimeline } from "../../../../lib/account-order-timeline.ts";
import { productionAuthorizationStatus, productionAuthorizationUnavailable, readOrderProductionView } from "../../../../lib/order-production-lock.ts";
import { canResumePayOs } from "../../../../lib/pay-os-resume.ts";
import {
  accountPickupProgressSchema, orderDesignPhase, orderListLimit, orderListPath, orderListStatusSchema, orderRingDisplay, readAccountOrderDetail, readCurrentRingReview,
  readOrderConfirmations, readOrderConsentRecords, readOrderConsents, readOrderInvoice, readOrderPage, readOrderPayment,
  readOrderPayments, readOrderPersonalizationSources, readOrderPickupProgress, readOrderPickupSession, readOrderQuotes, readOrderReceipt,
  readOrderRings, readOrderSourceRecords, readRingMemoryCard, readRingReplacementCertificates, readRingHistory, type OrderDesignSnapshot,
} from "../../../../lib/account-orders.ts";
import { readActivePersonalizationEvidence, readFingerprintConstraints } from "../../../../lib/account-ring-constraints.ts";
import { readSoundwaveSourceSummary, soundwaveSourceScope } from "../../../../lib/account-soundwave-source.ts";
import { hasPaidSoundwaveDeposit, soundwaveUploadOrderStatus } from "../../../../lib/account-soundwave.ts";
import { readRingSourceProcessing, selectRingProcessingSource } from "../../../../lib/account-source-processing.ts";
import { getAccountConfig } from "../../../../server/account/config.ts";
import { orderHistoryIncomplete, readCompleteOrderHistory } from "../../../../lib/orders/order-history.ts";
import { validateAccountOrderPage } from "../../../../lib/orders/account-order-list-page.ts";
import { collectionFailure } from "../../../../lib/customer-collection.ts";
import { collectionAccessFailure, readCollectionGatewayReason } from "../../../../server/account/customer-collection-access.ts";
import { guestOrderSyncRequired, guestOrderSyncRequiredMessage } from "../../../../lib/guest-order-sync.ts";
import { trustedGatewayHeaders } from "../../../../server/trusted-client-ip.ts";
import { hasOrderRingMemory, isMemoryOrderAfterDeposit, isPendingMemoryDesignStage } from "../../../../lib/orders/memory-design-context.ts";
import {
  readFinalQuoteAudit, readFinalQuoteWrite, reviewAccountFinalQuote, reviewFinalQuoteProductionPayment,
} from "../../../../server/account/final-confirmation.ts";
import { reviewFinalQuoteRejection } from "../../../../server/account/final-quote-rejection.ts";
import { reviewConsentWithdrawal } from "../../../../server/account/consent-withdrawal.ts";
import { readConsentCoverage } from "../../../../server/account/consent-acceptance.ts";
import { canWatchPayosAttempt, readPaymentSucceededSignal } from "../../../../server/account/payment-status-stream.ts";
import { pickupAppointmentRoute, pickupBookingFields } from "../../../../server/account/pickup-appointment.ts";
import { readSalesDocumentPdf, salesDocumentDownload } from "../../../../server/account/sales-document.ts";
import { readAccountSessionCookie, type AccountSession } from "../../../../server/account/session.ts";
import { getSoundwaveStorageOrigin, readSoundwaveUploadScopes } from "../../../../server/account/soundwave.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const querySchema = z.strictObject({
  history: z.literal("complete").optional(),
  designOrders: z.string().max(orderListLimit * 37).transform((value) => value.split(","))
    .pipe(z.array(id).min(1).max(orderListLimit).refine((ids) => new Set(ids).size === ids.length)).optional(),
  page: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().positive()).optional(),
  status: orderListStatusSchema.optional(),
  order: id.optional(),
  receipt: id.optional(),
  payment: id.optional(),
  paymentUpdate: z.literal("once").optional(),
  ring: id.optional(),
  pickup: z.literal("status").optional(),
  timeline: z.literal("activity").optional(),
  production: z.literal("authorization").optional(),
  quote: id.optional(),
  quoteVersion: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.int().min(1).max(2147483647)).optional(),
  placement: id.optional(),
  placementVersion: id.optional(),
  wavecode: id.optional(),
  wavecodeVersion: id.optional(),
  processing: id.optional(),
  processingVersion: id.optional(),
  download: z.literal("pdf").optional(),
}).refine(({ history, page, status, order, receipt, payment, paymentUpdate, ring, pickup, timeline, production, quote, quoteVersion, placement, placementVersion,
  wavecode, wavecodeVersion, processing, processingVersion, download }) => {
  const subviews = [payment, ring, pickup, timeline, production, quote, placement, wavecode, processing].filter(Boolean).length;
  return !(history && (page || status || order)) && !((page || status) && order) && (!(receipt || download || subviews) || Boolean(order)) &&
    subviews + Number(Boolean(receipt)) <= 1 && !(download && subviews) && (!paymentUpdate || Boolean(payment)) &&
    Boolean(quote) === Boolean(quoteVersion) && Boolean(placement) === Boolean(placementVersion) &&
    Boolean(wavecode) === Boolean(wavecodeVersion) && Boolean(processing) === Boolean(processingVersion);
});

const unavailable = "Orders are temporarily unavailable. Please try again.";
const missing = "This order or document is unavailable.";
const documentUnavailable = "This document is temporarily unavailable. Please try again.";
const paymentUnavailable = "Payment details are temporarily unavailable. Please try again.";
const placementUnavailable = "Engraving limits are unavailable for this ring.";
const wavecodeUnavailable = "SoundWave source details are temporarily unavailable. Please try again.";
const processingUnavailable = "Source processing status is temporarily unavailable. Please try again.";
const confirmationStale = "This quote can no longer be confirmed. Refresh the order and review its current quote.";
const confirmationUncertain = "We could not verify whether the quote was confirmed. Check its status before continuing.";
const confirmationSignIn = "Sign in again to confirm the final quote.";
class OrderReadError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, code?: string) {
    super(unavailable);
    this.status = status;
    this.code = code;
  }
}

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function noPaymentUpdate() {
  return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
}

function ordersUpstream(baseUrl: string, { accessToken, accessExpiresAt }: AccountSession, signal: AbortSignal) {
  return async function fetchRecord(path: string, accept: "application/json" | "application/pdf" | "text/event-stream", write?: { quoteId: string }) {
    signal.throwIfAborted();
    if (accessExpiresAt <= Date.now()) throw new OrderReadError(401);
    const response = await fetch(baseUrl + path, {
      headers: { Accept: accept, Authorization: `Bearer ${accessToken}`, ...await trustedGatewayHeaders(), ...(write && { "Content-Type": "application/json" }) },
      ...(write && { method: "POST", body: JSON.stringify(write) }),
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      signal,
    });
    if (!response.ok || (write && response.status !== 200)) {
      if (response.status === 409 || (response.status === 400 && path.startsWith("/orders?"))) {
        const payload = await response.json().catch(() => null);
        throw new OrderReadError(response.status, readCollectionGatewayReason(response.status, payload));
      }
      void response.body?.cancel().catch(() => undefined);
      throw new OrderReadError(response.ok ? 502 : response.status);
    }
    return response;
  };
}

type ReadOrderRecord = (path: string) => Promise<unknown>;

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

async function readRingReviews(read: ReadOrderRecord, orderId: string, rings: ReturnType<typeof readOrderRings>) {
  return Promise.all(rings.map(async (ring) => {
    if (!ring.personalizationPackage || ring.personalizationPackage === "NONE") return;
    const review = await readSection(async () => readCurrentRingReview(await read(`/orders/${orderId}/items/${ring.id}/versions`), orderId, ring));
    if (review.state === "ready") return review.value;
  }));
}

async function readDesignSnapshots(read: ReadOrderRecord, orderIds: string[]) {
  const snapshots: OrderDesignSnapshot[] = [];
  for (let start = 0; start < orderIds.length; start += 3) {
    const batch = await Promise.all(orderIds.slice(start, start + 3).map(async (orderId) => {
      const record = await readSection(async () => {
        const payload = await read(`/orders/${orderId}`);
        const detail = readAccountOrderDetail(payload, orderId);
        if (!detail) return;
        const { status } = detail.order;
        const rings = readOrderRings(payload);
        const reviews = status === orderDesignPhase ? await readRingReviews(read, orderId, rings) : undefined;
        return { id: orderId, status, issuedP2QuoteId: readIssuedP2QuoteId(payload, orderId),
          rings: rings.map((ring, index) => ({ ...orderRingDisplay(ring), review: reviews?.[index] })) };
      });
      return record.state === "ready" ? record.value : undefined;
    }));
    for (const snapshot of batch) if (snapshot) snapshots.push(snapshot);
  }
  return snapshots;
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
  if (!selection.success || query.size !== new Set(query.keys()).size || (selection.data.designOrders && query.size !== 1)) {
    return respond({ error: "Choose a valid order, document or page." }, 400);
  }

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]);
  const fetchRecord = ordersUpstream(config.baseUrl, session, signal);
  const read = async (path: string): Promise<unknown> => (await fetchRecord(path, "application/json")).json();

  const {
    order: orderId, page = 1, status, history, designOrders, receipt: transactionId, payment: paymentId, paymentUpdate, ring: ringId, pickup, timeline, production,
    quote: quoteId, quoteVersion, placement: placementRingId, placementVersion, wavecode: wavecodeRingId, wavecodeVersion,
    processing: processingRingId, processingVersion, download,
  } = selection.data;
  if (paymentUpdate) {
    if (request.headers.get("Sec-Fetch-Site") !== "same-origin") {
      return respond({ error: paymentUnavailable }, 403);
    }
  }
  try {
    // The BE scopes both Order reads to the bearer account and omits customer identity fields.
    if (designOrders) return respond(await readDesignSnapshots(read, designOrders));
    if (!orderId) {
      try {
        const readPage = async (current: number) => readOrderPage(await read(orderListPath(current, status)), current, status);
        if (history) {
          const result = await readCompleteOrderHistory(readPage, signal);
          return result ? respond(result) : respond({ code: orderHistoryIncomplete, error: "The full order history could not be searched." }, 409);
        }
        return respond(validateAccountOrderPage(await readPage(page), page, status));
      } catch (cause) {
        if (cause instanceof OrderReadError) {
          const failure = await collectionAccessFailure(cause.status, cause.code, async () => {
            const identity = await readSection(() => read("/identities/me"));
            return identity.state === "ready" ? identity.value : undefined;
          });
          return respond({ code: failure.code, error: unavailable }, failure.status);
        }
        const invalid = cause instanceof z.ZodError || cause instanceof SyntaxError ||
          (cause instanceof Error && cause.message === "Unexpected order page");
        return respond({ code: invalid ? collectionFailure.invalid : collectionFailure.network, error: unavailable }, 502);
      }
    }

    const path = `/orders/${orderId}`;
    const payload = await read(path);
    const detail = readAccountOrderDetail(payload, orderId);
    if (!detail) return respond({ error: missing }, 404);
    const { order, nextPayment, cancellation } = detail;

    if (production) {
      const rings = readOrderRings(payload);
      if (!productionAuthorizationStatus.safeParse(order.status).success || !rings.length) {
        return respond({ error: productionAuthorizationUnavailable }, 404);
      }
      try {
        const lock = readOrderProductionView(await read(`${path}/production-lock`), order, rings);
        return lock ? respond(lock) : respond({ error: productionAuthorizationUnavailable }, 409);
      } catch (error) {
        if (error instanceof OrderReadError && error.status === 404 && order.status === "AWAITING_FINAL_CONFIRMATION") {
          return respond({ orderId: order.id, status: "NO_LOCK_RECORDED" });
        }
        throw error;
      }
    }

    if (download) {
      const documentPath = transactionId ? `${path}/payments/${transactionId}/receipt` : `${path}/invoice`;
      const details = await read(documentPath);
      if (transactionId) {
        if (!readOrderReceipt(details, orderId, transactionId, order.orderNo)) return respond({ error: missing }, 404);
      } else {
        readOrderInvoice(details, orderId, order.orderNo);
      }

      const pdf = await readSalesDocumentPdf(await fetchRecord(`${documentPath}?format=pdf`, "application/pdf"), signal);
      return salesDocumentDownload(pdf, orderId, transactionId);
    }

    if (transactionId) {
      const payload = await read(`${path}/payments/${transactionId}/receipt`);
      const receipt = readOrderReceipt(payload, orderId, transactionId, order.orderNo);
      return receipt ? respond({ receipt }) : respond({ error: missing }, 404);
    }

    if (paymentId) {
      const paymentPayload = await read(`${path}/payments/${paymentId}`);
      const payment = readOrderPayment(paymentPayload, orderId, paymentId);
      if (!payment) return respond({ error: "This payment is unavailable." }, 404);
      const canWatchStatus = canWatchPayosAttempt(paymentPayload, payment);
      if (!paymentUpdate) return respond({ order, payment, ...(canWatchStatus && { canWatchStatus }),
        ...(canResumePayOs(payload, paymentPayload, orderId, paymentId) && { canResumePayOs: true }) });
      if (!canWatchStatus) return noPaymentUpdate();

      const waitMs = Math.min(30_000, session.accessExpiresAt - Date.now());
      if (waitMs <= 0) return noPaymentUpdate();
      const updateSignal = AbortSignal.any([request.signal, AbortSignal.timeout(waitMs)]);
      try {
        const openEvents = ordersUpstream(config.baseUrl, session, updateSignal);
        const stream = await openEvents(`${path}/payments/stream`, "text/event-stream");
        return await readPaymentSucceededSignal(stream, orderId, paymentId, updateSignal)
          ? respond({ refresh: true }) : noPaymentUpdate();
      } catch (cause) {
        if (updateSignal.aborted) return noPaymentUpdate();
        throw cause;
      }
    }

    if (timeline) return respond(readOrderTimeline(await read(`${path}/timeline`), order));

    const rings = readOrderRings(payload);
    if (quoteId && quoteVersion) {
      const selected = await loadOrderQuote(read, { orderId, quoteId, version: quoteVersion, rings, source: "display" });
      if (!selected) return respond({ error: "This quote is unavailable for this order." }, 404);
      const { detail, quotePayload } = selected;
      if (!detail) return respond({ error: "This quote changed. Refresh the order to see its latest details." }, 409);
      if (detail.quote.status === "ISSUED" && readIssuedP2QuoteId(payload, orderId) === quoteId) {
        const payments = await readSection(async () => readOrderPayments(await read(`${path}/payments`), orderId));
        const rejectionReview = reviewFinalQuoteRejection(orderId, payload, detail, config.secret, session.accessToken,
          payments.state === "ready" ? payments.value : undefined);
        return respond({ ...detail, payToConfirm: true, productionPayment: reviewFinalQuoteProductionPayment(orderId, payload, detail),
          ...(rejectionReview && { rejectionReview }) });
      }
      const rejectionReview = reviewFinalQuoteRejection(orderId, payload, detail, config.secret, session.accessToken);
      const quoteDetail = { ...detail, ...(rejectionReview && { rejectionReview }) };
      const review = await readSection(() => reviewAccountFinalQuote({ orderId, orderPayload: payload, quotePayload, detail, secret: config.secret }, read));
      const current = review.state === "ready" ? review.value : null;
      if (current?.quote.status === "ISSUED") return respond({ ...quoteDetail, review: current.review });
      if (current?.quote.status === "ACCEPTED") {
        const receipt = await readSection(async () => readFinalQuoteAudit(
          await read(`${path}/final-confirmations`), orderId, current.quote, current.items, current.status,
        ));
        if (receipt.state === "ready" && receipt.value) {
          return respond({ ...quoteDetail, confirmation: { ...receipt.value, snapshot: current.review.snapshot } });
        }
      }
      return respond(quoteDetail);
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
    if (wavecodeRingId && wavecodeVersion) {
      const ring = rings.find(({ id }) => id === wavecodeRingId);
      if (ring?.personalizationPackage !== "SOUNDWAVE") return respond({ error: missing }, 404);
      const versionChanged = "The current ring version changed. Reopen its version history.";
      if (ring.currentVersionId !== wavecodeVersion) return respond({ error: versionChanged }, 409);
      const view = { orderId, ringId: wavecodeRingId, versionId: wavecodeVersion };
      const empty = { ...view, source: { state: "unavailable" } };
      const readEvidence = () => readActivePersonalizationEvidence(orderId, wavecodeRingId, read, "SOUNDWAVE");
      const evidence = await readEvidence();
      if (!evidence) return respond(empty);
      const scope = soundwaveSourceScope(evidence, rings);
      if (!scope) return respond(empty);

      const source = readSoundwaveSourceSummary(
        await read(`/personalization-sources/${evidence.sourceId}/wavecode`), getSoundwaveStorageOrigin(),
      );
      const [latest, currentEvidence] = await Promise.all([read(path), readEvidence()]);
      const currentRings = readOrderRings(latest);
      const currentRing = currentRings.find(({ id }) => id === wavecodeRingId);
      if (!readAccountOrderDetail(latest, orderId) || currentRing?.currentVersionId !== wavecodeVersion ||
        currentRing.personalizationPackage !== "SOUNDWAVE") {
        return respond({ error: versionChanged }, 409);
      }
      if (currentEvidence?.sourceId !== evidence.sourceId || currentEvidence.consentId !== evidence.consentId ||
        currentEvidence.bindingMode !== evidence.bindingMode || soundwaveSourceScope(currentEvidence, currentRings) !== scope) {
        return respond(empty);
      }
      return respond({ ...view, source, ...(source.state === "ready" && scope === "shared" && { sharedSource: true }) });
    }

    if (processingRingId && processingVersion) {
      const ring = rings.find(({ id }) => id === processingRingId);
      const kind = ring?.personalizationPackage;
      if (!ring || (kind !== "FINGERPRINT" && kind !== "SOUNDWAVE")) return respond({ error: missing }, 404);
      const versionChanged = "The current ring version changed. Reopen its version history.";
      if (ring.currentVersionId !== processingVersion) return respond({ error: versionChanged }, 409);
      const view = { orderId, ringId: processingRingId, versionId: processingVersion };
      const empty = { ...view, processing: { state: "unavailable" } };
      const sourcePath = `${path}/personalization-sources`;
      const sourceForRing = (sources: unknown, records: typeof rings) =>
        selectRingProcessingSource(sources, processingRingId, kind, records);
      const sources = await read(sourcePath);
      const source = sourceForRing(sources, rings);
      if (!source) {
        if (kind !== "SOUNDWAVE" || order.status !== soundwaveUploadOrderStatus || !getSoundwaveStorageOrigin()) return respond(empty);
        const [consents, payments] = await Promise.all([
          readSection(() => read(`${path}/consents`)),
          readSection(async () => readOrderPayments(await read(`${path}/payments`), orderId)),
        ]);
        const canUpload = consents.state === "ready" && payments.state === "ready" && hasPaidSoundwaveDeposit(payments.value) &&
          readSoundwaveUploadScopes(payload, orderId, consents.value, sources).some(({ rings }) => rings.some(({ id }) => id === ring.id));
        return respond(canUpload ? { ...empty, canUploadSoundwave: true } : empty);
      }

      const value = readRingSourceProcessing(await read(`/personalization-sources/${source.sourceId}/processing`), source.sourceId, kind);
      const [latest, latestSources] = await Promise.all([read(path), read(sourcePath)]);
      const latestRings = readOrderRings(latest);
      const current = latestRings.find(({ id }) => id === processingRingId);
      if (!readAccountOrderDetail(latest, orderId) || current?.currentVersionId !== processingVersion ||
        current.personalizationPackage !== kind) return respond({ error: versionChanged }, 409);
      const currentSource = sourceForRing(latestSources, latestRings);
      if (currentSource?.sourceId !== source.sourceId || currentSource.bindingMode !== source.bindingMode ||
        currentSource.ringScope !== source.ringScope) return respond(empty);
      return respond({ ...view, processing: { state: "ready", value } });
    }

    const storeHandoverStatusAvailable = order.fulfillmentMode === "PICKUP" && rings.length > 0 &&
      rings.every(({ personalizationPackage }) => personalizationPackage !== undefined);
    if (pickup) {
      if (!storeHandoverStatusAvailable) return respond({ error: "Store handover status is unavailable for this order." }, 404);
      const handoverPath = `${path}/handover`;
      const pickupView = (progress: ReturnType<typeof readOrderPickupProgress> & { sessionDetails?: unknown }) =>
        respond(accountPickupProgressSchema.parse({
          ...progress, ...pickupBookingFields(progress, orderId, config.secret, { Authorization: `Bearer ${session.accessToken}` }),
        }));
      const progress = readOrderPickupProgress(await read(handoverPath), order.status);
      if (!progress.sessionId) return pickupView(progress);

      const sessionId = progress.sessionId;
      const sessionInfo = await readSection(async () => readOrderPickupSession(
        await read(`/fulfillment/handover-sessions/${sessionId}`), sessionId,
      ));
      if (sessionInfo.state !== "ready") return pickupView(progress);

      const latest = readOrderPickupProgress(await read(handoverPath), order.status);
      const { status, expiresAt, verifiedAt, verificationExpiresAt } = sessionInfo.value;
      if (latest.sessionId !== sessionId || latest.status !== status || latest.appointmentId !== progress.appointmentId) {
        return pickupView(latest);
      }
      const verification = status === "VERIFIED" && verifiedAt ? {
        verifiedAt,
        ...(verificationExpiresAt && Date.parse(verificationExpiresAt) > Date.parse(verifiedAt) && { verificationExpiresAt }),
      } : {};
      return pickupView({
        ...latest, sessionDetails: { expiresAt, ...verification },
      });
    }
    if (ringId) {
      const ring = rings.find(({ id }) => id === ringId);
      if (!ring) return respond({ error: "This ring is unavailable." }, 404);
      const ringPath = `${path}/items/${ring.id}`;
      const certificatesEligible = order.fulfillmentMode === "PICKUP" && ["READY_FOR_HANDOVER", "COMPLETED"].includes(order.status);
      const memorySelected = hasOrderRingMemory(ring);
      const memoryAvailable = memorySelected && isMemoryOrderAfterDeposit(order.status);
      const versions = read(`${ringPath}/versions`).then((details) => readRingHistory(details, orderId, ring));
      const details = memoryAvailable || certificatesEligible ? read(ringPath) : undefined;
      const otherSoundwave = order.status === orderDesignPhase && ring.personalizationPackage === "SOUNDWAVE"
        ? rings.find(({ id, personalizationPackage }) => id !== ring.id && personalizationPackage === "SOUNDWAVE") : undefined;
      const [history, replacementCertificates, memoryCard, siblingReview] = await Promise.all([
        versions,
        certificatesEligible ? readSection(async () => readRingReplacementCertificates(await details, orderId, ring)) : undefined,
        memoryAvailable ? details?.then(async (value) => {
          const card = readRingMemoryCard(value, orderId, ring.id);
          if (card?.status !== "PENDING") return card;
          if (!isPendingMemoryDesignStage(order.status, cancellation?.status)) return;
          const payments = readOrderPayments(await read(`${path}/payments`), orderId);
          return hasPaidSoundwaveDeposit(payments) ? card : undefined;
        }).catch(() => undefined) : undefined,
        otherSoundwave && readRingReviews(read, orderId, [otherSoundwave]).then(([review]) => review),
      ]);
      const unfinished = otherSoundwave && siblingReview && ["DRAFT", "READY_FOR_REVIEW", "CHANGES_REQUESTED"].includes(siblingReview.status);
      return respond({
        order, ring: { id: ring.id, itemNo: ring.itemNo, templateName: ring.templateName }, ...history, replacementCertificates,
        siblings: rings.map(({ id, itemNo, templateName }) => ({ id, itemNo, templateName })),
        ...(ring.personalizationPackage === "SOUNDWAVE" && { soundwaveSourceAvailable: true }),
        ...(unfinished && { unfinishedSoundwaveRing: { id: otherSoundwave.id, itemNo: otherSoundwave.itemNo } }),
        ...(memorySelected && { memorySelected: true, memoryCard }),
      });
    }

    const consentPayload = read(`${path}/consents`);
    const sourcePayload = read(`${path}/personalization-sources`);
    const issuedP2QuoteId = readIssuedP2QuoteId(payload, orderId);
    const ringReviews = order.status === orderDesignPhase || issuedP2QuoteId ? readRingReviews(read, orderId, rings) : undefined;
    const eligibleMemoryRings = isMemoryOrderAfterDeposit(order.status) ? rings.filter(hasOrderRingMemory) : [];
    const [quotes, confirmations, payments, invoice, consents, personalizationSources, reviews, memoryCards] = await Promise.all([
      readSection(async () => readOrderQuotes(await read(`${path}/quotes`), orderId)),
      readSection(async () => readOrderConfirmations(await read(`${path}/final-confirmations`), orderId)),
      readSection(async () => readOrderPayments(await read(`${path}/payments`), orderId)),
      readSection(async () => readOrderInvoice(await read(`${path}/invoice`), orderId, order.orderNo), true),
      readSection(async () => readOrderConsents(await consentPayload, orderId, (consent) =>
        consent.status === "ACCEPTED" && consent.revokedAt === null
          ? reviewConsentWithdrawal(consent, rings, config.secret, session.accessToken) : undefined)),
      readSection(async () => readOrderPersonalizationSources(await sourcePayload)),
      ringReviews,
      Promise.all(eligibleMemoryRings.map(async ({ id }) => {
        const card = await read(`${path}/items/${id}`).then((result) => readRingMemoryCard(result, orderId, id)).catch(() => undefined);
        return card ? [{ ringId: id, cardId: card.id, status: card.status,
          hasLetter: card.template === undefined ? undefined : card.template !== null }] : [];
      })).then((cards) => cards.flat()),
    ]);
    const personalizing = order.status === soundwaveUploadOrderStatus &&
      rings.some(({ personalizationPackage }) => personalizationPackage && personalizationPackage !== "NONE");
    const paid = payments.state === "ready" && hasPaidSoundwaveDeposit(payments.value);
    const personalizationConsent = personalizing
      ? (paid && consents.state === "ready" ? readConsentCoverage(payload, rings, readOrderConsentRecords(await consentPayload, orderId)) : undefined)
        ?? { state: "unavailable", acceptedRingIds: [] }
      : undefined;
    const sourceRecords = personalizing && personalizationSources.state === "ready" ? readOrderSourceRecords(await sourcePayload) : [];
    const fingerprintSources = rings.flatMap((ring) => {
      if (ring.personalizationPackage !== "FINGERPRINT") return [];
      const sources = sourceRecords.filter(({ sourceType, ringItemIds }) => sourceType === "FINGERPRINT" && ringItemIds.includes(ring.id));
      return sources.length === 1 ? [{ ringId: ring.id, status: sources[0].status }] : [];
    });
    const recordedSoundwaveRings = sourceRecords.length
      ? rings.filter((ring) => ring.personalizationPackage === "SOUNDWAVE" &&
        sourceRecords.some((source) => source.sourceType === "SOUNDWAVE" &&
          ["ACCEPTED", "PROCESSING", "READY", "PROCESSING_FAILED"].includes(source.status) && source.ringItemIds.includes(ring.id)))
        .map(({ id }) => id) : [];
    const soundwaveUploadScopes = getSoundwaveStorageOrigin() && personalizing && paid &&
      consents.state === "ready" && personalizationSources.state === "ready"
      ? readSoundwaveUploadScopes(payload, orderId, await consentPayload, await sourcePayload)
        .map((scope) => ({ rings: scope.rings.map(({ id, itemNo }) => ({ id, itemNo })) }))
      : [];
    return respond({ order, cancellation, rings: rings.map((ring, index) =>
      ({ ...orderRingDisplay(ring), memoryEnabled: ring.memoryEnabled, review: reviews?.[index] })),
      storeHandoverStatusAvailable, quotes, confirmations, nextPayment, issuedP2QuoteId, payments, invoice, consents, personalizationSources,
      personalizationConsent, ...(recordedSoundwaveRings.length > 0 && { recordedSoundwaveRings }),
      ...(fingerprintSources.length > 0 && { fingerprintSources }),
      ...(memoryCards.length > 0 && { memoryCards }),
      ...(soundwaveUploadScopes.length > 0 && { soundwaveUploadScopes }) });
  } catch (cause) {
    if (cause instanceof OrderReadError) {
      if (cause.code === guestOrderSyncRequired) return respond({ code: guestOrderSyncRequired, error: guestOrderSyncRequiredMessage }, 409);
      if (cause.status === 401) return respond({ error: "Sign in to view your orders." }, 401);
      if (orderId && ([403, 404].includes(cause.status) || ((transactionId || download) && cause.status === 400))) {
        return respond({ error: missing }, 404);
      }
    }
    if (placementRingId && cause instanceof OrderReadError && cause.status === 409) {
      return respond({ error: placementUnavailable }, 409);
    }
    return respond({ error: production ? productionAuthorizationUnavailable
      : timeline ? "Order activity is temporarily unavailable. Please try again."
      : quoteId ? "Quote details are temporarily unavailable. Please try again."
      : placementRingId ? placementUnavailable
      : wavecodeRingId ? wavecodeUnavailable
      : processingRingId ? processingUnavailable
      : pickup ? "Store handover status is temporarily unavailable. Please try again."
      : paymentId ? paymentUnavailable : download ? documentUnavailable : unavailable }, 502);
  }
}

export function PUT(request: Request) {
  const config = getAccountConfig();
  const session = config && readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  return pickupAppointmentRoute(request, config, session ? {
    credentials: { Authorization: `Bearer ${session.accessToken}` }, expiresAt: session.accessExpiresAt,
  } : undefined);
}

async function readConfirmationInput(request: Request) {
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return finalQuoteConfirmationInput.safeParse(JSON.parse(body + decoder.decode())).data ?? null;
      size += value.byteLength;
      if (size > 1024) return null;
      body += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: unavailable }, 503);
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return respond({ error: "This account request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: confirmationSignIn }, 401);
  const input = !url.search ? await readConfirmationInput(request) : null;
  if (!input) return respond({ error: "Review the current quote and approve the ring configuration." }, 400);

  const { orderId, quoteId, quoteVersion, snapshot, retryConfirmationId } = input;
  const { baseUrl, secret } = config;
  const account = session;
  const path = `/orders/${orderId}`;
  const audit = `${path}/final-confirmations`;
  function openUpstream(timeout: number) {
    return ordersUpstream(baseUrl, account, AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]));
  }
  async function readCurrent(read: ReadOrderRecord) {
    const orderPayload = await read(path);
    if (!readAccountOrderDetail(orderPayload, orderId)) throw new OrderReadError(404);
    const selected = await loadOrderQuote(read, {
      orderId, quoteId, version: quoteVersion, rings: readOrderRings(orderPayload), source: "confirmation",
    });
    if (!selected?.detail) return null;
    const current = await reviewAccountFinalQuote({ orderId, orderPayload, quotePayload: selected.quotePayload, detail: selected.detail, secret }, read);
    return current?.review.snapshot === snapshot ? current : null;
  }
  async function recover(read: ReadOrderRecord, current: NonNullable<Awaited<ReturnType<typeof readCurrent>>>) {
    return current.quote.status === "ACCEPTED"
      ? readFinalQuoteAudit(await read(audit), orderId, current.quote, current.items, current.status)
      : null;
  }

  const fetchRecord = openUpstream(12_000);
  const read: ReadOrderRecord = async (record) => (await fetchRecord(record, "application/json")).json();
  let attempted = false;
  try {
    const current = await readCurrent(read);
    if (!current || (current.personalized && retryConfirmationId)) return respond({ error: confirmationStale }, 409);
    if (current.quote.status === "ACCEPTED") {
      const existing = await recover(read, current);
      if (!existing) return respond({ error: confirmationUncertain }, 502);
      if (!retryConfirmationId) return respond(existing);
      if (existing.confirmationId !== retryConfirmationId) return respond({ error: confirmationStale }, 409);
      if (existing.orderStatus !== finalQuoteAwaitingConfirmation) return respond(existing);
    } else if (retryConfirmationId) {
      return respond({ error: confirmationStale }, 409);
    }
    attempted = true;
    const response = await fetchRecord(audit, "application/json", { quoteId });
    const receipt = readFinalQuoteWrite(await response.json(), orderId, quoteId, current.items, current.personalized);
    if (receipt && (!retryConfirmationId || receipt.confirmationId === retryConfirmationId)) return respond(receipt);
    throw new OrderReadError(502);
  } catch (cause) {
    const status = cause instanceof OrderReadError ? cause.status : 502;
    if (attempted && status !== 401 && !request.signal.aborted) {
      // A fresh read deadline also covers a write that committed before its response timed out.
      const check = openUpstream(6_000);
      const readBack: ReadOrderRecord = async (record) => (await check(record, "application/json")).json();
      try {
        const latest = await readCurrent(readBack);
        const receipt = latest ? await recover(readBack, latest) : null;
        if (receipt && (!retryConfirmationId || receipt.confirmationId === retryConfirmationId)) return respond(receipt);
      } catch {
        return respond({ error: confirmationUncertain }, 502);
      }
    }
    if (status === 401) return respond({ error: confirmationSignIn }, 401);
    if ([403, 404].includes(status)) return respond({ error: missing }, 404);
    if (status === 429) return respond({ error: "Too many attempts. Wait a moment, then check the quote status." }, 429);
    if ([400, 409, 422].includes(status)) return respond({ error: confirmationStale }, 409);
    return respond({ error: attempted ? confirmationUncertain : unavailable }, 502);
  }
}
