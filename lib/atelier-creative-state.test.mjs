import test from "node:test";
import assert from "node:assert/strict";
import { atelierCreativeSchema, creativeRequests, emptyCreative, recordAtelierMessage, restoreCreativeByRing, setAtelierRequestApplied } from "./catalog/atelier-creative-state.ts";
import { initialRingId, studioWorkspace } from "./catalog/studio-draft.ts";
import { checkAtelierQaSubmission } from "./catalog/atelier-conversation-qa.ts";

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
