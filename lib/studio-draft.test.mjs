import assert from "node:assert/strict";
import test from "node:test";
import { deleteSavedPresetDesign, hasStudioChanges, initialStudioConfiguration, listSavedPresetDesigns, readStudioDraft,
  restoredStudioStones, savedPresetScope, studioConfigurationKey, studioDraftKey, studioDraftLifetime, studioStoneChoices,
  studioWorkspaceKey, writeStudioDraft } from "./catalog/studio-draft.ts";

const templateId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const variantId = "d640d39d-c5d3-472c-9a25-b6119c662fd0";
const second = "1a5acf85-1a26-4746-886a-86907f96208c";
const draftId = "ad6095d0-6929-4317-9418-1e00de6275d3";
const templateCode = "BAR_001_SW";
const now = Date.parse("2026-12-10T09:00:00.000Z");
const ring = { templateId, templateCode, packages: ["NONE", "SOUNDWAVE"], variants: [{ id: variantId, standardSize: 14 }] };
const owner = `account-${"a".repeat(64)}`;
const scope = { owner, templateId };
const baseline = initialStudioConfiguration(ring);

test("new Studio configurations require a Digital Memory opt-in and preserve saved preferences", () => {
  assert.equal(baseline.includeMemory, false);
  assert.equal(initialStudioConfiguration(ring, { memoryEnabled: true }).includeMemory, true);
  assert.equal(initialStudioConfiguration(ring, { memoryEnabled: false }).includeMemory, false);
  assert.equal(initialStudioConfiguration({ ...ring, defaultPackage: "SOUNDWAVE", defaultMemory: true }).includeMemory, true);
  assert.equal(initialStudioConfiguration({ ...ring, defaultMemory: true }).includeMemory, false);
});
const configuration = { ...baseline, size: "14.", styles: { soundwave: "HAIRLINE" } };
const first = { kind: "design", id: "initial-ring", templateId, templateCode, configuration, step: "package" };
const workspace = { templateId, active: first.id, rings: [first] };
const storage = () => {
  const data = new Map();
  return { get length() { return data.size; }, key: (index) => Array.from(data.keys())[index] ?? null,
    getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
};

test("My Designs reopens independent drafts for the same template and only deletes the selected saved version", () => {
  const store = storage();
  const otherOwner = `account-${"b".repeat(64)}`;
  const separate = savedPresetScope(owner, templateId, draftId);
  const other = savedPresetScope(otherOwner, templateId, draftId);
  const handoff = savedPresetScope(owner, templateId, "a".repeat(64));
  const alternate = { ...workspace, rings: [{ ...first, configuration: { ...configuration, size: "18" } }] };
  assert.equal(writeStudioDraft(store, scope, workspace, now), true);
  assert.equal(writeStudioDraft(store, separate, alternate, now + 1), true);
  assert.equal(writeStudioDraft(store, handoff, workspace, now + 2), true);
  assert.equal(writeStudioDraft(store, other, workspace, now + 2), true);
  assert.deepEqual(listSavedPresetDesigns(store, owner, now + 2).map(({ design }) => design), ["default", draftId, "a".repeat(64)]);
  assert.deepEqual(listSavedPresetDesigns(store, otherOwner, now + 2).map(({ design }) => design), [draftId]);
  assert.equal(readStudioDraft(store, separate, now + 2).record.workspace.rings[0].configuration.size, "18");
  assert.equal(deleteSavedPresetDesign(store, separate, now, now + 2), false);
  assert.equal(deleteSavedPresetDesign(store, separate, now + 1, now + 2), true);
  assert.equal(readStudioDraft(store, separate, now + 2).record, undefined);
  assert.equal(readStudioDraft(store, scope, now + 2).record.workspace.rings[0].configuration.size, "14.");
  assert.equal(listSavedPresetDesigns(store, otherOwner, now + 2).length, 1);
});

test("the device draft is versioned, scoped, expiring and can preserve invalid partial selections", () => {
  const store = storage();
  assert.equal(writeStudioDraft(store, scope, { ...workspace, rings: [first, { ...first, id: second, step: "size",
    configuration: { ...configuration, size: "" } }] }, now), true);
  const { record } = readStudioDraft(store, scope, now + 1);
  assert.equal(record.version, 1);
  assert.deepEqual(record.workspace.rings.map(({ id, configuration: config }) => [id, config.size]), [["initial-ring", "14."], [second, ""]]);
  assert.equal(readStudioDraft(store, { ...scope, owner: "guest" }, now).record, undefined);
  assert.equal(readStudioDraft(store, { ...scope, owner: `account-${"b".repeat(64)}` }, now).record, undefined);
  assert.equal(readStudioDraft(store, { ...scope, templateId: second }, now).record, undefined);
  assert.equal(readStudioDraft(store, scope, now + studioDraftLifetime).record, undefined);
  const foreign = { ...record, owner: "guest" };
  store.setItem(studioDraftKey(scope), JSON.stringify(foreign));
  assert.equal(readStudioDraft(store, scope, now).record, undefined);
  store.setItem(studioDraftKey(scope), JSON.stringify({ ...record, version: 900 }));
  assert.equal(readStudioDraft(store, scope, now).record, undefined);
});

test("draft storage rejects private or render assets and reports storage failures", () => {
  const store = storage();
  for (const unexpected of [{ sampleSvg: "<svg/>" }, { modelUrl: "https://example.test/private?signature=secret" },
    { accessToken: "fixture" }, { estimatedPrice: 10 }]) {
    assert.equal(writeStudioDraft(store, scope, { ...workspace, rings: [{ ...first, configuration: { ...configuration, ...unexpected } }] }, now), false);
  }
  const failed = { getItem() { throw new Error("disabled"); }, setItem() { throw new Error("quota"); }, removeItem() {} };
  assert.equal(writeStudioDraft(failed, scope, workspace, now), false);
  assert.equal(readStudioDraft(failed, scope, now).state, "unavailable");
});

test("saving a Preset explicitly preserves its identity and creation time beyond recovery expiry", () => {
  const store = storage();
  const design = savedPresetScope(owner, templateId, draftId);
  const afterRecovery = now + studioDraftLifetime;
  assert.equal(writeStudioDraft(store, design, workspace, now), true);
  assert.equal(writeStudioDraft(store, design, workspace, now + 1, true, true), true);
  assert.equal(writeStudioDraft(store, design, { ...workspace, title: "Second study" }, now + 2), true);
  const record = readStudioDraft(store, design, afterRecovery + 2).record;
  assert.equal(record.savedAt, now + 1);
  assert.equal(record.createdAt, now);
  assert.equal(record.workspace.title, "Second study");
  assert.equal(readStudioDraft(store, { ...design, owner: "guest" }, afterRecovery + 2).record, undefined);
  assert.equal(deleteSavedPresetDesign(store, design, now + 1, afterRecovery + 2), false);
  const cart = { kind: "cart", id: first.id, templateId, templateCode, draftId, configuration };
  assert.equal(writeStudioDraft(store, design, { ...workspace, rings: [cart] }, afterRecovery + 2), true);
  assert.deepEqual(readStudioDraft(store, design, afterRecovery + 2).record.workspace.rings, [cart]);
});

test("configuration dirty is independent of step and quote and edit comparison ignores preview style", () => {
  const defaultWorkspace = { ...workspace, rings: [{ ...first, configuration: baseline, step: "material" }] };
  const nextStep = { ...defaultWorkspace, rings: [{ ...defaultWorkspace.rings[0], step: "ready" }] };
  assert.equal(hasStudioChanges(defaultWorkspace, ring), false);
  assert.equal(hasStudioChanges(nextStep, ring), false);
  assert.notEqual(studioWorkspaceKey(defaultWorkspace), studioWorkspaceKey(nextStep));
  assert.notEqual(studioWorkspaceKey(workspace), studioWorkspaceKey({ ...workspace, title: "New title" }));
  assert.equal(hasStudioChanges(workspace, ring), true);
  assert.equal(hasStudioChanges(workspace, ring, undefined, true), true);
  assert.equal(hasStudioChanges({ ...workspace, rings: [{ ...first, configuration: { ...configuration, size: "14,0" } }] },
    ring, undefined, true), false);
  assert.equal(hasStudioChanges({ ...defaultWorkspace, rings: [defaultWorkspace.rings[0], { ...first, id: second }] }, ring), true);
  assert.equal(studioConfigurationKey({ ...configuration, package: "SOUNDWAVE", includeCare: true }, true) ===
    studioConfigurationKey(configuration, true), false);
});

test("partial receipt updates leave the other ring and clear the record only when both rings are confirmed", () => {
  const store = storage();
  const pointer = { kind: "cart", id: first.id, templateId, templateCode, draftId };
  const pending = { ...first, id: second, checkCart: true };
  const partial = { ...workspace, active: second, rings: [pointer, pending] };
  assert.equal(writeStudioDraft(store, scope, partial, now), true);
  const { record } = readStudioDraft(store, scope, now);
  assert.deepEqual(record.workspace.rings, partial.rings);
  assert.equal(writeStudioDraft(store, scope, { ...partial, rings: [pointer, { ...pointer, id: second, draftId: variantId }] }, now), true);
  assert.equal(readStudioDraft(store, scope, now).record, undefined);
});

test("editing material after the checkout check preserves both saved ring IDs and their order", () => {
  const store = storage();
  const pointer = { kind: "cart", id: first.id, templateId, templateCode, draftId };
  const selected = { ...workspace, active: second, rings: [pointer, { ...pointer, id: second, draftId: variantId }] };
  assert.equal(writeStudioDraft(store, scope, selected, now, true), true);
  assert.deepEqual(readStudioDraft(store, scope, now).record.workspace, selected);
  assert.equal(readStudioDraft(store, { ...scope, owner: "guest" }, now).record, undefined);
});

test("an edit compares against the latest configuration, while preview styles remain local", () => {
  const confirmed = { ...baseline, variantId: second, size: "16" };
  const edited = (snapshot) => ({ ...workspace, editing: { draftId, revision: "2026-12-10T00:00:01.000Z" },
    rings: [{ ...first, configuration: snapshot }] });
  assert.equal(hasStudioChanges(edited(confirmed), ring, undefined, false, confirmed), false);
  assert.equal(hasStudioChanges(edited(baseline), ring, undefined, true, confirmed), true);
  assert.equal(hasStudioChanges(edited({ ...confirmed, size: "16." }), ring, undefined, true, confirmed), true);
  const previewEdit = edited({ ...confirmed, styles: { soundwave: "HAIRLINE" } });
  assert.equal(hasStudioChanges(previewEdit, ring, undefined, true, confirmed), false);
  assert.equal(hasStudioChanges(previewEdit, ring, undefined, false, confirmed), true);
});

test("certified selections recover only identities and recheck a current quote", () => {
  const chosen = [{ slotNumber: 2, optionId: second, certifiedGemstoneId: draftId, priceVersionId: variantId }];
  const stones = restoredStudioStones(chosen);
  assert.equal(stones[0].price, undefined);
  assert.equal(stones[0].certificate, undefined);
  assert.deepEqual(studioStoneChoices(stones), chosen);
  assert.equal(writeStudioDraft(storage(), scope, { ...workspace, rings: [{ ...first, configuration: { ...configuration, stones: [
    chosen[0], { ...chosen[0], slotNumber: 3 },
  ] } }] }, now), false);
});
