import assert from "node:assert/strict";
import test from "node:test";
import { shapeGuidanceResult, readApprovedStudyViews } from "./catalog/studio-provider-contract.ts";
import { fixtureShapeGuidance } from "./catalog/original-shape-guidance.ts";

test("the typed guidance fixture scopes retryable errors to the requesting turn and honors cancellation", async () => {
  const provider = fixtureShapeGuidance({ status: "error", turnId: "fixture", message: "Guidance unavailable", retryable: true });
  const request = { ownerScope: "qa-owner", designId: "design", turnId: "current-turn", locale: "vi", shapeNote: "Nhẫn dáng hở", answers: [], references: [] };
  const controller = new AbortController();
  assert.deepEqual(await provider.guide(request, controller.signal), {
    status: "error", turnId: "current-turn", message: "Guidance unavailable", retryable: true,
  });
  controller.abort();
  await assert.rejects(provider.guide(request, controller.signal), { name: "AbortError" });
});

test("the proposed shape-only prompt is validated separately from deferred configuration", () => {
  const ready = { status: "READY", turnId: "turn-1", reply: "Direction prête",
    prompt: "A flowing koi ring with a tapered outline.", deferred: { material: "Rose Gold", finish: "Hammered", personalizationMentioned: true } };
  assert.equal(shapeGuidanceResult.safeParse(ready).success, true);
  assert.equal(shapeGuidanceResult.safeParse({ ...ready, prompt: "Form a ring in rose gold, set with emeralds." }).success, false);
  assert.equal(shapeGuidanceResult.safeParse({ ...ready, deferred: { rawEngraving: "Private content" } }).success, false);
  const clarification = { status: "NEED_INFO", turnId: "turn-2", reply: "Bạn thích dáng nhẫn nào?",
    deferred: {}, questions: [{ id: "curve", attribute: "silhouette", text: "Describe the outline.", suggested: [], acceptsCustom: true }] };
  assert.equal(shapeGuidanceResult.safeParse(clarification).success, true);
  assert.equal(shapeGuidanceResult.safeParse({ ...clarification, questions: [] }).success, false);
});

test("multi-view approval requires the current prompt, exact order, front image and versions", () => {
  const front = { id: "front-a", kind: "view", view: "front", version: "v1" };
  const side = { id: "side-a", kind: "view", view: "left", version: "v1" };
  const views = [front, side];
  const submitted = { approvalId: "approval-a", front: front.id, promptRevision: "prompt-v1", media: views };
  const policy = { minimum: 2, maximum: 3 };
  assert.deepEqual(readApprovedStudyViews(submitted, policy, submitted.promptRevision, views), submitted);
  assert.equal(readApprovedStudyViews(submitted, { minimum: 3, maximum: 5 }, submitted.promptRevision, views), undefined);
  assert.equal(readApprovedStudyViews(submitted, policy, "prompt-v2", views), undefined);
  assert.equal(readApprovedStudyViews(submitted, policy, submitted.promptRevision, [front, { ...side, version: "v2" }]), undefined);
  assert.equal(readApprovedStudyViews(submitted, policy, submitted.promptRevision, [front, side, { ...side, version: "v2" }]), undefined);
  assert.equal(readApprovedStudyViews({ ...submitted, media: [side, front] }, policy, submitted.promptRevision, views), undefined);
  assert.equal(readApprovedStudyViews({ ...submitted, media: [front, front] }, policy, submitted.promptRevision, views), undefined);
});
