import assert from "node:assert/strict";
import test from "node:test";
import { designPageNumbers, designResultsPage, partitionDesignResults, searchableDesignText } from "./catalog/design-library-results.ts";
import { emptyCreative, recordAtelierMessage, retainPresetRequests, setAtelierRequestApplied } from "./catalog/atelier-creative-state.ts";
import { deleteDeviceDesign, designInScope, designLifecycle, designOrderHref, deviceDesignPresentation,
  duplicateDeviceDesign, readDeviceDesignLibrary, renameDeviceDesign } from "./catalog/design-library.ts";
import { saveOriginalDesign } from "./catalog/original-design-draft.ts";
import { initialRingId, savedPresetScope, studioDraftLifetime, writeStudioDraft } from "./catalog/studio-draft.ts";

const owner = `account-${"a".repeat(64)}`;
const otherOwner = `account-${"b".repeat(64)}`;
const ids = Array.from({ length: 8 }, (_, i) => `20000000-0000-4000-8000-00000000000${i}`);
const [original, duplicate, template, variant, note, orderId, ringId, cartId] = ids;
const time = Date.now() - 1000;
const draft = { title: "", profile: "", material: "", gemstone: "", brief: { prompt: "" } };
const configuration = { variantId: variant, size: "14", stones: [], includeMemory: false, includeCare: false, styles: {} };
const first = { kind: "design", id: initialRingId, templateId: template, templateCode: "BAR_001_SW", step: "size", configuration };
const scope = savedPresetScope(owner, template, "default");
const workspace = { templateId: template, title: "Preset study", active: first.id, rings: [first] };

function memoryStorage() {
  const records = new Map();
  return { get length() { return records.size; }, key: (i) => Array.from(records.keys())[i] ?? null,
    getItem: (key) => records.get(key) ?? null, setItem: (key, value) => records.set(key, value), removeItem: (key) => records.delete(key) };
}

test("library pagination clamps after filtering or deletion and normalizes Vietnamese queries", () => {
  for (const [count, pages, last] of [[0, 1, 0], [1, 1, 1], [8, 1, 8], [9, 2, 1], [35, 5, 3], [100, 13, 4]]) {
    const designs = Array.from({ length: count }, (_, i) => i);
    const result = designResultsPage(designs, 20);
    assert.equal(result.page, pages);
    assert.equal(result.visibleDrafts.length, last);
    assert.equal(designResultsPage(designs).visibleDrafts.length, Math.min(count, 8));
  }
  assert.equal(searchableDesignText("Đá Nhẫn Kỷ Niệm"), "da nhan ky niem");
  assert.equal(designResultsPage(["first match"], 4).page, 1);
  assert.deepEqual(designPageNumbers(5, 13), [1, "gap-4", 4, 5, 6, "gap-13", 13]);
});

test("Original device recovery becomes a saved draft without changing its identity or acquiring commerce evidence", () => {
  const store = memoryStorage();
  saveOriginalDesign(store, owner, original, draft, time);
  assert.deepEqual(readDeviceDesignLibrary(store, owner), []);
  saveOriginalDesign(store, owner, original, { ...draft, title: "River study" }, time + 1);
  const [recovery] = readDeviceDesignLibrary(store, owner);
  assert.deepEqual(deviceDesignPresentation(recovery), { status: "Recovered draft", action: "Resume design" });
  assert.equal(recovery.origin, "From idea");
  assert.equal(recovery.businessType, "Custom");

  saveOriginalDesign(store, owner, original, { ...draft, title: "River study", size: "18" }, time + 2, true);
  const [saved] = readDeviceDesignLibrary(store, owner);
  assert.deepEqual(saved.identity, recovery.identity);
  assert.equal(saved.record.draft.size, "18");
  assert.deepEqual(saved.persistence, { kind: "saved", savedAt: time + 2 });
  assert.deepEqual(deviceDesignPresentation(saved), { status: "Draft", action: "Continue designing" });
  assert.equal(designInScope(saved.lifecycle, "all"), true);
  assert.equal(designInScope(saved.lifecycle, "in-progress"), true);
  assert.equal(designInScope(saved.lifecycle, "ordered"), false);
});

test("attention and normal paging keep unique IDs in their original sorted order", () => {
  const items = Array.from({ length: 12 }, (_, index) => ({ id: String(index), attention: index < 3 }));
  for (const attentionCount of [0, 1, 2, 3, items.length]) {
    const { attention, normal } = partitionDesignResults([...items, { ...items[0], attention: false }],
      ({ id }) => Number(id) < attentionCount);
    assert.deepEqual(attention.map(({ id }) => id), items.slice(0, attentionCount).map(({ id }) => id));
    assert.deepEqual(normal.map(({ id }) => id), items.slice(attentionCount).map(({ id }) => id));
    assert.equal(designResultsPage(normal).visibleDrafts.length, Math.min(8, normal.length));
  }
});

test("Preset classification uses applied requests and keeps option uncertainty separate", () => {
  const store = memoryStorage();
  const confirmedNote = setAtelierRequestApplied(recordAtelierMessage({ ...emptyCreative, topic: "shape", draft: "Widen the band" }, note), note, true);
  const review = { version: 1, sizeUnverified: true, certificates: [] };
  const withReview = { ...workspace, rings: [{ ...first, configuration: { ...configuration, review } }] };
  assert.equal(writeStudioDraft(store, scope, withReview, time, true, true), true);
  const [preset] = readDeviceDesignLibrary(store, owner);
  assert.equal(preset.businessType, "Preset");
  assert.deepEqual(deviceDesignPresentation(preset), { status: "Review options", action: "Review options" });

  assert.equal(writeStudioDraft(store, scope, { ...withReview, creativeByRing: { [first.id]: confirmedNote } }, time + 1), true);
  const [custom] = readDeviceDesignLibrary(store, owner);
  assert.equal(custom.businessType, "Custom");
  assert.equal(custom.origin, "From preset");
  assert.deepEqual(custom.identity, preset.identity);
  assert.equal(custom.lifecycle.activeCommerce, undefined);

  assert.equal(writeStudioDraft(store, scope, { ...withReview, creativeByRing: { [first.id]: retainPresetRequests(confirmedNote, [note]) } }, time + 2), true);
  assert.equal(readDeviceDesignLibrary(store, owner)[0].businessType, "Preset");
});

test("Cart pointers, account switch and deletion never cross the device scope", () => {
  const store = memoryStorage();
  assert.equal(writeStudioDraft(store, scope, { ...workspace, rings: [{ kind: "cart", id: first.id, draftId: cartId }] }, time, true, true), true);
  const [pointer] = readDeviceDesignLibrary(store, owner);
  assert.equal(designInScope(pointer.lifecycle, "all"), true);
  assert.equal(designInScope(pointer.lifecycle, "in-progress"), false);
  assert.equal(pointer.lifecycle.activeCommerce, undefined);
  assert.deepEqual(pointer.lifecycle.orders, []);
  assert.deepEqual(readDeviceDesignLibrary(store, otherOwner), []);
  assert.equal(writeStudioDraft(store, { ...scope, owner: "guest" }, workspace, time, true, true), true);
  assert.deepEqual(readDeviceDesignLibrary(store, "guest"), []);
  assert.equal(deleteDeviceDesign(store, pointer, otherOwner).reason, "rejected");
  assert.equal(deleteDeviceDesign(store, pointer, owner).reason, "rejected");
  assert.equal(writeStudioDraft(store, scope, workspace, time + 1, true), true);
  const [previous] = readDeviceDesignLibrary(store, owner);
  assert.equal(writeStudioDraft(store, scope, workspace, time + 2, true), true);
  assert.equal(deleteDeviceDesign(store, previous, owner).reason, "conflict");
  const [latest] = readDeviceDesignLibrary(store, owner);
  assert.equal(deleteDeviceDesign({ ...store, removeItem: () => {} }, latest, owner).state, "unknown");
  assert.equal(deleteDeviceDesign(store, latest, owner).state, "confirmed");
  assert.deepEqual(readDeviceDesignLibrary(store, owner), []);
});

test("rename retains a device draft's ID and copy creates an independent plain Preset without private data", () => {
  const store = memoryStorage();
  const plain = { ...workspace, rings: [{ ...first, configuration: { ...configuration, package: "NONE" } }] };
  writeStudioDraft(store, scope, plain, time, true, true);
  const [source] = readDeviceDesignLibrary(store, owner);
  assert.equal(renameDeviceDesign(store, source, otherOwner, "Private"), false);
  assert.equal(renameDeviceDesign(store, source, owner, "Đá kỷ niệm"), true);
  assert.equal(renameDeviceDesign(store, source, owner, "Stale"), false);
  const [head] = readDeviceDesignLibrary(store, owner);
  assert.deepEqual(head.identity, source.identity);
  assert.equal(head.record.record.savedAt, time);
  const id = duplicateDeviceDesign(store, head, owner, duplicate);
  assert.equal(id, `preset:${template}:${duplicate}`);
  assert.equal(duplicateDeviceDesign(store, head, owner, duplicate), undefined);
  const copy = readDeviceDesignLibrary(store, owner).find(({ identity }) => identity.key === id);
  assert.deepEqual(copy.record.record.workspace.rings, plain.rings);
  assert.equal(copy.record.record.workspace.title, "Đá kỷ niệm (copy)");
  assert.deepEqual(copy.lifecycle.orders, []);
  assert.equal(duplicateDeviceDesign(store, { ...head, record: { ...head.record, record: { ...head.record.record,
    workspace: { ...plain, rings: [{ ...plain.rings[0], keepsakeDesignId: ringId }] } } } }, owner, ringId), undefined);
});

test("V1 order history remains linked when D has a new local head and membership overlaps", () => {
  const store = memoryStorage();
  const before = time - studioDraftLifetime;
  saveOriginalDesign(store, owner, original, { ...draft, title: "V1" }, before, true);
  const [v1] = readDeviceDesignLibrary(store, owner);
  const orderedV1 = { design: v1.identity, configurationRevision: "v1-fixture", orderId, ringId };
  const links = [orderedV1, { ...orderedV1, design: { ...v1.identity, owner: otherOwner } }];
  saveOriginalDesign(store, owner, original, { ...draft, title: "V2", material: "Silver" }, time, true);
  saveOriginalDesign(store, owner, duplicate, { ...draft, title: "V2", material: "Silver" }, time + 1, true);
  const [copy, head] = readDeviceDesignLibrary(store, owner);
  assert.equal(head.record.draft.title, "V2");
  assert.equal(v1.record.draft.title, "V1");
  assert.deepEqual(head.identity, v1.identity);
  assert.notDeepEqual(head.deviceVersion, v1.deviceVersion);
  assert.equal(deviceDesignPresentation(head).status, "Draft");
  const lifecycle = designLifecycle(head.identity, head.lifecycle, links);
  assert.equal(designInScope(lifecycle, "ordered"), true);
  assert.equal(designInScope(lifecycle, "in-progress"), true);
  assert.deepEqual(lifecycle.orders.map(({ configurationRevision }) => configurationRevision), ["v1-fixture"]);
  assert.equal(designOrderHref(lifecycle.orders[0]), `/orders?order=${orderId}&ring=${ringId}`);
  assert.deepEqual(designLifecycle(copy.identity, copy.lifecycle, links).orders, []);
  assert.equal(designInScope(designLifecycle(head.identity, { archived: true, currentWork: false }, links), "ordered"), true);
  assert.deepEqual(head.lifecycle.orders, []);
});
