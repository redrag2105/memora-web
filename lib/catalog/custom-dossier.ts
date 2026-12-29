import { z } from "zod";
import { customPlacementSchema, geometryRevisionSchema, matchesStonePlacements, sameGeometry } from "../design-geometry/custom-placement.ts";
import { surfaceChoicesSchema, surfaceEngravingSchema, matchesSurfacePlacements } from "../design-geometry/surface-placements.ts";
import { signatureBindingSchema as ref, engravingServiceSchema } from "./mf01-configuration.ts";
import { originalMaterialAppearance, selectedOriginalEngravings, type ShapeConfiguration } from "./original-shape-session.ts";
import { memoraSizeOptions } from "./memora-size-measurements.ts";

const timestamp = z.int().positive();
const vnd = z.int().min(0).max(1_000_000_000_000);
const idempotency = z.uuid();
const original = z.strictObject({ kind: z.literal("CREATE_FROM_SCRATCH") });
const fromPreset = z.strictObject({ kind: z.literal("FROM_PRESET"), templateId: z.uuid(), variantId: z.uuid(),
  catalogVersion: ref, sourceArtifact: geometryRevisionSchema, referenceArtwork: z.array(ref).min(1).max(12),
  presetConfigurationRef: ref, explicitConversion: z.literal(true) });
export const customOriginSchema = z.discriminatedUnion("kind", [original, fromPreset]);

const configuration = z.strictObject({
  material: z.string().trim().min(1).max(90), finish: z.string().trim().min(1).max(90).optional(),
  size: z.enum(memoraSizeOptions),
  services: z.array(engravingServiceSchema).max(3).refine((items) => new Set(items).size === items.length),
  sourcePlan: z.literal("after-deposit").optional(),
  gemstonePreference: surfaceChoicesSchema.shape.gemstonePreference,
  gemstoneChoice: surfaceChoicesSchema.shape.gemstoneChoice,
  placements: z.array(customPlacementSchema).max(24),
  marks: z.array(surfaceEngravingSchema).max(24).refine((marks) => marks.every(({ previewText, artwork }) =>
    previewText === undefined && artwork.kind === "sample")),
  unresolved: z.array(z.enum(["material", "gemstone", "fit", "engraving", "protected-source", "preview"])).max(6),
}).refine(({ sourcePlan, services, marks }) =>
  (!sourcePlan || services.includes("SOUNDWAVE")) && marks.every(({ service }) => services.includes(service)));
export const customDesignHeadSchema = z.strictObject({ ownerScope: ref, revision: geometryRevisionSchema, configurationRevision: ref });
export const customRequestInputSchema = z.strictObject({
  head: customDesignHeadSchema, origin: customOriginSchema, title: z.string().trim().min(1).max(90),
  configuration, idempotencyKey: idempotency,
}).refine(({ head, origin, configuration: design }) =>
  matchesStonePlacements(head.revision, design.placements) &&
  matchesSurfacePlacements(head.revision, design.placements, design.marks) &&
  (origin.kind !== "FROM_PRESET" || origin.sourceArtifact.designId === origin.templateId));
export type CustomRequestInput = z.infer<typeof customRequestInputSchema>;

const requestBinding = customDesignHeadSchema.extend({ requestId: ref, requestRevision: ref });
export const customRequestReceiptSchema = z.strictObject({
  binding: requestBinding, design: customRequestInputSchema, submittedAt: timestamp,
}).refine(({ binding, design }) => sameCustomHead(binding, design.head));
export type CustomRequestReceipt = z.infer<typeof customRequestReceiptSchema>;
export const customRequestSubmissionSchema = z.strictObject({
  receipt: customRequestReceiptSchema,
  trackingOrderId: z.uuid().optional(),
});

const issue = z.strictObject({
  feature: z.enum(["shape", "material", "gemstone", "size", "package"]), message: z.string().trim().min(1).max(500),
  suggestion: z.string().trim().min(1).max(300).optional(), placementId: z.uuid().optional(),
});
const blankSource = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("EXISTING_STOCK"), stockRef: ref, compatibilityEvidence: ref }),
  z.strictObject({ kind: z.literal("NEW_BLANK"), specificationRef: ref }),
]);
const assessmentBase = z.strictObject({ binding: requestBinding, assessmentId: ref, version: ref, assignmentId: ref,
  actorRef: ref, provenanceRef: ref, decidedAt: timestamp });
export const customAssessmentSchema = z.discriminatedUnion("state", [
  assessmentBase.extend({ state: z.enum(["needs-information", "changes-required", "not-feasible"]), issues: z.array(issue).min(1).max(30) }),
  assessmentBase.extend({ state: z.literal("feasible"), blank: blankSource, physicalEvidence: ref, gemstoneEvidence: ref,
    personalizationEvidence: ref, materialRequirements: ref }),
  assessmentBase.extend({ state: z.literal("superseded") }),
]);
const commercialBinding = requestBinding.extend({ assessmentId: ref, assessmentVersion: ref, quoteId: ref, quoteVersion: ref });
const line = z.strictObject({ kind: z.enum(["material", "gemstones", "personalization", "craftsmanship", "adjustment"]),
  description: z.string().trim().min(1).max(100), amount: vnd });
export const customQuoteSchema = z.strictObject({
  binding: commercialBinding, actorRef: ref, currency: z.literal("VND"),
  lines: z.array(line).min(1).max(24), discount: vnd, discountRef: ref.optional(), netMerchandise: vnd,
  policy: z.strictObject({ id: ref, version: ref, rounding: ref, depositBasis: z.literal("net-merchandise") }),
  issuedAt: timestamp, expiresAt: timestamp, leadTime: z.string().trim().min(1).max(100), blank: blankSource,
  state: z.enum(["issued", "superseded", "declined", "revision-requested", "ineligible"]),
}).refine(({ lines, discount, discountRef, netMerchandise, issuedAt, expiresAt }) => issuedAt < expiresAt &&
  (discount === 0 || Boolean(discountRef)) && netMerchandise > 0 && lines.reduce((total, item) => total + item.amount, 0) - discount === netMerchandise);
export type CustomQuote = z.infer<typeof customQuoteSchema>;

export const customQuoteDecisionSchema = z.strictObject({
  binding: commercialBinding, action: z.enum(["accept", "decline", "request-changes", "renew"]), idempotencyKey: idempotency,
});
export const customAcceptanceSchema = z.strictObject({ binding: commercialBinding, acceptanceId: ref, acceptedAt: timestamp, idempotencyKey: idempotency });
export const customCheckoutEntitlementSchema = z.strictObject({
  binding: commercialBinding, acceptanceId: ref, entitlementId: ref, validUntil: timestamp, policyVersion: ref,
});
export type CustomCheckoutEntitlement = z.infer<typeof customCheckoutEntitlementSchema>;

export const customCheckoutPlacementSchema = z.strictObject({
  binding: commercialBinding, entitlementId: ref, idempotencyKey: idempotency,
  contact: z.strictObject({ recipientName: z.string().trim().min(1).max(120), phoneVerificationRef: ref,
    email: z.email().max(254).optional() }),
  receiving: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("pickup") }),
    z.strictObject({ kind: z.literal("delivery"), addressRef: ref, feeQuoteRef: ref }),
  ]),
});
export const customPaymentCommandSchema = z.strictObject({
  binding: commercialBinding, orderId: ref, idempotencyKey: idempotency,
});

export const customOrderSchema = z.strictObject({
  binding: commercialBinding, entitlementId: ref, orderId: ref, ringId: ref, receiving: z.enum(["pickup", "delivery"]),
  contactVerificationRef: ref, blank: blankSource, sourceRefs: z.array(ref).max(12), outstandingServices: z.array(engravingServiceSchema).max(3),
  currency: z.literal("VND"), netMerchandise: vnd, deliveryFee: vnd, orderTotal: vnd, deposit: vnd, remainingBalance: vnd,
  policyVersion: ref, idempotencyKey: idempotency,
}).refine((order) => order.netMerchandise + order.deliveryFee === order.orderTotal &&
  order.deposit > 0 && order.deposit <= order.netMerchandise && order.orderTotal - order.deposit === order.remainingBalance &&
  (order.receiving === "delivery" || order.deliveryFee === 0));
export const customPaymentAttemptSchema = z.strictObject({
  binding: commercialBinding, orderId: ref, attemptId: ref, currency: z.literal("VND"), amount: vnd.positive(),
  expiresAt: timestamp, state: z.enum(["initiated", "pending", "failed", "cancelled", "expired", "confirmed", "unknown"]),
  idempotencyKey: idempotency,
});
export const customDepositReceiptSchema = z.strictObject({
  binding: commercialBinding, orderId: ref, attemptId: ref, currency: z.literal("VND"), amount: vnd.positive(),
  transactionId: ref, receiptRef: ref, verifiedAt: timestamp,
});

type Head = z.infer<typeof customDesignHeadSchema>;
type RequestBinding = z.infer<typeof requestBinding>;
type CommercialBinding = z.infer<typeof commercialBinding>;

export function sameCustomHead(a: Head, b: Head) {
  return a.ownerScope === b.ownerScope && a.configurationRevision === b.configurationRevision && sameGeometry(a.revision, b.revision);
}

export function sameCustomRequest(a: RequestBinding, b: RequestBinding) {
  return sameCustomHead(a, b) && a.requestId === b.requestId && a.requestRevision === b.requestRevision;
}

export function sameCustomQuote(a: CommercialBinding, b: CommercialBinding) {
  return sameCustomRequest(a, b) && a.assessmentId === b.assessmentId && a.assessmentVersion === b.assessmentVersion &&
    a.quoteId === b.quoteId && a.quoteVersion === b.quoteVersion;
}

export function canReviewCustomQuote(request: CustomRequestReceipt, assessment: z.infer<typeof customAssessmentSchema>,
  quote: CustomQuote, now: number) {
  return assessment.state === "feasible" && sameCustomRequest(request.binding, assessment.binding) &&
    sameCustomRequest(assessment.binding, quote.binding) && assessment.assessmentId === quote.binding.assessmentId &&
    assessment.version === quote.binding.assessmentVersion && JSON.stringify(assessment.blank) === JSON.stringify(quote.blank) &&
    quote.state === "issued" && assessment.decidedAt >= request.submittedAt &&
    quote.issuedAt >= assessment.decidedAt && quote.issuedAt <= now && now < quote.expiresAt;
}

export function canUseCustomCheckout(quote: CustomQuote, acceptance: z.infer<typeof customAcceptanceSchema>,
  entitlement: CustomCheckoutEntitlement, now: number) {
  return quote.state === "issued" && sameCustomQuote(quote.binding, acceptance.binding) && sameCustomQuote(acceptance.binding, entitlement.binding) &&
    entitlement.acceptanceId === acceptance.acceptanceId && entitlement.policyVersion === quote.policy.version &&
    acceptance.acceptedAt >= quote.issuedAt && acceptance.acceptedAt <= now && acceptance.acceptedAt < quote.expiresAt &&
    now < Math.min(entitlement.validUntil, quote.expiresAt);
}

export function verifiedCustomDeposit(order: z.infer<typeof customOrderSchema>, attempt: z.infer<typeof customPaymentAttemptSchema>, input: unknown) {
  const receipt = customDepositReceiptSchema.safeParse(input).data;
  if (receipt && sameCustomQuote(order.binding, attempt.binding) && sameCustomQuote(order.binding, receipt.binding) &&
      attempt.orderId === order.orderId && receipt.orderId === order.orderId && receipt.attemptId === attempt.attemptId &&
      receipt.currency === order.currency && receipt.currency === attempt.currency && receipt.amount === attempt.amount &&
      receipt.amount === order.deposit && attempt.state === "confirmed") return receipt;
}

export function customDossierReadiness(configuration: ShapeConfiguration, previewReady: boolean) {
  const missing: Array<"material" | "size" | "shape"> = [];
  if (!previewReady) missing.push("shape");
  if (!originalMaterialAppearance(configuration)) missing.push("material");
  if (!memoraSizeOptions.some((size) => size === configuration.size)) missing.push("size");
  const services = selectedOriginalEngravings(configuration);
  return {
    missing, locallyComplete: missing.length === 0,
    stones: configuration.gemstoneChoice === "none" ? "skipped" : configuration.gemstonePreference ? "preference"
      : configuration.placements.length ? "preview" : "optional",
    personalization: services?.length ? services.includes("SOUNDWAVE") && configuration.soundwaveSourcePlan ? "deferred" : "preview"
      : services ? "skipped" : "optional",
  };
}
