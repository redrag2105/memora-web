import test from "node:test";
import assert from "node:assert/strict";
import {
  configurationPriceFingerprint, designClassification, engravingSourceReadiness, readLegacyConfiguration,
  readLegacyEngraving, toLegacyConfiguration, validateTargetConfiguration,
} from "./catalog/mf01-configuration.ts";
import { distinctCertifiedUnits, reviewPresetSize, reviewPresetStones } from "./catalog/configuration-validation.ts";
import { canonicalCatalogEstimate, currentEstimateEvidence, verifyCatalogEstimate } from "./catalog/configuration-estimate.ts";
import { acceptSignatureConfirmation, acceptSignaturePreview, applySignatureEdit, keepSignatureEvidence, validateSignatureText } from "./catalog/personal-signature-editor.ts";

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const first = { slotNumber: 1, optionId: id(10) };
const exact = { slotNumber: 2, optionId: id(11), certifiedGemstoneId: id(12), priceVersionId: id(13) };
const legacy = { variantId: id(2), size: "12", stones: [exact], includeMemory: true, includeCare: true,
  styles: { fingerprint: "CLASSIC", soundwave: "OSCILLOSCOPE" } };
const policy = { kind: "target", version: "synthetic-policy" };
const none = { state: "selected", services: [] };
const base = {
  identity: { ownerScope: "fixture-owner", localRingId: "ring-one" },
  origin: { kind: "PRESET", templateId: id(1), sourceRevision: "source-1", snapshot: legacy },
  classification: "PRESET", intent: { mode: "CONFIGURE", intention: "BUY" },
  templateId: id(1), variantId: id(2), skuId: "synthetic-sku", materialId: id(3), size: { value: 12, unit: "fixture-size-unit" },
  profile: { id: "fixture-profile", version: "1" }, policy, designRevision: "1", stones: [first],
  engraving: none, memorySelected: false,
};
const serviceOptions = [
  { service: "TEXT", zoneId: "inside", fontId: "fixture-font" },
  { service: "FINGERPRINT", zoneId: "face" },
  { service: "SOUNDWAVE", zoneId: "side" },
];
const combinations = Array.from({ length: 8 }, (_, mask) => serviceOptions.filter((_, i) => mask & (1 << i)));
const scope = { ownerScope: base.identity.ownerScope, ringId: base.identity.localRingId, policyVersion: policy.version };
const shopping = { stage: "shopping", scope, allowSoundwaveDeferral: true, soundwaveConsentScope: "fixture-audio" };
const layoutOf = (service) => ({ ...scope, ...service, designRevision: "1" });
const signatureFixture = (service, consent) => {
  const layout = layoutOf(service);
  const source = { state: "PROCESSING", ref: "source-fixture", version: "2", layout, consent };
  const preview = { ref: "preview-fixture", version: "3", kind: "source", sourceRef: source.ref, sourceVersion: source.version, layout };
  const confirmation = { version: "4", designRevision: "1", sourceVersion: "2", previewRef: preview.ref,
    previewVersion: preview.version, consentVersion: consent?.version };
  return { layout, source, preview, confirmation };
};
const approved = {
  policyVersion: policy.version, templateId: base.templateId, variantId: base.variantId, skuId: base.skuId,
  materialId: base.materialId, profile: base.profile, availability: "available", size: { unit: "fixture-size-unit", min: 10, max: 14 },
  slots: { options: [{ slotNumber: 1, optionIds: [first.optionId], certified: false },
    { slotNumber: 2, optionIds: [exact.optionId], certified: true }],
  groups: [{ slots: [1], min: 1, max: 1 }, { slots: [2], min: 0, max: 1 }],
  exactUnits: [{ id: exact.certifiedGemstoneId, optionId: exact.optionId, slotNumber: 2, priceVersionId: exact.priceVersionId }] },
  engraving: { combinations: combinations.map((combo) => combo.map(({ service }) => service)), zones: serviceOptions.map(({ zoneId, service, fontId }) =>
    ({ id: zoneId, services: [service], ...(fontId && { fontIds: [fontId] }), conflictsWith: [], blockedBySlots: [] })) },
};

test("legacy packages decode explicitly and carry care, styles and exact stone identity", () => {
  assert.deepEqual(readLegacyEngraving("NONE"), none);
  assert.equal(readLegacyEngraving(undefined).state, "incomplete");
  for (const invalid of [null, "", "TEXT", "unknown", ["FINGERPRINT", "SOUNDWAVE"]]) {
    assert.equal(readLegacyEngraving(invalid).state, "invalid");
  }
  for (const pack of ["FINGERPRINT", "SOUNDWAVE", "NONE"]) {
    const snapshot = { ...legacy, includeMemory: pack !== "NONE", package: pack, sourceVersion: "historical-metadata" };
    const { fields, engraving } = readLegacyConfiguration(snapshot);
    assert.deepEqual(toLegacyConfiguration(fields, engraving, { kind: "legacy" }), { state: "ready", snapshot });
  }
  assert.equal(toLegacyConfiguration(legacy, none, { kind: "legacy" }).state, "unsupported");
  assert.equal(toLegacyConfiguration(legacy, none, policy).state, "unsupported");
  assert.equal(toLegacyConfiguration(legacy, { state: "selected", services: serviceOptions }, { kind: "legacy" }).state, "unsupported");
  assert.equal(toLegacyConfiguration(legacy, { state: "selected", services: [serviceOptions[0]] }, { kind: "legacy" }).state, "unsupported");
  assert.equal(toLegacyConfiguration(legacy, readLegacyEngraving("FINGERPRINT"), { kind: "legacy" }, base.profile).state, "unsupported");
});

test("classification requires explicit conversion for the same outside-catalog revision", () => {
  const confirmed = { mode: "CUSTOMIZE", intention: "REQUEST", conversion: { decision: "confirmed", designRevision: "1" } };
  for (const boundary of ["unknown", "unavailable", "approved"]) {
    assert.equal(designClassification(base.origin, confirmed, boundary, "1"), "PRESET");
  }
  assert.equal(designClassification(base.origin, confirmed, "outside", "2"), "PRESET");
  assert.equal(designClassification(base.origin, { ...confirmed, conversion: undefined }, "outside", "1"), "PRESET");
  assert.equal(designClassification(base.origin, confirmed, "outside", "1"), "CUSTOM");
  assert.equal(designClassification({ kind: "ORIGINAL" }, base.intent, "unknown", "1"), "CUSTOM");
});

test("target evidence validates all eight combinations, one eligibility result per physical ring", () => {
  for (const services of combinations) {
    const result = validateTargetConfiguration({ ...base, engraving: { state: "selected", services } }, approved);
    assert.deepEqual(result.issues, []);
    assert.equal(result.memoryEligible, services.some(({ service }) => service !== "TEXT"));
  }
  assert.equal(validateTargetConfiguration(base).issues[0].kind, "unknown");
  assert.equal(validateTargetConfiguration(base, { ...approved, availability: "unknown" }).issues[0].kind, "unknown");
  assert.equal(validateTargetConfiguration(base, { ...approved, availability: "unavailable" }).issues[0].kind, "unavailable");
  for (const selection of [{ size: { ...base.size, unit: "mm" } }, { size: { ...base.size, value: 18 } },
    { profile: { ...base.profile, version: "invalid" } }, { materialId: id(4) }]) {
    assert.equal(validateTargetConfiguration({ ...base, ...selection }, approved).issues[0].kind, "incompatible");
  }
  assert.equal(validateTargetConfiguration({ ...base, engraving: { state: "incomplete" } }, approved).issues[0].kind, "incomplete");
  const engraving = { state: "selected", services: [serviceOptions[1]] };
  assert.equal(validateTargetConfiguration({ ...base, engraving }, { ...approved, engraving: undefined }).issues[0].kind, "unknown");
  const blocked = { ...approved.engraving, zones: approved.engraving.zones.map((zone) =>
    zone.id === "face" ? { ...zone, blockedBySlots: [1] } : zone) };
  assert.equal(validateTargetConfiguration({ ...base, engraving }, { ...approved, engraving: blocked }).issues[0].kind, "incompatible");
});

test("mandatory groups and exact certificate versions are enforced only by supplied evidence", () => {
  assert.equal(validateTargetConfiguration({ ...base, stones: [] }, approved).issues[0].kind, "incomplete");
  assert.deepEqual(validateTargetConfiguration({ ...base, stones: [] },
    { ...approved, slots: { ...approved.slots, groups: [] } }).issues, []);
  assert.deepEqual(validateTargetConfiguration({ ...base, stones: [first, exact] }, approved).issues, []);
  assert.equal(validateTargetConfiguration({ ...base, stones: [first, { slotNumber: exact.slotNumber, optionId: exact.optionId }] },
    approved).issues[0].kind, "incompatible");
  assert.equal(validateTargetConfiguration({ ...base, stones: [first, { ...exact, priceVersionId: id(99) }] }, approved).issues[0].kind, "unknown");
  assert.equal(validateTargetConfiguration({ ...base, stones: [first, first] }, approved).issues[0].kind, "incompatible");
  assert.equal(distinctCertifiedUnits(["CERT-01", "cert-01"]), false);
});

test("legacy stone review preserves rejected intent and isolates certificate rechecks", () => {
  const positions = [
    { slotNumber: 1, required: true, standard: [{ optionId: first.optionId, inStock: false }], certified: [] },
    { slotNumber: 2, required: false, standard: [], certified: [{ optionId: exact.optionId }] },
  ];
  const choices = [first, exact];
  const review = reviewPresetStones(true, positions, choices, [2]);
  assert.equal(review.requested, choices);
  assert.deepEqual(review.effective, []);
  assert.deepEqual(review.issues.map(({ kind }) => kind), ["unavailable", "unknown"]);
  assert.deepEqual(reviewPresetStones(true, positions, [exact]).effective, [exact]);
  assert.equal(reviewPresetStones(true, positions, [exact]).requiresResolution, true);
  assert.equal(reviewPresetStones(false, positions, []).issues[0].kind, "unknown");
  assert.equal(reviewPresetStones(true, positions, [first, first]).requiresResolution, true);
  assert.equal(reviewPresetSize("12", { minSize: 10, maxSize: 14, inStock: false }).kind, "unavailable");
  assert.equal(reviewPresetSize("", { minSize: 10, maxSize: 14 }).kind, "incomplete");
  assert.equal(reviewPresetSize("14.1", { minSize: 10, maxSize: 14 }).kind, "incompatible");
  assert.equal(reviewPresetSize("12,5", { minSize: 10, maxSize: 14 }), undefined);
});

test("price identity stays ring-specific, canonical and independent of source readiness", () => {
  const fingerprint = configurationPriceFingerprint(base);
  assert.notEqual(fingerprint, configurationPriceFingerprint({ ...base, identity: { ...base.identity, localRingId: "other" } }));
  assert.notEqual(fingerprint, configurationPriceFingerprint({ ...base, policy: { kind: "legacy" } }));
  assert.notEqual(fingerprint, configurationPriceFingerprint({ ...base, designRevision: "2" }));
  assert.equal(configurationPriceFingerprint({ ...base, stones: [first, exact] }),
    configurationPriceFingerprint({ ...base, stones: [exact, first] }));
  const { source, preview, confirmation } = signatureFixture(serviceOptions[0]);
  const confirmed = { ...serviceOptions[0], source: { ...source, state: "CONFIRMED", preview, confirmation } };
  assert.equal(configurationPriceFingerprint({ ...base, engraving: { state: "selected", services: [confirmed] } }),
    configurationPriceFingerprint({ ...base, engraving: { state: "selected", services: [serviceOptions[0]] } }));
  assert.equal(engravingSourceReadiness({ state: "selected", services: [confirmed] }, "1", shopping).readyForReview, true);
  assert.equal(engravingSourceReadiness({ state: "selected", services: [confirmed] }, "2", shopping).readyForReview, false);
  assert.deepEqual(engravingSourceReadiness({ state: "selected", services: [{ ...serviceOptions[1], layoutAcknowledgement: layoutOf(serviceOptions[1]) },
    { ...serviceOptions[2], source: { state: "MISSING", deferred: true } }] }, "1", shopping),
  { readyForReview: true, sourcesComplete: false, pendingAfterDeposit: ["FINGERPRINT", "SOUNDWAVE"] });
  assert.equal(engravingSourceReadiness({ state: "selected", services: [{ ...serviceOptions[1], source: { state: "REVOKED" } }] },
    "1", shopping).readyForReview, false);
});

test("deferred or confirmed sources cannot override consent or source revision", () => {
  const consent = { status: "revoked", scope: "fixture-audio", version: "2" };
  const service = { ...serviceOptions[2], source: { state: "MISSING", deferred: true, consent } };
  const selection = { state: "selected", services: [service] };
  assert.equal(engravingSourceReadiness(selection, "1", shopping).readyForReview, false);
  const deferred = { ...selection, services: [{ ...service, source: { state: "MISSING", deferred: true } }] };
  assert.equal(engravingSourceReadiness(deferred, "1", { ...shopping, allowSoundwaveDeferral: false }).readyForReview, false);
  assert.equal(engravingSourceReadiness({ ...selection, services: [{ ...service, source: { state: "MISSING", ref: "fixture", deferred: true } }] },
    "1", shopping).readyForReview, false);
  const fixture = signatureFixture(serviceOptions[2], { ...consent, status: "granted" });
  const source = { ...fixture.source, state: "CONFIRMED", preview: fixture.preview, confirmation: fixture.confirmation };
  assert.equal(engravingSourceReadiness({ ...selection, services: [{ ...service, source }] }, "1", shopping).sourcesComplete, true);
  assert.equal(engravingSourceReadiness({ ...selection, services: [{ ...service, source: { ...source, version: "3" } }] }, "1", shopping).sourcesComplete, false);
  assert.equal(engravingSourceReadiness({ state: "selected" }, "1").readyForReview, false);
  assert.equal(validateTargetConfiguration({ ...base, origin: { kind: "ORIGINAL" } }, approved).memoryEligible, false);
});

test("fingerprint sample permits later intake and cannot confirm a shopping-stage source", () => {
  const service = serviceOptions[1];
  const { source, preview, confirmation, layout } = signatureFixture(service, { status: "granted", scope: "fixture-fp", version: "1" });
  const job = { id: "fp-job", layout, sourceRef: source.ref, sourceVersion: source.version };
  assert.equal(acceptSignaturePreview(job, job, source, preview), undefined);
  const afterDeposit = acceptSignaturePreview(job, job, source, preview, "post-deposit");
  assert.equal(acceptSignatureConfirmation(afterDeposit, layout, { sourceRef: source.ref, layout, confirmation }), undefined);
  const selection = { state: "selected", services: [{ ...service, layoutAcknowledgement: layout }] };
  assert.deepEqual(engravingSourceReadiness(selection, "1", shopping),
    { readyForReview: true, sourcesComplete: false, pendingAfterDeposit: ["FINGERPRINT"] });
  const actual = { ...selection, services: [{ ...service, source: { ...source, state: "CONFIRMED", preview, confirmation } }] };
  assert.equal(engravingSourceReadiness(actual, "1", shopping).readyForReview, false);
  assert.equal(engravingSourceReadiness(actual, "1", { ...shopping, stage: "post-deposit", fingerprintConsentScope: "fixture-fp" }).sourcesComplete, true);
  const sample = { ...actual, services: [{ ...service, source: { ...source, state: "CONFIRMED", preview: { ...preview, kind: "sample" }, confirmation } }] };
  assert.equal(engravingSourceReadiness(sample, "1", { ...shopping, stage: "post-deposit", fingerprintConsentScope: "fixture-fp" }).readyForReview, false);
});

test("text validation counts approved Unicode graphemes without returning the candidate", () => {
  const layout = layoutOf(serviceOptions[0]);
  const cap = { zoneId: layout.zoneId, fontId: layout.fontId, maxGraphemes: 2, allowsGrapheme: (part) => /^[\p{L}\p{M}]+$/u.test(part) };
  assert.deepEqual(validateSignatureText("a\u0301ơ", layout, cap), { state: "valid", count: 2 });
  assert.equal(validateSignatureText("  ", layout, cap).state, "blank");
  assert.equal(validateSignatureText("a✨", layout, cap).state, "invalid-glyph");
  assert.equal(validateSignatureText("abc", layout, cap).state, "too-long");
  assert.equal(validateSignatureText("a", { ...layout, fontId: "unapproved" }, cap).state, "unsupported");
  assert.equal(validateSignatureText("a", layout).state, "unknown");
});

test("preview and confirmation remain bound to the current job, source, zone, consent and exact ring", () => {
  const service = serviceOptions[2];
  const { layout, source, preview, confirmation } = signatureFixture(service, { status: "granted", scope: "fixture-audio", version: "1" });
  const job = { id: "job-a", layout, sourceRef: source.ref, sourceVersion: source.version };
  assert.equal(acceptSignaturePreview(job, { ...job, id: "job-old" }, source, preview), undefined);
  assert.equal(acceptSignaturePreview(job, job, source, { ...preview, layout: { ...layout, ringId: "second-ring" } }), undefined);
  const pending = acceptSignaturePreview(job, job, source, preview);
  assert.equal(pending.state, "PENDING_CONFIRMATION");
  const receipt = { sourceRef: source.ref, layout, confirmation };
  assert.equal(acceptSignatureConfirmation(pending, layout, { ...receipt, confirmation: { ...confirmation, previewVersion: "different" } }), undefined);
  assert.equal(acceptSignatureConfirmation({ ...pending, consent: { ...source.consent, status: "revoked" } }, layout, receipt), undefined);
  const confirmed = acceptSignatureConfirmation(pending, layout, receipt);
  assert.equal(confirmed.state, "CONFIRMED");
  const current = { ...service, source: confirmed };
  assert.equal(keepSignatureEvidence(current, layout, true).source, confirmed);
  assert.equal(keepSignatureEvidence(current, { ...layout, zoneId: "other" }, false).source.confirmation, undefined);
  assert.equal(keepSignatureEvidence(current, { ...layout, ownerScope: "second-owner" }, false).source.ref, undefined);
  const selection = { state: "selected", services: [serviceOptions[0], current] };
  assert.deepEqual(applySignatureEdit(selection, { kind: "remove", service: "SOUNDWAVE" }).services, [serviceOptions[0]]);
  assert.deepEqual(applySignatureEdit(selection, { kind: "none" }), none);
});

test("shared estimate binds exact line identity, total, care, expiry and currency", () => {
  const request = { templateId: id(1), templateCode: "FIXTURE", variantId: id(2), targetSize: 12,
    personalizationPackage: "FINGERPRINT", gemstones: [exact, first], maintenancePlan: "POLISHING_3Y" };
  assert.deepEqual(canonicalCatalogEstimate(request), canonicalCatalogEstimate({ ...request, gemstones: [first, exact] }));
  const quote = { currency: "VND", estimatedTotal: 8400,
    breakdown: { baseBlankPrice: 7000, resizeFee: 100, personalizationFee: 400 },
    gemstones: [{ ...first, name: "Fixture standard", price: 300 }, { ...exact, name: "Fixture certified", price: 400 }],
    carePlan: { code: "POLISHING_3Y", fee: 200 } };
  assert.equal(verifyCatalogEstimate(quote, request)?.quote.estimatedTotal, 8400);
  assert.equal(verifyCatalogEstimate({ ...quote, currency: "USD" }, request), undefined);
  assert.equal(verifyCatalogEstimate({ ...quote, estimatedTotal: 8401 }, request), undefined);
  assert.equal(verifyCatalogEstimate({ ...quote, gemstones: [quote.gemstones[0], quote.gemstones[0]] }, request), undefined);
  assert.equal(verifyCatalogEstimate(quote, { ...request, gemstones: [first, { ...exact, priceVersionId: id(14) }] }), undefined);
  assert.equal(verifyCatalogEstimate(quote, { ...request, maintenancePlan: undefined }), undefined);
  assert.equal(verifyCatalogEstimate(quote, { ...request, personalizationPackage: "NONE" }), undefined);
  assert.equal(currentEstimateEvidence("new", { key: "old", expires: 2 }, 1), false);
  assert.equal(currentEstimateEvidence("new", { key: "new", expires: 2 }, 2), false);
  assert.equal(currentEstimateEvidence("new", { key: "new", expires: 2 }, 1), true);
});
