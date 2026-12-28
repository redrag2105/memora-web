import { z } from "zod";
import { describeCartDesign, designPreviewSchema } from "./catalog/design-thumbnail.ts";
import { editablePlacementStatus } from "./account-ring-constraints.ts";
import { accountQuoteSummarySchema } from "./account-order-quote.ts";
import { soundwaveUploadScopeSchema } from "./account-soundwave.ts";

export { readOrderQuotes } from "./account-order-quote.ts";

const date = z.iso.datetime({ offset: true });
const reference = z.string().min(1).max(120);
const label = z.string().min(1).max(500);
const currency = z.string().regex(/^[A-Z]{3}$/);
const amount = z.number().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER);
const nonnegativeAmount = amount.nonnegative();
const baseOrderSchema = z.object({ id: z.uuid(), orderNo: reference, status: reference, createdAt: date });
const orderSummarySchema = baseOrderSchema.extend({
  itemsCount: z.number().int().nonnegative(), totalAmount: nonnegativeAmount.nullable(), currency,
});
export const orderProductionWaitSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("WAITING_LOCK"), reasonCode: z.literal("PRODUCTION_SCHEDULING") }),
  z.object({ state: z.literal("RETRYING"), reasonCode: z.enum(["AWAITING_MATERIALS", "SYSTEM_RETRY"]) }),
  z.object({ state: z.literal("NEEDS_STORE_ACTION"), reasonCode: z.literal("STORE_REVIEW") }),
]);
export type OrderProductionWait = z.infer<typeof orderProductionWaitSchema>;
export const fulfillmentModeChangeSchema = z.object({
  originalMode: z.literal("DELIVERY"), changedAt: date,
  reason: z.enum(["DELIVERY_ATTEMPTS_EXHAUSTED", "DELIVERY_DECLINES_EXHAUSTED"]),
});
const orderDetailSchema = baseOrderSchema.extend({
  fulfillmentMode: reference.nullish(), updatedAt: date,
  fulfillmentModeChange: fulfillmentModeChangeSchema.nullish().catch(undefined),
  productionWait: orderProductionWaitSchema.optional().catch(undefined),
});
export const orderCancellationStatusSchema = z.object({
  status: z.enum(["REQUESTED", "PROCESSING", "REFUND_PENDING", "CANCELLED", "REJECTED"]),
  requestedAt: date,
  decidedAt: date.optional(),
});
const upstreamCancellationStatus = orderCancellationStatusSchema.extend({
  requestId: z.uuid(), orderStatus: reference, decidedAt: date.nullish(),
});
const packageType = z.enum(["NONE", "FINGERPRINT", "SOUNDWAVE"]);
const ringSchema = z.object({
  id: z.uuid(), itemNo: z.int().min(1), templateName: label,
  personalizationPackage: packageType.optional().catch(undefined),
});
const ringVersionReferenceSchema = ringSchema.extend({
  currentVersionId: z.uuid(), versionNo: z.int().positive(),
  templateCode: reference.optional().catch(undefined), templateVariantId: z.uuid().optional().catch(undefined),
  materialName: label.optional().catch(undefined), targetSize: z.number().positive().optional().catch(undefined),
  personalizationPackage: packageType.optional().catch(undefined),
  memoryEnabled: z.boolean().optional().catch(undefined),
});
const ringDisplay = ringSchema.extend({
  materialName: label.optional(), targetSize: z.number().positive().optional(),
  currentVersionId: z.uuid().optional(),
  preview: designPreviewSchema.optional().catch(undefined),
});
const ringVersionSchema = z.object({
  id: z.uuid(), versionNo: z.int().positive(), templateName: label, materialName: label,
  targetSize: z.number().positive(), personalizationPackage: packageType,
  createdAt: date,
  status: z.enum(["DRAFT", "READY_FOR_REVIEW", "SUBMITTED", "IN_REVIEW", "CHANGES_REQUESTED", "MANAGER_APPROVED",
    "SUPERSEDED", "WITHDRAWN", "DISCARDED", "REVIEW_NOT_REQUIRED"]).optional().catch(undefined),
  revisionKind: z.enum(["INITIAL", "CUSTOMER_EDIT", "MANAGER_REQUESTED"]).optional(),
  parentVersionId: z.uuid().optional(), submittedAt: date.optional(), customerConfirmedAt: date.optional(),
  gemstones: z.array(z.object({ slotNumber: z.int().nonnegative(), gemstoneOptionId: z.uuid(), optionName: label,
    certifiedGemstoneId: z.uuid().optional(), certificateNumber: label.optional() })).max(50).optional().catch(undefined),
});
const ringReviewSchema = ringVersionSchema.pick({ status: true, customerConfirmedAt: true }).required({ status: true });
const ringSnapshot = ringDisplay.partial({ itemNo: true, templateName: true }).extend({ review: ringReviewSchema.optional() });
const designEditSchema = z.object({
  customerEditQuota: z.int().nonnegative(), customerEditUsed: z.int().nonnegative(),
  canOpenCustomerEdit: z.boolean(), canOpenRequestedRevision: z.boolean(), canDiscardDraft: z.boolean(), canConfirm: z.boolean(),
  openDraftVersionId: z.uuid().optional(), confirmedAt: date.optional(), locked: z.boolean(),
});
const ringDraftFields = z.object({
  revision: z.string().regex(/^[a-f0-9]{16}$/),
  templateCode: reference,
  templateVariantId: z.uuid(),
  memoryEnabled: z.boolean().default(false),
});
const ringCatalogFields = ringDraftFields.pick({ templateCode: true, templateVariantId: true });
export const orderListLimit = 12;
export const orderDesignIdsSchema = z.string().max(orderListLimit * 37).transform((value) => value.split(","))
  .pipe(z.array(z.uuid().transform((value) => value.toLowerCase())).min(1).max(orderListLimit)
    .refine((ids) => new Set(ids).size === ids.length));
export const orderDesignPhase = "DESIGN_IN_PROGRESS";
export const orderDesignSnapshotSchema = z.object({
  id: z.uuid(), status: reference, issuedP2QuoteId: z.uuid().optional(),
  rings: z.array(ringSnapshot),
});
export const orderDesignSnapshotsSchema = z.array(orderDesignSnapshotSchema).max(orderListLimit);
export type OrderDesignSnapshot = z.infer<typeof orderDesignSnapshotSchema>;
const paginationSchema = z.object({
  page: z.int().positive(), totalPages: z.int().nonnegative(),
  limit: z.int().positive().optional().catch(undefined), total: z.int().nonnegative().optional().catch(undefined),
});
export const accountOrdersPageSchema = paginationSchema.extend({ orders: z.array(orderSummarySchema).max(orderListLimit) });
export const orderListStatusSchema = z.enum(["READY_FOR_HANDOVER", "COMPLETED", "CANCELLED"]);
export type OrderListStatus = z.infer<typeof orderListStatusSchema>;
export type OrderStatusSelection = {
  page: number; status?: OrderListStatus; orderId?: string; ringId?: string; paymentId?: string; transactionId?: string; claim?: true;
};

const orderStatusId = z.uuid().transform((id) => id.toLowerCase());
export function readOrderStatusSelection(input: Record<string, unknown>): OrderStatusSelection {
  const orderId = orderStatusId.safeParse(input.order).data;
  const ringId = orderId && orderStatusId.safeParse(input.ring).data;
  const paymentId = orderId && !ringId ? orderStatusId.safeParse(input.payment).data : undefined;
  return {
    page: z.string().regex(/^[1-9]\d{0,8}$/).transform(Number).safeParse(input.page).data ?? 1,
    status: orderListStatusSchema.safeParse(input.status).data,
    orderId, ringId, paymentId,
    transactionId: orderId && !ringId && !paymentId ? orderStatusId.safeParse(input.transaction).data : undefined,
    claim: ringId && input.claim === "1" ? true as const : undefined,
  };
}

export function accountOrderStatusHref(selection: OrderStatusSelection) {
  const query = new URLSearchParams();
  if (selection.orderId) query.set("order", selection.orderId);
  if (selection.ringId) query.set("ring", selection.ringId);
  if (selection.paymentId) query.set("payment", selection.paymentId);
  if (selection.transactionId) query.set("transaction", selection.transactionId);
  if (selection.claim) query.set("claim", "1");
  if (selection.page > 1) query.set("page", String(selection.page));
  if (selection.status) query.set("status", selection.status);
  return query.size ? `/orders?${query}` : "/orders";
}

export function orderListPath(page: number, status?: OrderListStatus) {
  const query = new URLSearchParams({ page: String(page), limit: String(orderListLimit) });
  if (status) query.set("status", status);
  return `/orders?${query}`;
}

const lineItemSchema = z.object({
  componentType: reference, description: label.nullish(), quantity: z.number().positive(), unitAmount: amount, lineAmount: amount,
});
const confirmationSchema = z.object({
  id: reference, quoteNo: reference, status: reference, confirmedAt: date, invalidatedAt: date.nullish(),
});
const paymentSchema = z.object({
  id: z.uuid(), transactionType: reference, paymentStage: reference, amount: nonnegativeAmount, currency, status: reference,
  paymentMethod: reference.nullish(), requestedAt: date, completedAt: date.nullish(), receiptNo: reference.nullish(),
});
const paymentDetailsSchema = paymentSchema.extend({
  failedAt: date.nullish(), receiptIssuedAt: date.nullish(),
});
export const accountPaymentViewSchema = z.object({
  order: orderDetailSchema, payment: paymentDetailsSchema, canWatchStatus: z.literal(true).optional(), canResumePayOs: z.literal(true).optional(),
});
const pendingPaymentSchema = z.object({ expiresAt: date.optional() });
const nextPaymentSchema = z.object({
  stage: z.enum(["DEPOSIT_P1", "MILESTONE_P2", "FINAL_P3", "FULL_PAYMENT"]),
  amountDue: nonnegativeAmount,
  paidAmount: nonnegativeAmount,
  orderTotal: nonnegativeAmount.positive(),
  currency,
  canPay: z.boolean(),
  expiresAt: date.optional(),
  pendingAttempt: pendingPaymentSchema.optional(),
});
const upstreamNextPaymentSchema = nextPaymentSchema.extend({
  // The gateway's proto3 loader can omit default field values.
  amountDue: nonnegativeAmount.default(0),
  paidAmount: nonnegativeAmount.default(0),
  canPay: z.boolean().default(false),
  pendingAttempt: pendingPaymentSchema.extend({ transactionId: z.uuid() }).transform(({ expiresAt }) => ({ expiresAt })).optional(),
});
export const receiptSchema = z.object({
  receiptNo: reference, orderNo: reference, paymentStage: reference, amount: nonnegativeAmount, currency, paymentMethod: reference,
  completedAt: date, issuedAt: date,
});
const invoiceSchema = z.object({
  invoiceNo: reference, orderNo: reference, issuedAt: date, totalAmount: nonnegativeAmount,
  totalPaidAmount: nonnegativeAmount, remainingAmount: nonnegativeAmount, currency, items: z.array(lineItemSchema),
});
const consentProgressSchema = z.object({
  consentType: z.enum(["FINGERPRINT_PROCESSING", "SOUNDWAVE_PROCESSING"]),
  status: z.enum(["ACCEPTED", "REVOKED"]),
  acceptedAt: date,
  revokedAt: date.nullable(),
  ringCount: z.number().int().min(1).max(2),
});
export const consentWithdrawalReviewSchema = z.object({ proof: z.string().regex(/^[a-f0-9]{64}$/),
  ringNumbers: z.array(z.int().min(1).max(2)).min(1).max(2) });
const consentRecordSchema = consentProgressSchema.omit({ ringCount: true }).extend({
  orderId: z.uuid(), consentId: z.uuid().optional().catch(undefined), policyVersion: reference.optional().catch(undefined),
  ringItemIds: z.array(z.uuid()).min(1).max(2),
});
export type OrderConsentRecord = z.infer<typeof consentRecordSchema>;
const sourceStatus = z.enum(["PENDING", "ACCEPTED", "PROCESSING", "READY", "PROCESSING_FAILED"]);
const sourceProgressSchema = z.object({
  sourceType: z.enum(["FINGERPRINT", "SOUNDWAVE"]),
  status: sourceStatus,
  acceptedAt: date.nullable(),
  ringCount: z.number().int().nonnegative().max(2),
});

function section<T extends z.ZodType>(value: T) {
  return z.discriminatedUnion("state", [
    z.object({ state: z.literal("ready"), value }),
    z.object({ state: z.enum(["absent", "unavailable"]) }),
  ]);
}

const certificate = z.object({ provider: reference, certificateNo: reference });
const replacementCertificate = z.object({ previous: certificate, replacement: certificate });
export const ringReplacementCertificatesSchema = section(z.array(replacementCertificate));
export const accountRingHistorySchema = z.object({
  order: orderDetailSchema, ring: ringSchema,
  siblings: z.array(ringSchema).optional(),
  versions: z.array(ringVersionSchema.extend({
    isCurrent: z.boolean(), canCheckSoundwave: z.literal(true).optional(), canRecoverSoundwave: z.literal(true).optional(),
    draft: ringDraftFields.optional(),
    preview: designPreviewSchema.optional().catch(undefined),
  })).min(1),
  replacementCertificates: ringReplacementCertificatesSchema.optional(),
  designEdit: designEditSchema.optional(),
  soundwaveSourceAvailable: z.literal(true).optional(),
  unfinishedSoundwaveRing: ringSchema.pick({ id: true, itemNo: true }).optional(),
  memoryCard: z.object({ id: z.uuid(), status: reference }).optional(),
  memorySelected: z.literal(true).optional(),
});

export const accountOrderViewSchema = z.object({
  order: orderDetailSchema,
  cancellation: orderCancellationStatusSchema.optional(),
  rings: z.array(ringDisplay.extend({
    personalizationPackage: packageType.optional(), memoryEnabled: z.boolean().optional(), review: ringReviewSchema.optional(),
  })),
  storeHandoverStatusAvailable: z.boolean(),
  quotes: section(z.array(accountQuoteSummarySchema)),
  confirmations: section(z.array(confirmationSchema)),
  nextPayment: section(nextPaymentSchema),
  issuedP2QuoteId: z.uuid().optional(),
  payments: section(z.array(paymentSchema)),
  invoice: section(invoiceSchema),
  consents: section(z.array(consentProgressSchema.extend({ withdrawal: consentWithdrawalReviewSchema.optional() }))),
  personalizationSources: section(z.array(sourceProgressSchema)),
  soundwaveUploadScopes: z.array(soundwaveUploadScopeSchema).optional(),
  personalizationConsent: z.object({
    state: z.enum(["pending", "complete", "unavailable"]), acceptedRingIds: z.array(z.uuid()),
  }).optional(),
  recordedSoundwaveRings: z.array(z.uuid()).optional(),
  fingerprintSources: z.array(z.object({ ringId: z.uuid(), status: sourceStatus })).optional(),
  memoryCards: z.array(z.object({ ringId: z.uuid(), cardId: z.uuid(), status: reference, hasLetter: z.boolean().optional() })).optional(),
});

export type AccountOrdersPage = z.infer<typeof accountOrdersPageSchema>;
export const customerIdentityRequired = "CUSTOMER_IDENTITY_REQUIRED";
export type AccountOrderView = z.infer<typeof accountOrderViewSchema>;
export type AccountOrderReceipt = z.infer<typeof receiptSchema>;
export type AccountRingHistory = z.infer<typeof accountRingHistorySchema>;
export type AccountPaymentView = z.infer<typeof accountPaymentViewSchema>;
const pickupSessionStatus = z.enum(["CREATED", "VERIFIED", "EXPIRED"]);
const pickupSessionDetails = z.object({ expiresAt: date, verifiedAt: date.optional(), verificationExpiresAt: date.optional() });
const pickupDates = z.array(z.iso.date()).max(31);
const pickupBookingSnapshot = z.string().regex(/^[a-f0-9]{64}$/);
const pickupSchedule = {
  scheduledDate: z.iso.date().optional(),
  booking: z.object({ dates: pickupDates.min(1), snapshot: pickupBookingSnapshot }).optional(),
  staffRescheduleRequired: z.literal(true).optional(),
};
export const accountPickupProgressSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("COMPLETED"), completedAt: date }),
  z.object({ status: pickupSessionStatus, ...pickupSchedule, sessionDetails: pickupSessionDetails.optional() }),
  z.object({ status: z.literal("NOT_STARTED"), ...pickupSchedule }),
  z.object({ status: z.literal("RECOVERY_IN_PROGRESS") }),
]);
export const pickupAppointmentInput = z.strictObject({
  orderId: z.uuid().transform((value) => value.toLowerCase()),
  date: z.iso.date(),
  snapshot: pickupBookingSnapshot,
});

function envelope<T extends z.ZodType>(data: T) {
  return z.object({ statusCode: z.literal(200), data });
}

const listResponse = envelope(z.array(orderSummarySchema).max(orderListLimit))
  .extend({ meta: paginationSchema });
const accountDetailResponse = envelope(orderDetailSchema.extend({ nextPayment: z.unknown(), cancellationRequest: z.unknown() }));
const orderRingResponse = envelope(z.object({ items: z.array(ringVersionReferenceSchema).min(1) }));
const ringVersionsResponse = envelope(z.object({
  orderId: z.uuid(), ringItemId: z.uuid(),
  designEdit: designEditSchema.optional().catch(undefined),
  versions: z.array(ringVersionSchema.extend({
    revision: z.unknown(), templateCode: z.unknown(), templateVariantId: z.unknown(), memoryEnabled: z.unknown(),
  })).min(1),
}));
const ringCertificatesResponse = envelope(ringVersionReferenceSchema.pick({
  id: true, itemNo: true, currentVersionId: true, versionNo: true,
}).extend({
  orderId: z.uuid(),
  replacementCertificates: z.array(z.object({
    gemstoneSlotId: z.uuid(),
    lockedCertificateProvider: reference,
    lockedCertificateNumber: reference,
    certificateProvider: reference,
    certificateNumber: reference,
  })).default([]),
}));
const pickupProgressResponse = envelope(z.object({
  orderStatus: reference.optional(), handoverStatus: reference.optional(),
  appointment: z.unknown(), availablePickupDates: z.unknown(),
}).and(z.discriminatedUnion("status", [
  z.object({ status: z.literal("COMPLETED"), handoverId: z.uuid(), completedAt: date, sessionId: z.uuid().optional() }),
  z.object({ status: pickupSessionStatus, sessionId: z.uuid(), completedAt: z.never().optional(), handoverId: z.never().optional() }),
  z.object({ status: z.enum(["NOT_STARTED", "RECOVERY_IN_PROGRESS"]),
    sessionId: z.never().optional(), completedAt: z.never().optional(), handoverId: z.never().optional() }),
])));
const pickupAppointment = z.object({ appointmentId: z.uuid(), date: z.iso.date(), status: z.literal("SCHEDULED") });
export const pickupAppointmentResponse = envelope(pickupAppointment);
const pickupSessionResponse = envelope(pickupSessionDetails.extend({
  sessionId: z.uuid(), status: pickupSessionStatus.or(z.literal("COMPLETED")),
  verificationExpiresAt: date.optional().catch(undefined), claimId: z.never().optional(),
}));
const confirmationRows = z.array(confirmationSchema.extend({ orderId: z.uuid() }));
const paymentRows = z.array(paymentSchema.extend({ orderId: z.uuid() }));
const confirmationsResponse = envelope(z.union([
  z.object({ orderId: z.uuid(), confirmations: confirmationRows.default([]) }), confirmationRows,
]));
const paymentsResponse = envelope(z.union([
  z.object({ orderId: z.uuid(), totalPaidAmount: nonnegativeAmount.default(0), currency, payments: paymentRows.default([]) }), paymentRows,
]));
const paymentDetailsResponse = envelope(paymentDetailsSchema.extend({ orderId: z.uuid() }));
const receiptResponse = envelope(receiptSchema.extend({ orderId: z.uuid(), transactionId: z.uuid() }));
const invoiceResponse = envelope(invoiceSchema.extend({ orderId: z.uuid() }));
const consentsResponse = envelope(z.object({ items: z.array(consentRecordSchema) }));
const sourcesResponse = envelope(z.array(z.discriminatedUnion("status", [
  sourceProgressSchema.omit({ ringCount: true }).extend({ ringItemIds: z.array(z.uuid()).max(2) }),
  z.object({ status: z.literal("DELETED") }),
])));

export function readOrderPage(payload: unknown, page: number, status?: OrderListStatus): AccountOrdersPage {
  const { data, meta } = listResponse.parse(payload);
  if (meta.page !== page || (status && data.some((order) => order.status !== status)) ||
      (data.length > 0 && page > meta.totalPages) || new Set(data.map(({ id }) => id.toLowerCase())).size !== data.length) {
    throw new Error("Unexpected order page");
  }
  return { ...meta, orders: data };
}

export function readAccountOrderDetail(payload: unknown, id: string) {
  const { data: { nextPayment, cancellationRequest, fulfillmentModeChange, ...recordedOrder } } = accountDetailResponse.parse(payload);
  const switchedToPickup = recordedOrder.fulfillmentMode === "PICKUP" && fulfillmentModeChange &&
    Date.parse(fulfillmentModeChange.changedAt) >= Date.parse(recordedOrder.createdAt);
  const order = { ...recordedOrder, ...(switchedToPickup && { fulfillmentModeChange }) };
  if (order.id !== id) return null;
  const record = upstreamCancellationStatus.safeParse(cancellationRequest).data;
  const cancellation = record && record.orderStatus === order.status &&
    Date.parse(record.requestedAt) >= Date.parse(order.createdAt) &&
    (!record.decidedAt || Date.parse(record.decidedAt) >= Date.parse(record.requestedAt))
    ? { status: record.status, requestedAt: record.requestedAt, ...(record.decidedAt && { decidedAt: record.decidedAt }) }
    : undefined;
  const detail = { order, ...(cancellation && { cancellation }) };
  if (nextPayment == null) return { ...detail, nextPayment: { state: "absent" as const } };
  const payment = upstreamNextPaymentSchema.safeParse(nextPayment);
  return {
    ...detail,
    nextPayment: payment.success
      ? { state: "ready" as const, value: payment.data }
      : { state: "unavailable" as const },
  };
}

export function readOrderRings(payload: unknown) {
  const rings = orderRingResponse.safeParse(payload).data?.data.items;
  if (!rings || new Set(rings.map(({ id }) => id)).size !== rings.length ||
      new Set(rings.map(({ itemNo }) => itemNo)).size !== rings.length) return [];
  return rings.toSorted((a, b) => a.itemNo - b.itemNo);
}

export function orderRingDisplay(ring: z.output<typeof ringVersionReferenceSchema>) {
  const { id, itemNo, templateName, personalizationPackage, materialName, targetSize, currentVersionId, templateCode, templateVariantId } = ring;
  return { id, itemNo, templateName, personalizationPackage, materialName, targetSize, currentVersionId,
    preview: templateCode && templateVariantId ? describeCartDesign(templateCode, templateVariantId, []) : undefined };
}

export function readOrderPickupProgress(payload: unknown, currentOrderStatus: string) {
  const { data: { orderStatus, handoverStatus, appointment, availablePickupDates, ...progress } } = pickupProgressResponse.parse(payload);
  const { status, sessionId } = progress;
  const newContract = Boolean(orderStatus && handoverStatus === status);
  if (status === "RECOVERY_IN_PROGRESS" && !newContract) throw new Error("Unexpected store handover recovery status");
  if (status === "COMPLETED" && sessionId && !newContract) throw new Error("Unexpected store handover receipt scope");

  const scheduled = newContract && orderStatus === currentOrderStatus && status !== "COMPLETED" && status !== "RECOVERY_IN_PROGRESS"
    ? pickupAppointment.safeParse(appointment).data : undefined;
  const bookingDates = newContract && orderStatus === "READY_FOR_HANDOVER" && orderStatus === currentOrderStatus &&
    status !== "COMPLETED" && status !== "RECOVERY_IN_PROGRESS" &&
    (scheduled || (appointment === undefined && status === "NOT_STARTED"))
    ? pickupDates.safeParse(availablePickupDates).data : undefined;
  return {
    ...progress,
    sessionId: status === "COMPLETED" ? undefined : sessionId,
    appointmentId: scheduled?.appointmentId,
    scheduledDate: scheduled?.date,
    bookingDates,
  };
}

export function readOrderPickupSession(payload: unknown, sessionId: string) {
  const { data } = pickupSessionResponse.parse(payload);
  if (data.sessionId !== sessionId) throw new Error("Unexpected store handover session");
  return data;
}

export function readRingVersions(
  payload: unknown,
  orderId: string,
  ring: z.infer<typeof ringVersionReferenceSchema>,
): AccountRingHistory["versions"] {
  return readRingHistory(payload, orderId, ring).versions;
}

function verifiedRingHistory(payload: unknown, orderId: string, ring: z.infer<typeof ringVersionReferenceSchema>) {
  const { data } = ringVersionsResponse.parse(payload);
  const current = data.versions.find(({ id, versionNo }) => id === ring.currentVersionId && versionNo === ring.versionNo);
  if (data.orderId !== orderId || data.ringItemId !== ring.id ||
      new Set(data.versions.map(({ id }) => id)).size !== data.versions.length ||
      new Set(data.versions.map(({ versionNo }) => versionNo)).size !== data.versions.length ||
      !current || ["SUPERSEDED", "WITHDRAWN", "DISCARDED"].includes(current.status ?? "") ||
      data.versions.some(({ versionNo, status }) => versionNo > ring.versionNo && status !== "DISCARDED")) {
    throw new Error("Unexpected ring version history");
  }
  return { data, current };
}

export function readCurrentRingReview(payload: unknown, orderId: string, ring: z.infer<typeof ringVersionReferenceSchema>) {
  const { current } = verifiedRingHistory(payload, orderId, ring);
  if (current.personalizationPackage === ring.personalizationPackage) return ringReviewSchema.safeParse(current).data;
}

export function readPersonalizationStudioRingVersion(payload: unknown, orderId: string, ring: z.infer<typeof ringVersionReferenceSchema>) {
  const { current } = verifiedRingHistory(payload, orderId, ring);
  const catalog = ringCatalogFields.safeParse(current).data;
  if (!catalog || current.personalizationPackage !== ring.personalizationPackage || current.personalizationPackage === "NONE") return;
  return { ...catalog, materialName: current.materialName, gemstones: current.gemstones ?? [] };
}

export function readRingHistory(payload: unknown, orderId: string, ring: z.infer<typeof ringVersionReferenceSchema>) {
  const { data, current } = verifiedRingHistory(payload, orderId, ring);
  const versions = data.versions.toSorted((a, b) => b.versionNo - a.versionNo).map(({ status, revision, templateCode, templateVariantId, memoryEnabled, ...version }) => {
    const isCurrent = version.id === ring.currentVersionId;
    const currentSoundwave = isCurrent && version.personalizationPackage === "SOUNDWAVE";
    const draft = isCurrent && status === "DRAFT"
      ? ringDraftFields.safeParse({ revision, templateCode, templateVariantId, memoryEnabled }).data : undefined;
    const catalog = ringCatalogFields.safeParse({ templateCode, templateVariantId }).data ??
      (isCurrent && templateCode == null && templateVariantId == null ? ringCatalogFields.safeParse(ring).data : undefined);
    const preview = catalog && version.gemstones
      ? describeCartDesign(catalog.templateCode, catalog.templateVariantId, version.gemstones) : undefined;
    return {
      ...version, status, isCurrent, ...(currentSoundwave && editablePlacementStatus.safeParse(status).success && { canCheckSoundwave: true as const }),
      ...(currentSoundwave && status === "DRAFT" && { canRecoverSoundwave: true as const }),
      ...(draft && { draft }), ...(preview && { preview }),
    };
  });
  const edit = data.designEdit;
  const designEdit = edit && current.personalizationPackage !== "NONE" &&
    (!edit.openDraftVersionId || (edit.openDraftVersionId === current.id && ["DRAFT", "READY_FOR_REVIEW"].includes(current.status ?? ""))) &&
    (!edit.canDiscardDraft || Boolean(edit.openDraftVersionId && current.parentVersionId)) &&
    (!edit.canConfirm || current.status === "MANAGER_APPROVED") &&
    (!edit.canOpenRequestedRevision || current.status === "CHANGES_REQUESTED") &&
    (!edit.canOpenCustomerEdit || ["SUBMITTED", "MANAGER_APPROVED"].includes(current.status ?? "")) ? edit : undefined;
  return { versions, designEdit };
}

export function readRingReplacementCertificates(
  payload: unknown,
  orderId: string,
  ring: z.infer<typeof ringVersionReferenceSchema>,
) {
  const { data } = ringCertificatesResponse.parse(payload);
  const rows = data.replacementCertificates;
  if (data.orderId !== orderId || data.id !== ring.id || data.itemNo !== ring.itemNo ||
      data.currentVersionId !== ring.currentVersionId || data.versionNo !== ring.versionNo ||
      new Set(rows.map(({ gemstoneSlotId }) => gemstoneSlotId.toLowerCase())).size !== rows.length) {
    throw new Error("Unexpected ring replacement certificates");
  }
  return rows.map((row) => ({
    previous: { provider: row.lockedCertificateProvider, certificateNo: row.lockedCertificateNumber },
    replacement: { provider: row.certificateProvider, certificateNo: row.certificateNumber },
  }));
}

export function readOrderConfirmations(payload: unknown, id: string) {
  const { data } = confirmationsResponse.parse(payload);
  if (!Array.isArray(data) && data.orderId !== id) throw new Error("Unexpected order confirmations");
  return (Array.isArray(data) ? data : data.confirmations).map(({ orderId, ...confirmation }) => {
    if (orderId !== id) throw new Error("Unexpected order confirmation");
    return confirmation;
  });
}

export function readOrderPayments(payload: unknown, id: string) {
  const { data } = paymentsResponse.parse(payload);
  if (!Array.isArray(data) && data.orderId !== id) throw new Error("Unexpected order payments");
  return (Array.isArray(data) ? data : data.payments).map(({ orderId, ...payment }) => {
    if (orderId !== id) throw new Error("Unexpected order payment");
    return payment;
  });
}

export function readOrderPayment(payload: unknown, id: string, transaction: string) {
  const { data: { orderId, ...payment } } = paymentDetailsResponse.parse(payload);
  return orderId === id && payment.id === transaction ? payment : null;
}

export function readOrderReceipt(payload: unknown, id: string, transaction: string, number: string) {
  const { data: { orderId, transactionId, ...receipt } } = receiptResponse.parse(payload);
  return orderId === id && transactionId === transaction && receipt.orderNo === number ? receipt : null;
}

export function readOrderInvoice(payload: unknown, id: string, number: string) {
  const { data: { orderId, ...invoice } } = invoiceResponse.parse(payload);
  if (orderId !== id || invoice.orderNo !== number) throw new Error("Unexpected order invoice");
  return invoice;
}

export function readOrderConsentRecords(payload: unknown, id: string) {
  const { data: { items } } = consentsResponse.parse(payload);
  const ids = items.flatMap(({ consentId }) => consentId ? [consentId] : []);
  if (new Set(ids).size !== ids.length || items.some(({ orderId, ringItemIds }) => orderId !== id ||
      new Set(ringItemIds).size !== ringItemIds.length)) throw new Error("Unexpected order consent");
  return items;
}

export function readOrderConsents(payload: unknown, id: string, review?: (consent: OrderConsentRecord) => z.infer<typeof consentWithdrawalReviewSchema> | undefined) {
  return readOrderConsentRecords(payload, id).map((consent) => {
    const { consentType, status, acceptedAt, revokedAt, ringItemIds } = consent;
    const withdrawal = review?.(consent);
    return { consentType, status, acceptedAt, revokedAt, ringCount: ringItemIds.length, ...(withdrawal && { withdrawal }) };
  });
}

export function readOrderPersonalizationSources(payload: unknown) {
  return readOrderSourceRecords(payload).map(({ ringItemIds, ...progress }) => {
    return { ...progress, ringCount: new Set(ringItemIds).size };
  });
}

export function readOrderSourceRecords(payload: unknown) {
  return sourcesResponse.parse(payload).data.filter((source) => source.status !== "DELETED");
}

export function readRingMemoryCard(payload: unknown, orderId: string, ringId: string) {
  const ring = envelope(z.object({
    id: z.uuid(), orderId: z.uuid(), memoryEnabled: z.literal(true),
    personalizationPackage: packageType.exclude(["NONE"]),
    memoryCard: z.object({ id: z.uuid(), status: reference,
      template: z.object({ id: z.uuid() }).nullable().optional().catch(undefined) }),
  })).safeParse(payload).data?.data;
  return ring?.id === ringId && ring.orderId === orderId ? ring.memoryCard : undefined;
}
