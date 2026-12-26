import assert from "node:assert/strict";
import test from "node:test";
import { accountDestination, accountSignInHref } from "./account-destination.ts";
import { presetProductHref, presetStudioHref, readPresetStudioHandoff, safePresetStudioDestination,
  requestedPresetSelection, validatePresetStudioHandoff } from "./catalog/preset-studio-handoff.ts";
import { readPresetStudioSignIn, storePresetStudioSignIn } from "./catalog/preset-studio-session.ts";
import { initialRingId, initialStudioConfiguration, readPreviousStudioDraft, readStudioDraft, writeStudioDraft } from "./catalog/studio-draft.ts";
import { studioCartEditBack, studioCartHref } from "./catalog/studio-retail.ts";
import { handoffFieldValue, needsHandoffReview } from "./catalog/studio-handoff-review.ts";

const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const variant = { id: id(2), materialName: "Yellow Gold", materialCode: "YG18K", standardSize: 12, minSize: 10, maxSize: 14 };
const certified = { slotNumber: 1, optionId: id(3), certifiedGemstoneId: id(4), priceVersionId: id(5) };
const standard = { optionId: id(6), slotNumber: 2 };
const ring = { templateId: id(1), templateCode: "BAR_001_SW", name: "Bar", variants: [variant], defaultVariantId: variant.id,
  packages: ["NONE", "SOUNDWAVE"], standardStones: [{ ...standard, variantId: variant.id, inStock: true, name: "Sapphire" }],
  certifiedOptions: [{ slotNumber: 1, optionId: certified.optionId, variantId: variant.id }], certifiedSlots: [1], requiredSlots: [] };
const source = { templateId: ring.templateId, collection: "aurelia", variant: variant.id, material: "YG18K", package: "SOUNDWAVE",
  memory: true, stones: [certified, standard], intent: "gemstone" };
const params = (href) => new URL(href, "https://memora.invalid").searchParams;
const storage = () => {
  const data = new Map();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
};

test("partial preset carries all choices through sign-in and returns to its exact product without a size", async () => {
  const href = presetStudioHref(source);
  assert.equal(params(accountSignInHref(href)).get("next"), href);
  const result = await validatePresetStudioHandoff(readPresetStudioHandoff(source.templateId, params(href)), ring, async () => "current");
  assert.equal(result.initialTool, "gemstone");
  assert.equal(result.size, undefined);
  assert.deepEqual(result.validated.stones, [certified, standard]);
  assert.equal(result.validated.memory, true);
  const product = presetProductHref(result.validated);
  assert.match(product, /^\/collection\/aurelia\//);
  assert.equal(params(product).get("package"), "SOUNDWAVE");
  assert.equal(params(product).get("size"), null);
  assert.equal(initialStudioConfiguration({ ...ring, defaultSize: null }).size, "");
  assert.equal(initialStudioConfiguration(ring).size, "12");
  assert.equal(initialStudioConfiguration({ ...ring, defaultSize: null }, { targetSize: 13 }).size, "13");
});

test("stale stock and certificates are reviewed field by field while an unavailable catalog retains unresolved choices", async () => {
  const stale = { ...source, variant: id(8), size: "18", package: "FINGERPRINT" };
  const staleRing = { ...ring, variants: [variant, { ...variant, id: stale.variant, inStock: false }] };
  const result = await validatePresetStudioHandoff(readPresetStudioHandoff(source.templateId, params(presetStudioHref(stale))),
    staleRing, async (_, stone) => {
      assert.equal(stone.priceVersionId, certified.priceVersionId);
      return "unavailable";
    });
  assert.equal(result.validated.variant, undefined);
  assert.equal(result.requested.variant, stale.variant);
  assert.equal(result.requested.size, "18");
  assert.equal(result.requested.package, "FINGERPRINT");
  assert.equal(result.validated.memory, false);
  assert.deepEqual(result.validated.stones, []);
  assert.deepEqual(result.requested.stones, [certified, standard]);
  assert.deepEqual(new Set(result.issues.map(({ tool }) => tool)), new Set(["material", "size", "package", "gemstone"]));
  const delayed = await validatePresetStudioHandoff({ source, invalid: [] }, { ...ring, standardStones: undefined });
  assert.deepEqual(delayed.validated.stones, []);
  assert.deepEqual(delayed.requested.stones, source.stones);
  assert.match(delayed.issues[0].text, /Verify/);
});

test("working intent and safe markers survive Studio, sign-in and product without defaulting malformed selections", async () => {
  const original = presetStudioHref({ ...source, stones: [certified], review: { certificates: [certified.slotNumber] } });
  const malformed = original.replace("package=SOUNDWAVE", "package=TEXT");
  const requested = requestedPresetSelection(readPresetStudioHandoff(source.templateId, params(malformed)));
  assert.equal(requested.package, undefined);
  assert.equal(requested.review.package, true);
  assert.deepEqual(requested.review.certificates, [1]);
  const destination = presetStudioHref(requested);
  assert.equal(accountDestination(destination), destination);
  const returned = readPresetStudioHandoff(source.templateId, params(presetProductHref(requested))).source;
  assert.deepEqual(returned.stones, [certified]);
  assert.equal(returned.review.package, true);
  const result = await validatePresetStudioHandoff({ source: returned, invalid: [] }, ring, async () => "unknown");
  assert.deepEqual(result.certificateReviews, [1]);
  const reviewed = await validatePresetStudioHandoff({ source: returned, invalid: [] }, ring, async () => "current");
  assert.deepEqual(reviewed.certificateReviews, []);
  assert.deepEqual(reviewed.validated.stones, [certified]);
  assert.equal(reviewed.pack, undefined);
});

test("malformed size stays unresolved after sign-in normalization and valid studio form data keeps requested unsupported engraving", async () => {
  const href = presetStudioHref(source) + "&size=wrong";
  const request = requestedPresetSelection(readPresetStudioHandoff(source.templateId, params(href)));
  const canonical = presetStudioHref(request);
  assert.equal(params(canonical).get("size"), null);
  assert.equal(params(canonical).get("review"), "1.z");
  assert.equal(accountDestination(canonical), canonical);
  const result = await validatePresetStudioHandoff(readPresetStudioHandoff(source.templateId, params(presetProductHref(request))), ring, async () => "current");
  assert.equal(result.size, undefined);
  assert(result.issues.some(({ tool }) => tool === "size"));
  assert.equal(initialStudioConfiguration({ ...ring, defaultPackage: "FINGERPRINT" }).package, "FINGERPRINT");
  assert.equal(initialStudioConfiguration({ ...ring, defaultPackage: null }).package, undefined);
});

test("tampered inputs cannot navigate outside the product or add unsupported Studio intents", () => {
  const href = presetStudioHref(source);
  for (const value of [
    "//other.test" + href, href + "&variant=" + variant.id, href.replace("gemstone", "generate-shape"),
    href.replace("gemstone", "ready"), href.replace("aurelia", "%2F%2Foutside.test"), href + "#another",
  ]) assert.equal(safePresetStudioDestination(value), undefined, value);
  const direct = readPresetStudioHandoff(source.templateId, params(href.replace("gemstone", "generate-shape")));
  assert.deepEqual(direct.invalid, ["intent"]);
  assert.equal(direct.source.intent, undefined);
  assert.equal(safePresetStudioDestination(href + "&return=https%3A%2F%2Felsewhere.test"), href);
  const roundTrip = new URL(studioCartHref([id(9)], href), "https://memora.invalid").searchParams.get("studio");
  assert.equal(roundTrip, href);
  assert.equal(studioCartEditBack(roundTrip).href, href + "&resume=cart-edit");
});

test("contextual creative intents leave preset selections and return validation intact", async () => {
  const href = presetStudioHref({ ...source, intent: "text-engraving" });
  assert.equal(accountDestination(href), href);
  const parsed = readPresetStudioHandoff(source.templateId, params(href));
  assert.equal(parsed.source.intent, "text-engraving");
  const resolved = await validatePresetStudioHandoff(parsed, ring, async () => "current");
  assert.equal(resolved.initialTool, "material");
  assert.deepEqual(resolved.validated.stones, source.stones);
  assert.equal(params(presetProductHref(resolved.validated)).has("intent"), false);
});

test("the largest valid selections round trip while sign-in keeps an expiring same-tab reference", () => {
  const stones = Array.from({ length: 64 }, (_, slotNumber) => ({
    slotNumber, optionId: id(200 + slotNumber), certifiedGemstoneId: id(300 + slotNumber), priceVersionId: id(400 + slotNumber),
  }));
  const href = presetStudioHref({ ...source, stones });
  assert.ok(href.length < 4800);
  assert.equal(safePresetStudioDestination(href), href);
  assert.deepEqual(readPresetStudioHandoff(source.templateId, params(href)).source.stones, stones);
  assert.equal(accountDestination(href), undefined);
  const tab = storage();
  const reference = id(999);
  const next = storePresetStudioSignIn(tab, href, reference, 1000);
  assert.equal(params(accountSignInHref(next)).get("next"), next);
  assert.equal(readPresetStudioSignIn(tab, source.templateId, reference, 1500), href);
  assert.equal(readPresetStudioSignIn(storage(), source.templateId, reference, 1500), undefined);
  const denied = { getItem: () => { throw new Error("storage denied"); }, setItem: () => { throw new Error("storage denied"); } };
  assert.equal(storePresetStudioSignIn(denied, href, reference, 1000), undefined);
  assert.equal(readPresetStudioSignIn(denied, source.templateId, reference, 1500), undefined);
  assert.equal(readPresetStudioSignIn(tab, id(10), reference, 1500), undefined);
  assert.equal(readPresetStudioSignIn(tab, source.templateId, reference, 1900000), undefined);
  const productHref = presetProductHref({ ...source, stones });
  const productPath = productHref.split("?", 1)[0];
  const shortProduct = storePresetStudioSignIn(tab, productHref, reference, 2000);
  assert.equal(params(accountSignInHref(shortProduct)).get("next"), shortProduct);
  assert.equal(readPresetStudioSignIn(tab, source.templateId, reference, 2500, productPath), productHref);
  assert.equal(readPresetStudioSignIn(tab, source.templateId, reference, 2500), undefined);
  assert.equal(accountDestination(shortProduct + "&handoff=" + reference), undefined);
  assert.equal(accountDestination(shortProduct + "&package=NONE"), undefined);
});

test("opening a handoff tool leaves substitutions pending until the exact selection is confirmed or corrected", () => {
  const initial = initialStudioConfiguration({ ...ring, defaultSize: null });
  assert.equal(needsHandoffReview("material", initial, initial, true), true);
  const confirmed = handoffFieldValue("material", initial);
  assert.equal(needsHandoffReview("material", initial, initial, true, confirmed), false);
  assert.equal(needsHandoffReview("material", initial, initial, false, confirmed), true);
  assert.equal(needsHandoffReview("size", { ...initial, size: "11" }, initial, true), false);
  assert.equal(needsHandoffReview("size", { ...initial, size: "18" }, initial, false), true);
});

test("a preset workspace can resume itself or keep older and cart-edit drafts separate", () => {
  const tab = storage();
  const base = { owner: "account-" + "1".repeat(64), templateId: ring.templateId };
  const first = { ...base, handoff: "a".repeat(64) };
  const next = { ...base, handoff: "b".repeat(64) };
  const workspace = { templateId: ring.templateId, active: initialRingId, rings: [
    { kind: "design", id: initialRingId, templateId: ring.templateId, templateCode: ring.templateCode,
      configuration: initialStudioConfiguration({ ...ring, defaultSize: null }), step: "size" },
  ] };
  assert.equal(writeStudioDraft(tab, first, workspace, 1000), true);
  assert.equal(readStudioDraft(tab, next, 2000).record, undefined);
  assert.equal(readPreviousStudioDraft(tab, next, 2000).record.workspace.rings[0].step, "size");
  assert.equal(writeStudioDraft(tab, next, { ...workspace, rings: [{ ...workspace.rings[0], step: "material" }] }, 3000), true);
  assert.equal(readStudioDraft(tab, first, 4000).record.workspace.rings[0].step, "size");
  assert.equal(readStudioDraft(tab, next, 4000).record.workspace.rings[0].step, "material");
  assert.equal(readStudioDraft(tab, { ...next, owner: "account-" + "2".repeat(64) }, 4000).record, undefined);
  assert.equal(readPreviousStudioDraft(tab, { ...next, draftId: id(99) }, 4000), undefined);
});

test("v1 device draft keeps optional review evidence scoped to its owning account", () => {
  const tab = storage();
  const scope = { owner: "account-" + "1".repeat(64), templateId: ring.templateId, handoff: "a".repeat(64) };
  const config = { ...initialStudioConfiguration(ring), stones: [certified], review: { version: 1, certificates: [1] } };
  const workspace = { templateId: ring.templateId, active: initialRingId, rings: [
    { kind: "design", id: initialRingId, templateId: ring.templateId, templateCode: ring.templateCode, configuration: config, step: "gemstone" },
  ] };
  assert.equal(writeStudioDraft(tab, scope, workspace, 1000), true);
  assert.deepEqual(readStudioDraft(tab, scope, 2000).record.workspace.rings[0].configuration.review, config.review);
  assert.equal(readStudioDraft(tab, { ...scope, owner: "account-" + "2".repeat(64) }, 2000).record, undefined);
  config.review.certificates.push(1);
  assert.equal(writeStudioDraft(tab, scope, workspace, 3000), false);
});
test("sign-in preserves a validated independent preset design and fresh intent", () => {
  const ring = "/design/044cd74f-3d57-46d6-8d6e-08ab9d674b0e?preset=1";
  const design = "ad6095d0-6929-4317-9418-1e00de6275d3";
  const fresh = `${ring}&design=${design}&fresh=1`;
  assert.equal(accountDestination(fresh), fresh);
  assert.equal(accountDestination(`${fresh}&fresh=1`), undefined);
  assert.equal(accountDestination(`${fresh}&design=${design}`), undefined);
  assert.equal(accountDestination(`${ring}&design=default&fresh=1`), undefined);
  assert.equal(accountDestination(`${ring}&fresh=1`), undefined);
});
