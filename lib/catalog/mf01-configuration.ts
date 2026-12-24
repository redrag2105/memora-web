import { z } from "zod";
import type { ConfigurationIssue } from "./configuration-validation.ts";
import type { GemstoneChoice } from "./gemstone-selection.ts";
import { distinctGemstoneChoices, gemstoneChoiceSchema, gemstoneLimit } from "./gemstone-selection.ts";
import { publicRingPackageSchema, type PublicRingPackage } from "./public-catalog.ts";
import type { StudioConfigurationSnapshot } from "./studio-draft.ts";

export type DesignOrigin = { kind: "PRESET"; templateId: string; sourceRevision: string;
  snapshot: Readonly<Omit<StudioConfigurationSnapshot, "stones" | "styles"> & {
    stones: readonly Readonly<GemstoneChoice>[]; styles: Readonly<StudioConfigurationSnapshot["styles"]>;
  }> } | { kind: "ORIGINAL" };
export type DesignClassification = "PRESET" | "CUSTOM";
export type DesignIntent = { mode: "CONFIGURE" | "CUSTOMIZE"; intention: "EXPLORE" | "BUY" | "REQUEST";
  conversion?: { decision: "proposed" | "confirmed" | "declined"; designRevision: string } };
export type RingIdentity = { ownerScope: string; localRingId: string;
  draft?: { id: string; revision: string }; cartLineId?: string; orderItemId?: string; physicalRingId?: string };
export type EngravingService = z.infer<typeof serviceType>;
export type SourceState = NonNullable<EngravingIntent["source"]>["state"];
export type EngravingIntent = z.infer<typeof serviceSchema>;
export type EngravingSelection =
  | { state: "incomplete" | "invalid" }
  | { state: "selected"; services: readonly EngravingIntent[] };
export type PolicyRef = { kind: "legacy" } | { kind: "target"; version: string };
export type RingConfiguration = {
  identity: RingIdentity; origin: DesignOrigin; classification: DesignClassification; intent: DesignIntent; policy: PolicyRef;
  designRevision: string; templateId?: string; variantId?: string; skuId?: string; materialId?: string;
  size?: { value: number; unit: string }; profile?: { id: string; version: string };
  stones: readonly GemstoneChoice[]; engraving: EngravingSelection; memorySelected: boolean;
};

export function designClassification(origin: DesignOrigin, intent: DesignIntent,
  boundary: "approved" | "outside" | "unknown" | "unavailable", revision: string): DesignClassification {
  return origin.kind === "ORIGINAL" || (boundary === "outside" && intent.conversion?.decision === "confirmed" &&
    intent.conversion.designRevision === revision) ? "CUSTOM" : "PRESET";
}

export function readLegacyEngraving(value: unknown): EngravingSelection {
  if (value === undefined) return { state: "incomplete" };
  const pack = publicRingPackageSchema.safeParse(value).data;
  if (!pack) return { state: "invalid" };
  return { state: "selected", services: pack === "NONE" ? [] : [{ service: pack }] };
}

type LegacySnapshot = Omit<StudioConfigurationSnapshot, "package">;

export function readLegacyConfiguration<T extends LegacySnapshot>(snapshot: T & { package?: unknown }) {
  const { package: pack, ...fields } = snapshot;
  return { fields, engraving: readLegacyEngraving(pack) };
}

type LegacyWrite<T> = { state: "ready"; snapshot: T & { package: PublicRingPackage } } |
  { state: "incomplete" | "invalid" | "unsupported" };

export function toLegacyConfiguration<T extends LegacySnapshot>(fields: T, engraving: EngravingSelection,
  policy: PolicyRef, profile?: RingConfiguration["profile"]): LegacyWrite<T> {
  if (engraving.state !== "selected") return { state: engraving.state };
  const [service] = engraving.services;
  if (policy.kind !== "legacy" || profile || engraving.services.length > 1 ||
      (service && (service.service === "TEXT" || service.zoneId || service.source || service.fontId || service.styleId || service.layoutAcknowledgement)) ||
      (!service && fields.includeMemory)) return { state: "unsupported" };
  const pack = publicRingPackageSchema.safeParse(service?.service ?? "NONE").data;
  return pack ? { state: "ready", snapshot: { ...fields, package: pack } } : { state: "unsupported" };
}

/** Evidence is supplied by a verified adapter in a future phase. No live route constructs this capability. */
export type ApprovedRingCapability = {
  policyVersion: string;
  templateId: string; variantId: string; skuId: string; materialId: string;
  availability: "available" | "unavailable" | "unknown";
  size: { unit: string; min: number; max: number };
  profile?: { id: string; version: string };
  slots?: {
    options: readonly { slotNumber: number; optionIds: readonly string[]; certified: boolean }[];
    groups: readonly { slots: readonly number[]; min: number; max: number }[];
    exactUnits: readonly { id: string; optionId: string; slotNumber: number; priceVersionId: string }[];
  };
  engraving?: {
    combinations: readonly (readonly EngravingService[])[];
    zones: readonly { id: string; services: readonly EngravingService[]; fontIds?: readonly string[]; styleIds?: readonly string[];
      conflictsWith: readonly string[]; blockedBySlots: readonly number[] }[];
  };
};

const stoneKey = ({ slotNumber, optionId, certifiedGemstoneId, priceVersionId }: GemstoneChoice) =>
  [slotNumber, optionId, certifiedGemstoneId, priceVersionId];
const serviceKey = (services: readonly EngravingService[]) => [...services].sort().join(",");

export const signatureBindingSchema = z.string().regex(/^[a-zA-Z\d][a-zA-Z\d._-]{0,159}$/);
const binding = signatureBindingSchema;
export const engravingServiceSchema = z.enum(["TEXT", "FINGERPRINT", "SOUNDWAVE"]);
const serviceType = engravingServiceSchema;
export const signatureScopeSchema = z.strictObject({ ownerScope: binding, ringId: binding, policyVersion: binding });
export type SignatureScope = z.infer<typeof signatureScopeSchema>;
const layoutBinding = signatureScopeSchema.extend({ designRevision: binding, service: serviceType, zoneId: binding,
  fontId: binding.optional(), styleId: binding.optional() });
export type SignatureLayout = z.infer<typeof layoutBinding>;
const serviceSchema = z.strictObject({
  service: serviceType, zoneId: binding.optional(), fontId: binding.optional(), styleId: binding.optional(),
  layoutAcknowledgement: layoutBinding.optional(),
  source: z.strictObject({ state: z.enum(["MISSING", "INVALID", "PROCESSING", "PENDING_CONFIRMATION", "CONFIRMED", "REVOKED"]),
    ref: binding.optional(), version: binding.optional(), deferred: z.boolean().optional(),
    layout: layoutBinding.optional(),
    preview: z.strictObject({ ref: binding, version: binding, kind: z.enum(["source", "sample"]),
      sourceRef: binding, sourceVersion: binding, layout: layoutBinding }).optional(),
    consent: z.strictObject({ version: binding, scope: binding, status: z.enum(["granted", "revoked"]) }).optional(),
    confirmation: z.strictObject({ version: binding, designRevision: binding, sourceVersion: binding.optional(),
      previewRef: binding.optional(), previewVersion: binding.optional(), consentVersion: binding.optional() }).optional() }).optional(),
});
const selectedServices = z.strictObject({ state: z.literal("selected"), services: z.array(serviceSchema).max(3) })
  .refine(({ services }) => new Set(services.map(({ service }) => service)).size === services.length);
const signaturePolicy = z.strictObject({ allowSoundwaveDeferral: z.boolean(), stage: z.enum(["shopping", "post-deposit"]),
  scope: signatureScopeSchema, soundwaveConsentScope: binding.optional(), fingerprintConsentScope: binding.optional() });

/** Monetary identity omits content, source, consent and preview references. */
export function configurationPriceFingerprint(ring: RingConfiguration) {
  return JSON.stringify([ring.identity.ownerScope, ring.identity.localRingId, ring.designRevision, ring.policy,
    ring.templateId, ring.variantId, ring.skuId, ring.materialId, ring.size && [ring.size.value, ring.size.unit],
    ring.profile && [ring.profile.id, ring.profile.version], [...ring.stones].sort((a, b) => a.slotNumber - b.slotNumber).map(stoneKey),
    ring.engraving.state === "selected"
      ? [ring.engraving.state, [...ring.engraving.services].sort((a, b) => a.service.localeCompare(b.service))
        .map(({ service, zoneId, fontId, styleId }) => [service, zoneId, fontId, styleId])]
      : [ring.engraving.state], ring.memorySelected]);
}

function validateTargetStones(stones: RingConfiguration["stones"], evidence?: ApprovedRingCapability["slots"]): ConfigurationIssue[] {
  if (!evidence) return [{ field: "stone", kind: "unknown" }];
  if (!distinctGemstoneChoices(stones)) return [{ field: "stone", kind: "incompatible" }];
  const issues = stones.flatMap<ConfigurationIssue>((stone) => {
    const option = evidence.options.find(({ slotNumber, optionIds }) => slotNumber === stone.slotNumber && optionIds.includes(stone.optionId));
    if (!option || option.certified !== Boolean(stone.certifiedGemstoneId) ||
        option.certified !== Boolean(stone.priceVersionId)) return [{ field: "stone", kind: "incompatible", slotNumber: stone.slotNumber }];
    if (stone.certifiedGemstoneId && !evidence.exactUnits.some((unit) => unit.slotNumber === stone.slotNumber &&
      unit.optionId === stone.optionId && unit.id === stone.certifiedGemstoneId && unit.priceVersionId === stone.priceVersionId)) {
      return [{ field: "stone", kind: "unknown", slotNumber: stone.slotNumber }];
    }
    return [];
  });
  for (const group of evidence.groups) {
    const count = stones.filter(({ slotNumber }) => group.slots.includes(slotNumber)).length;
    if (count < group.min || count > group.max) issues.push({ field: "stone", kind: count < group.min ? "incomplete" : "incompatible" });
  }
  return issues;
}

export function validateTargetEngraving(selection: EngravingSelection, stones: RingConfiguration["stones"],
  evidence?: ApprovedRingCapability["engraving"]): ConfigurationIssue[] {
  const parsed = selectedServices.safeParse(selection).data;
  if (!parsed) return [{ field: "engraving", kind: selection?.state === "incomplete" ? "incomplete" : "incompatible" }];
  if (!evidence) return [{ field: "engraving", kind: "unknown" }];
  const { services } = parsed;
  const key = serviceKey(services.map(({ service }) => service));
  if (!evidence.combinations.some((combo) => serviceKey(combo) === key)) return [{ field: "engraving", kind: "unsupported" }];
  for (const [index, choice] of services.entries()) {
    const zone = evidence.zones.find(({ id }) => id === choice.zoneId);
    if (!choice.zoneId || (choice.service === "TEXT" && !choice.fontId)) {
      return [{ field: "engraving", kind: "incomplete" }];
    }
    if (zone && choice.service === "TEXT" && !zone.fontIds) return [{ field: "engraving", kind: "unknown" }];
    if (!zone || !zone.services.includes(choice.service) ||
        (choice.fontId && !zone.fontIds?.includes(choice.fontId)) ||
        (choice.styleId && !zone.styleIds?.includes(choice.styleId)) ||
        stones.some(({ slotNumber }) => zone.blockedBySlots.includes(slotNumber)) ||
        services.some((other, i) => i !== index && other.zoneId &&
          (other.zoneId === zone.id || zone.conflictsWith.includes(other.zoneId) ||
            evidence.zones.some((otherZone) => otherZone.id === other.zoneId && otherZone.conflictsWith.includes(zone.id))))) {
      return [{ field: "engraving", kind: "incompatible" }];
    }
  }
  return [];
}

export function sameSignatureLayout(a?: SignatureLayout, b?: SignatureLayout) {
  return Boolean(a && b && a.ownerScope === b.ownerScope && a.ringId === b.ringId && a.policyVersion === b.policyVersion &&
    a.designRevision === b.designRevision && a.service === b.service && a.zoneId === b.zoneId && a.fontId === b.fontId && a.styleId === b.styleId);
}

export function signaturePreviewMatches(preview: NonNullable<NonNullable<EngravingIntent["source"]>["preview"]>,
  source: NonNullable<EngravingIntent["source"]>, layout: SignatureLayout) {
  return preview.kind === "source" && preview.sourceRef === source.ref && preview.sourceVersion === source.version &&
    sameSignatureLayout(source.layout, layout) && sameSignatureLayout(preview.layout, layout);
}

export function engravingSourceReadiness(selection: unknown, revision: string, context?: unknown) {
  const parsed = selectedServices.safeParse(selection).data;
  if (!parsed) return { readyForReview: false, sourcesComplete: false, pendingAfterDeposit: [] };
  const policy = signaturePolicy.safeParse(context).data;
  const pendingAfterDeposit: EngravingService[] = [];
  let readyForReview = true;
  for (const { service, zoneId, fontId, styleId, source, layoutAcknowledgement } of parsed.services) {
    const scope = policy?.scope;
    if (!scope || !zoneId || !revision || source?.state === "REVOKED" || source?.consent?.status === "revoked") {
      readyForReview = false;
      continue;
    }
    const layout = { ...scope, service, designRevision: revision, zoneId, fontId, styleId };
    const sourceMissing = !source || (source.state === "MISSING" && !source.ref && !source.version && !source.preview && !source.confirmation &&
      (!source.layout || sameSignatureLayout(source.layout, layout)));
    if (service === "FINGERPRINT" && policy?.stage === "shopping") {
      if (sourceMissing && sameSignatureLayout(layoutAcknowledgement, layout)) pendingAfterDeposit.push(service);
      else readyForReview = false;
    } else if (service === "SOUNDWAVE" && policy?.stage === "shopping" && policy.allowSoundwaveDeferral &&
        sourceMissing && source?.deferred) {
      pendingAfterDeposit.push(service);
    } else if (source?.state !== "CONFIRMED" || !source.ref || !source.version || !source.confirmation ||
      source.deferred || !source.preview || !signaturePreviewMatches(source.preview, source, layout) ||
      source.confirmation.sourceVersion !== source.version || source.confirmation.designRevision !== revision ||
      source.confirmation.previewRef !== source.preview.ref || source.confirmation.previewVersion !== source.preview.version ||
      (service !== "TEXT" && (source.consent?.status !== "granted" || source.confirmation.consentVersion !== source.consent.version ||
        source.consent.scope !== (service === "SOUNDWAVE" ? policy?.soundwaveConsentScope : policy?.fingerprintConsentScope)))) {
      readyForReview = false;
    }
  }
  return { readyForReview, sourcesComplete: readyForReview && !pendingAfterDeposit.length, pendingAfterDeposit };
}

export type DigitalSignatureService = Extract<EngravingService, "FINGERPRINT" | "SOUNDWAVE">;

export function isDigitalSignatureService(service: unknown): service is DigitalSignatureService {
  return service === "FINGERPRINT" || service === "SOUNDWAVE";
}

export function supportsDigitalSignature(services: readonly EngravingService[]) {
  return services.some(isDigitalSignatureService);
}

export function validateTargetConfiguration(ring: RingConfiguration, approved?: ApprovedRingCapability) {
  const issues: ConfigurationIssue[] = [];
  let stockIssue: ConfigurationIssue | undefined;
  if (!ring?.identity?.ownerScope || !ring.identity.localRingId || !ring.designRevision || !ring.origin ||
      !ring.policy || !ring.intent || !z.array(gemstoneChoiceSchema).max(gemstoneLimit).safeParse(ring.stones).success) {
    return { issues: [{ field: "variant", kind: "unknown" }] as ConfigurationIssue[], memoryEligible: false };
  }
  if (ring.origin.kind !== "PRESET" || ring.origin.templateId !== ring.templateId || !ring.origin.sourceRevision ||
      !ring.origin.snapshot || ring.classification !== "PRESET") {
    return { issues: [{ field: "variant", kind: "incompatible" }] as ConfigurationIssue[], memoryEligible: false };
  }
  if (!approved || ring.policy.kind !== "target" || approved.policyVersion !== ring.policy.version) {
    issues.push({ field: "variant", kind: "unknown" });
  } else {
    if (!ring.variantId || !ring.skuId || !ring.templateId || !ring.materialId) issues.push({ field: "variant", kind: "incomplete" });
    else if (ring.variantId !== approved.variantId || ring.skuId !== approved.skuId || ring.templateId !== approved.templateId ||
      ring.materialId !== approved.materialId || ring.profile?.id !== approved.profile?.id ||
      ring.profile?.version !== approved.profile?.version) issues.push({ field: "variant", kind: "incompatible" });
    else if (approved.availability !== "available") stockIssue = { field: "variant", kind: approved.availability };
    if (!ring.size) issues.push({ field: "size", kind: "incomplete" });
    else if (ring.size.unit !== approved.size.unit || !Number.isFinite(ring.size.value) ||
      ring.size.value < approved.size.min || ring.size.value > approved.size.max) issues.push({ field: "size", kind: "incompatible" });
    issues.push(...validateTargetStones(ring.stones, approved.slots), ...validateTargetEngraving(ring.engraving, ring.stones, approved.engraving));
  }
  const memoryEligible = !issues.length && ring.engraving?.state === "selected" &&
    supportsDigitalSignature(ring.engraving.services.map(({ service }) => service));
  return { issues: stockIssue ? [stockIssue, ...issues] : issues, memoryEligible };
}
