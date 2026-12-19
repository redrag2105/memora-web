import test from "node:test";
import assert from "node:assert/strict";
import { atelierCreativeSchema, changeAtelierTopic, creativeRequests, emptyCreative, hasCreativeWork, recordAtelierMessage, restoreCreativeByRing, setAtelierRequestApplied, toggleAtelierInspiration } from "./catalog/atelier-creative-state.ts";
import { initialRingId, studioWorkspace } from "./catalog/studio-draft.ts";
import { checkAtelierQaSubmission } from "./catalog/atelier-conversation-qa.ts";
import { hasOriginalDesignWork, originalDesignWorkKey, saveOriginalDesign } from "./catalog/original-design-draft.ts";

const first = "fa1b655d-eb5c-461c-95bb-791eb64f0a35";
const second = "1fa5e7db-6a7e-47b6-96a0-3094b03bc315";

test("composer text has no pending or applied changes until explicitly recorded", () => {
  const composing = { ...emptyCreative, draft: "Khắc lời nhắn", topic: "engraving", placement: "Inside the band" };
  assert.deepEqual(creativeRequests(composing), { applied: [], pending: [] });
  const recorded = recordAtelierMessage(composing, first);
  assert.equal(recorded.draft, "");
  assert.equal(creativeRequests(recorded).applied.length, 0);
  assert.equal(creativeRequests(recorded).pending[0].placement, "Inside the band");
  const applied = setAtelierRequestApplied(recorded, first, true);
  assert.equal(creativeRequests(applied).applied[0].text, "Khắc lời nhắn");
  assert.equal(applied.confirmedRevision, undefined);
  assert.equal(setAtelierRequestApplied(applied, first, true).applied.length, 1);
  assert.equal(creativeRequests(setAtelierRequestApplied(applied, first, false)).pending.length, 1);
  assert.equal(atelierCreativeSchema.safeParse({ ...recorded, applied: [second] }).success, false);
});

test("old briefs migrate only to the opening ring and remain editable composer input", () => {
  const legacy = { prompt: "Keep my earlier note", topic: "size", customSize: "21" };
  const output = restoreCreativeByRing({ rings: [{ id: initialRingId, kind: "design" }, { id: second, kind: "design" }], creativeBrief: legacy }, initialRingId);
  assert.equal(output[second], undefined);
  assert.equal(output[initialRingId].draft, legacy.prompt);
  assert.equal(output[initialRingId].size, legacy.customSize);
  assert.equal(creativeRequests(output[initialRingId]).applied.length, 0);
  const remaining = { [second]: { ...emptyCreative, draft: "Ring 2" } };
  assert.deepEqual(restoreCreativeByRing({ rings: [{ id: second, kind: "design" }], creativeByRing: remaining }, initialRingId), remaining);
  const ring = { kind: "cart", id: second, draftId: first };
  assert.equal(studioWorkspace.safeParse({ templateId: first, active: second, rings: [ring], creativeByRing: remaining }).success, true);
  assert.equal(studioWorkspace.safeParse({ templateId: first, active: second, rings: [ring], creativeByRing: output }).success, false);
});

test("QA transport supports failure and cancellation before note acceptance", async () => {
  const controller = new AbortController();
  const request = checkAtelierQaSubmission({ id: first, text: "Test note" }, controller.signal);
  controller.abort();
  await assert.rejects(request, { name: "AbortError" });
  await assert.rejects(checkAtelierQaSubmission({ id: first, text: "[QA:fail]" }, new AbortController().signal), /Isolated QA/);
});

test("toggling inspiration preserves the exact prompt and snapshots selected references on send", () => {
  const initial = { ...emptyCreative, draft: "Lưu giữ kỷ niệm\n" + "a".repeat(1150), attachments: [{ id: second, name: "detail.webp" }] };
  let selected = toggleAtelierInspiration(initial, "soft-curves");
  selected = toggleAtelierInspiration(selected, "quiet-geometry");
  assert.equal(selected.draft, initial.draft);
  selected = toggleAtelierInspiration(selected, "soft-curves");
  assert.deepEqual(selected.inspiration, ["quiet-geometry"]);
  const locked = ["https://cdn.memora.style/templates/example/gallery/angle.png"];
  const sent = recordAtelierMessage(selected, first, { id: second, photos: locked });
  assert.deepEqual(sent.attachments, []);
  assert.equal(sent.inspiration, undefined);
  assert.deepEqual(sent.messages[0].attachments, initial.attachments);
  assert.deepEqual(sent.messages[0].inspiration, ["quiet-geometry"]);
  assert.equal(sent.messages[0].presetTemplateId, second);
  assert.deepEqual(sent.messages[0].presetReferences, locked);
  assert.equal(atelierCreativeSchema.safeParse(sent).success, true);
});

test("image-only notes remain references and cannot require a custom quotation", () => {
  const state = recordAtelierMessage({ ...emptyCreative, attachments: [{ id: second, name: "detail.webp" }] }, first);
  assert.equal(state.messages[0].text, "");
  assert.equal(atelierCreativeSchema.safeParse(state).success, true);
  assert.deepEqual(creativeRequests(state), { pending: [], applied: [] });
  assert.equal(setAtelierRequestApplied(state, first, true), state);
});

test("topic changes discard contextual fields and retain typed text without relabeling any saved note", () => {
  const engraving = { ...emptyCreative, topic: "engraving", draft: "Giữ một nét khắc", placement: "Inside the band" };
  const sent = recordAtelierMessage(engraving, first);
  const next = changeAtelierTopic({ ...sent, ...engraving, messages: sent.messages, proposals: sent.proposals }, "other");
  assert.equal(next.draft, engraving.draft);
  assert.equal(next.placement, undefined);
  assert.equal(next.messages[0].topic, "engraving");
  assert.equal(next.messages[0].placement, "Inside the band");
  assert.equal(recordAtelierMessage(next, second).messages[1].placement, undefined);
});

test("empty original drafts and starter-only actions do not create a persisted design", () => {
  const empty = { title: "", material: "", profile: "", gemstone: "", brief: { prompt: "" } };
  const choice = { ...empty, creative: changeAtelierTopic(emptyCreative, "other") };
  assert.equal(hasCreativeWork(choice.creative), false);
  assert.equal(originalDesignWorkKey(choice), originalDesignWorkKey(empty));
  assert.equal(hasOriginalDesignWork(choice), false);
  const records = new Map();
  const storage = { setItem: (key, value) => records.set(key, value), removeItem: (key) => records.delete(key) };
  const owner = "account-" + "a".repeat(64);
  saveOriginalDesign(storage, owner, first, choice);
  assert.equal(records.size, 0);
  saveOriginalDesign(storage, owner, first, { ...empty, title: "First design" });
  assert.equal(records.size, 1);
  saveOriginalDesign(storage, owner, first, empty);
  assert.equal(records.size, 0);
});
