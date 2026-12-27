import test from "node:test";
import assert from "node:assert/strict";
import { atelierCreativeSchema, changeAtelierTopic, creativeRequests, presetDesignRequests, emptyCreative, hasCreativeWork, recordAtelierMessage, retainPresetRequests, revisePresetRequest, restoreCreativeByRing, setAtelierPreference, setAtelierPreferenceDraft, setAtelierRequestApplied, toggleAtelierInspiration } from "./catalog/atelier-creative-state.ts";
import { preferenceNote, readAtelierGuidance, readOriginalDirection } from "./catalog/atelier-guidance.ts";
import { finishPreview, originalPreviewSchema } from "./catalog/original-design-preview.ts";
import { initialRingId, studioWorkspace } from "./catalog/studio-draft.ts";
import { checkAtelierQaSubmission } from "./catalog/atelier-conversation-qa.ts";
import { hasOriginalDesignWork, originalDesignWorkKey, saveOriginalDesign } from "./catalog/original-design-draft.ts";

const first = "fa1b655d-eb5c-461c-95bb-791eb64f0a35";
const second = "1fa5e7db-6a7e-47b6-96a0-3094b03bc315";

test("out-of-catalog size requests classify the design only after explicit conversion", () => {
  const legacy = setAtelierRequestApplied(recordAtelierMessage({ ...emptyCreative, draft: "Size 12", topic: "size" }, first), first, true);
  const draft = recordAtelierMessage({ ...legacy, draft: "A blank for size 30", topic: "size" }, second,
    { id: first, photos: [], change: { scope: "size", variantId: first } });
  assert.deepEqual(presetDesignRequests(draft).applied, []);
  const converted = atelierCreativeSchema.parse(setAtelierRequestApplied(draft, second, true));
  assert.deepEqual(presetDesignRequests(converted).applied.map(({ id }) => id), [second]);
  const reverted = atelierCreativeSchema.parse({ ...converted, applied: [], retainedPreset: [second] });
  assert.deepEqual(presetDesignRequests(reverted), { applied: [], pending: [] });
  assert.equal(reverted.messages[1].presetChange.variantId, first);
});

test("editing and removing individual requests preserves source references and reclassifies only after the last request", () => {
  const preset = { id: first, photos: [], change: { scope: "size", variantId: second } };
  const one = setAtelierRequestApplied(recordAtelierMessage({ ...emptyCreative, draft: "Longer band", topic: "shape" }, first), first, true);
  const two = setAtelierRequestApplied(recordAtelierMessage({ ...one, draft: "Size 30", topic: "size" }, second, preset), second, true);
  const edited = atelierCreativeSchema.parse(revisePresetRequest(two, second, "Size 31"));
  assert.deepEqual(presetDesignRequests(edited).applied.map(({ id, text }) => [id, text]), [[first, "Longer band"], [second, "Size 31"]]);
  assert.equal(edited.messages[1].presetChange.variantId, second);
  const removed = atelierCreativeSchema.parse(retainPresetRequests(edited, [second]));
  assert.deepEqual(presetDesignRequests(removed).applied.map(({ id }) => id), [first]);
  const reverted = atelierCreativeSchema.parse(retainPresetRequests(removed, [first]));
  assert.deepEqual(presetDesignRequests(reverted), { applied: [], pending: [] });
  assert.equal(reverted.messages.length, 2);
  assert.equal(revisePresetRequest(reverted, second, "Size 32"), reverted);
});

test("rewording an engraving request clears its previous structured placement without creating a new note", () => {
  const request = recordAtelierMessage({ ...emptyCreative, draft: "An inscription inside the band",
    topic: "engraving", placement: "Inside the band" }, first, { id: second, photos: [] });
  const active = setAtelierRequestApplied(request, first, true);
  assert.equal(revisePresetRequest(active, first, "An inscription inside the band"), active);
  const updated = atelierCreativeSchema.parse(revisePresetRequest(active, first, "A different inscription"));
  assert.equal(updated.messages.length, 1);
  assert.equal(updated.messages[0].placement, undefined);
  assert.equal(updated.messages[0].presetTemplateId, second);
  assert.deepEqual(updated.applied, [first]);
});

test("Original starts with emotional guidance, skips supplied details and resolves metal conflicts explicitly", () => {
  assert.equal(readOriginalDirection(emptyCreative, [], true).question, "style");
  const details = recordAtelierMessage({ ...emptyCreative, draft: "A minimal moon motif in yellow gold with no stones." }, first);
  assert.equal(readOriginalDirection(details, [], false).question, undefined);
  assert.equal(readOriginalDirection(details, [], false).ready, true);
  const conflicting = recordAtelierMessage({ ...details, draft: "Use rose gold." }, second);
  assert.equal(readOriginalDirection(conflicting, [], false).question, "material");
  assert.equal(readOriginalDirection(conflicting, [], false).ready, false);
  const resolved = setAtelierPreference(conflicting, "material", { status: "confirmed", value: "Rose gold" });
  assert.equal(readOriginalDirection(resolved, [], false).ready, true);
  const vague = recordAtelierMessage({ ...emptyCreative, draft: "An everyday ring." }, first);
  const undecided = setAtelierPreference(setAtelierPreference(vague, "style", { status: "undecided" }), "motif", { status: "undecided" });
  assert.equal(readOriginalDirection(undecided, [], false).ready, false);
});

test("preview results bind design, pending job and exact selected parent without replacing the parent", () => {
  const designId = "b1ba103e-c3d3-4772-9f17-d6408258624b";
  const brief = { creative: emptyCreative, legacy: {} };
  const artifact = { kind: "demo-image", id: "atelier-sketch" };
  const empty = { revisions: [] };
  const root = { designId, id: first, brief };
  const child = { designId, id: second, parentId: first, brief };
  const result = (job) => ({ ...job, status: "succeeded", artifact });
  assert.equal(finishPreview(empty, root, result(root), second), empty);
  const one = finishPreview(empty, root, result(root), designId);
  assert.equal(finishPreview(one, child, result(root), designId), one);
  assert.equal(finishPreview(empty, child, result(child), designId), empty);
  const two = finishPreview(one, child, result(child), designId);
  assert.equal(two.selectedId, second);
  assert.deepEqual(two.revisions[0], result(root));
  assert.equal(originalPreviewSchema.safeParse(two).success, true);
  assert.equal(originalPreviewSchema.safeParse({ ...two, revisions: [...two.revisions].reverse() }).success, false);
});

test("a preset note snapshots its canonical reference URLs and local configuration revision", () => {
  const photos = ["https://example.invalid/first.webp"];
  const preset = { id: first, photos, revision: '["White gold","12"]' };
  const state = recordAtelierMessage({ ...emptyCreative, draft: "A softer edge" }, second, preset);
  photos[0] = "https://example.invalid/other.webp";
  preset.revision = '["Yellow gold","13"]';
  assert.equal(state.messages[0].presetTemplateId, first);
  assert.deepEqual(state.messages[0].presetReferences, ["https://example.invalid/first.webp"]);
  assert.equal(state.messages[0].presetRevision, '["White gold","12"]');
});

test("original guidance skips information already supplied and accepts revisions", () => {
  const vague = recordAtelierMessage({ ...emptyCreative, draft: "Something meaningful to wear every day." }, first);
  assert.equal(readAtelierGuidance(vague, "CREATE_FROM_SCRATCH").question, "motif");
  const described = recordAtelierMessage({ ...vague,
    draft: "Use a crescent moon motif and a minimal style. White gold with no stones. Inscribe our anniversary date. Size 12." }, second);
  assert.equal(readAtelierGuidance(described, "CREATE_FROM_SCRATCH").step, "Brief");
  assert.equal(preferenceNote(described, "stone"), "White gold with no stones.");
  const undecided = setAtelierPreference(vague, "motif", { status: "undecided" });
  assert.equal(readAtelierGuidance(undecided, "CREATE_FROM_SCRATCH").question, "style");
  const revised = setAtelierPreference({ ...undecided, confirmedRevision: { id: second, confirmedAt: "2026-12-20T03:00:00Z" } },
    "motif", { status: "confirmed", value: "A folded ribbon" });
  assert.equal(revised.confirmedRevision, undefined);
  assert.equal(atelierCreativeSchema.parse(revised).preferences.motif.value, "A folded ribbon");
});

test("a distinct design asks for a choice without mutating the existing preset notes", () => {
  const state = recordAtelierMessage({ ...emptyCreative, draft: "Turn this ring into an entirely new pendant." }, first);
  assert.equal(readAtelierGuidance(state, "PRESET_REFINEMENT").breaksPreset, true);
  assert.equal(readAtelierGuidance(state, "CREATE_FROM_SCRATCH").breaksPreset, false);
  const next = recordAtelierMessage({ ...state, draft: "A softer finish." }, second);
  assert.equal(readAtelierGuidance(next, "PRESET_REFINEMENT").outsidePreset[0].id, first);
  assert.equal(readAtelierGuidance({ ...state, retainedPreset: [first] }, "PRESET_REFINEMENT").breaksPreset, false);
  assert.equal(creativeRequests(state).applied.length, 0);
});

test("an unconfirmed preference is recoverable without advancing the brief", () => {
  const draft = setAtelierPreferenceDraft(emptyCreative, "motif", "An olive branch");
  assert.equal(hasCreativeWork(draft), true);
  assert.equal(atelierCreativeSchema.parse(draft).preferenceDrafts.motif, "An olive branch");
  assert.equal(readAtelierGuidance(draft, "CREATE_FROM_SCRATCH").covered.length, 0);
  assert.equal(setAtelierPreference(draft, "motif", { status: "undecided" }).preferenceDrafts, undefined);
});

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
  const storage = { getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value), removeItem: (key) => records.delete(key) };
  const owner = "account-" + "a".repeat(64);
  saveOriginalDesign(storage, owner, first, choice);
  assert.equal(records.size, 0);
  saveOriginalDesign(storage, owner, first, { ...empty, title: "First design" });
  assert.equal(records.size, 1);
  saveOriginalDesign(storage, owner, first, empty);
  assert.equal(records.size, 0);
});
