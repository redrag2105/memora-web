import { checkoutPreviewPricing } from "./checkout-preview-pricing.ts";
import { canReviewCustomQuote, canUseCustomCheckout, customAssessmentSchema, customRequestReceiptSchema, customQuoteSchema, customAcceptanceSchema, sameCustomRequest,
  customCheckoutEntitlementSchema, customOrderSchema, customPaymentAttemptSchema, customDepositReceiptSchema, type CustomRequestInput, type CustomRequestReceipt } from "./custom-dossier.ts";
import { geometryFixtures } from "../design-geometry/fixture-models.ts";

export function dossierFixtureRequest(origin: CustomRequestInput["origin"]["kind"], idempotencyKey: string, submittedAt: number,
  version = 1, previousRequestId?: string, material = "18K yellow gold"): CustomRequestReceipt {
  const preset = origin === "FROM_PRESET";
  const templateId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
  const artifact = geometryFixtures[preset ? "band" : "sculptural"];
  const revision = { designId: preset ? "qa-preset-derived" : "qa-original", revisionId: `${artifact.revisionId}:${version}`, assetId: artifact.assetId };
  const head = { ownerScope: "qa-dossier-owner", revision, configurationRevision: `configuration-${version}` };
  const design: CustomRequestInput = {
    head, title: preset ? "The Reimagined Bar" : "The Morning Band", idempotencyKey,
    origin: preset ? { kind: origin, templateId, variantId: "fa3be0fb-e9e9-4eb9-b79a-486ff19b96df", catalogVersion: "qa-catalog-v1",
      sourceArtifact: { designId: templateId, revisionId: "qa-published-v1", assetId: "qa-bar-reference-v1" },
      referenceArtwork: ["qa-catalog-artwork-v1"], presetConfigurationRef: "qa-preset-selection-v1", explicitConversion: true }
      : { kind: origin },
    configuration: { material, finish: "Polished", size: "13", gemstoneChoice: "none",
      services: preset ? ["FINGERPRINT"] : ["SOUNDWAVE"],
      placements: [], marks: [], unresolved: preset ? ["fit", "protected-source"] : ["fit"] },
  };
  return customRequestReceiptSchema.parse({
    binding: { ...head, requestId: previousRequestId ?? `qa-dossier-${idempotencyKey}`, requestRevision: `request-${version}` },
    design, submittedAt,
  });
}

export function dossierFixtureAssessment(request: CustomRequestReceipt, feasible: boolean) {
  return customAssessmentSchema.parse({
    binding: request.binding, assessmentId: `qa-assessment-${request.binding.requestRevision}`, version: "assessment-v1",
    assignmentId: "qa-assignment", actorRef: "qa-jeweler", provenanceRef: "qa-inspection", decidedAt: request.submittedAt + 1,
    ...(feasible ? { state: "feasible",
      blank: request.design.origin.kind === "FROM_PRESET" ? { kind: "EXISTING_STOCK", stockRef: "qa-stock", compatibilityEvidence: "qa-fit" }
        : { kind: "NEW_BLANK", specificationRef: "qa-blank-specification" },
      physicalEvidence: "qa-fit", gemstoneEvidence: "qa-placement-review", personalizationEvidence: "qa-signature-review",
      materialRequirements: "qa-material-requirements" }
      : { state: "changes-required", issues: [{ feature: "material", message: "The sample quote requires a different alloy.", suggestion: "Review your metal choice." }] }),
  });
}

export function dossierFixtureQuote(assessment: ReturnType<typeof dossierFixtureAssessment>, version: number, issuedAt: number,
  request?: CustomRequestReceipt) {
  if (assessment.state !== "feasible" || request && !sameCustomRequest(request.binding, assessment.binding)) return;
  return customQuoteSchema.parse({
    binding: { ...assessment.binding, assessmentId: assessment.assessmentId, assessmentVersion: assessment.version,
      quoteId: `qa-quotation-${assessment.binding.requestRevision}`, quoteVersion: `v${version}` },
    state: "issued", actorRef: "qa-manager", currency: "VND", blank: assessment.blank, issuedAt, expiresAt: issuedAt + 86_400_000,
    lines: [{ kind: "material", description: request?.design.configuration.material ?? "18K yellow gold", amount: 5_200_001 },
      { kind: "craftsmanship", description: "Atelier craftsmanship", amount: 2_400_000 }],
    discount: 200_000, discountRef: "qa-quote-adjustment", netMerchandise: 7_400_001, leadTime: "4–6 weeks",
    policy: { id: "qa-half-deposit", version: "v1", rounding: "half-up-vnd", depositBasis: "net-merchandise" },
  });
}

export function dossierFixtureAccept(request: CustomRequestReceipt, assessment: ReturnType<typeof dossierFixtureAssessment>,
  quote: NonNullable<ReturnType<typeof dossierFixtureQuote>>, idempotencyKey: string, now: number) {
  if (!canReviewCustomQuote(request, assessment, quote, now)) return;
  return {
    acceptance: customAcceptanceSchema.parse({ binding: quote.binding, acceptanceId: "qa-acceptance", idempotencyKey, acceptedAt: now }),
    entitlement: customCheckoutEntitlementSchema.parse({ binding: quote.binding, acceptanceId: "qa-acceptance",
      entitlementId: "qa-direct-checkout", validUntil: quote.expiresAt, policyVersion: quote.policy.version }),
  };
}

export function dossierFixtureOrder(quote: NonNullable<ReturnType<typeof dossierFixtureQuote>>,
  receipt: NonNullable<ReturnType<typeof dossierFixtureAccept>>, receiving: "pickup" | "delivery",
  services: CustomRequestInput["configuration"]["services"], key: string, now: number) {
  if (!canUseCustomCheckout(quote, receipt.acceptance, receipt.entitlement, now)) return;
  const deliveryFee = receiving === "delivery" ? 35_000 : 0;
  const preview = checkoutPreviewPricing([{ amount: quote.netMerchandise, campaignEligible: false }], null, { state: "ready", amount: deliveryFee });
  if (!preview) return;
  return customOrderSchema.parse({
    binding: quote.binding, entitlementId: receipt.entitlement.entitlementId, orderId: "qa-order", ringId: "qa-physical-ring",
    receiving, contactVerificationRef: "qa-contact-only", blank: quote.blank,
    sourceRefs: services.includes("SOUNDWAVE") ? ["qa-studio-recording"] : [],
    outstandingServices: services.filter(service => service !== "SOUNDWAVE"),
    currency: quote.currency, netMerchandise: quote.netMerchandise, deliveryFee, orderTotal: preview.estimatedOrderTotal,
    deposit: preview.firstDeposit, remainingBalance: preview.remainingBalance, policyVersion: quote.policy.version, idempotencyKey: key,
  });
}

export function dossierFixturePayment(order: NonNullable<ReturnType<typeof dossierFixtureOrder>>,
  state: "pending" | "failed" | "cancelled" | "expired" | "unknown" | "confirmed", key: string, now: number) {
  const attempt = customPaymentAttemptSchema.parse({ binding: order.binding, orderId: order.orderId, attemptId: `qa-${key}`,
    currency: order.currency, amount: order.deposit, expiresAt: now + 900_000, state, idempotencyKey: key });
  const receipt = state === "confirmed" ? customDepositReceiptSchema.parse({ binding: order.binding, orderId: order.orderId,
    attemptId: attempt.attemptId, currency: order.currency, amount: order.deposit, transactionId: `qa-txn-${key}`,
    receiptRef: `qa-receipt-${key}`, verifiedAt: now }) : undefined;
  return { attempt, receipt };
}
