import assert from "node:assert/strict";
import test from "node:test";
import { emptyAtelierBrief } from "./catalog/atelier-brief.ts";
import { emptyCreative, recordAtelierMessage, setAtelierPreference } from "./catalog/atelier-creative-state.ts";
import { emptyShapeConfiguration, initialShapeSession, queueShape, recoverShapeSession, settleShape, shapeSessionSchema } from "./catalog/original-shape-session.ts";
import { isShapePrompt, localShapeGuide } from "./catalog/shape-guide.ts";
import { readOriginalDesign, saveOriginalDesign } from "./catalog/original-design-draft.ts";

const connector = localShapeGuide.guide;
const uuid = (number) => `11215d08-cea6-4abb-8924-${String(number).padStart(12, "0")}`;
const owner = "account-" + "a".repeat(64);
const design = uuid(1);
const prompt = "Create a tapered, wraparound ring with a koi motif.";
const start = { ...initialShapeSession, review: { text: prompt, confirmed: prompt } };
const fromNote = (text, creative = emptyCreative) =>
  recordAtelierMessage({ ...creative, draft: text }, uuid(creative.messages.length + 30));
const returned = (ledger) => ({ ...ledger.attempts.at(-1), status: "succeeded", artifact: { kind: "fixture-glb", fixture: "band" } });

test("the local guide separates shape readiness, references and other preferences", () => {
  assert.equal(connector(fromNote("A fish ring"), false).question, "motif");
  assert.equal(connector(emptyCreative, true).question, "style");
  const first = fromNote("A wraparound koi fish ring with emerald eyes in rose gold. Size 12. Inscribe Sam.");
  const detail = connector(fromNote("Or white gold. Text me at 0123456789.", first), false);
  assert.equal(detail.ready, true);
  assert.equal(detail.question, undefined);
  assert.match(detail.prompt, /koi fish/);
  assert.match(detail.prompt, /sculptural surfaces at the eyes/);
  assert.equal(detail.preferences.material, "Rose gold / White gold");
  assert.equal(detail.preferences.stone, "Emerald");
  assert.equal(detail.preferences.size, "Size 12");
  assert.doesNotMatch(detail.prompt, /emerald|rose gold|12|Sam/i);
  assert.equal(isShapePrompt(detail.prompt), true);
  assert.equal(isShapePrompt(prompt + " Include her fingerprint."), false);
  assert.equal(isShapePrompt(prompt + " Cast it in rose gold and add a setting."), false);
  const attachment = { id: uuid(3), name: "my-reference.webp" };
  const reference = fromNote("", { ...emptyCreative, attachments: [attachment] });
  assert.equal(connector(reference, false).ready, false);
  const approved = setAtelierPreference(reference, "motif", { status: "confirmed", value: "Reference outline" });
  const referenceGuide = connector(approved, false);
  assert.deepEqual(referenceGuide.references, [attachment]);
  assert.match(referenceGuide.prompt, /visual reference/);
  assert.doesNotMatch(referenceGuide.prompt, /my-reference/);
  const other = connector(setAtelierPreference(emptyCreative, "motif", { status: "confirmed", value: "Twin arc" }), false);
  assert.equal(other.ready && isShapePrompt(other.prompt), true);
});

test("only reviewed text can start a job and only the matching pending job can settle", () => {
  assert.equal(queueShape({ ...start, review: { text: prompt } }, design, uuid(2), []), undefined);
  assert.equal(queueShape({ ...start, review: { ...start.review, text: prompt + " Use soft curves." } }, design, uuid(2), []), undefined);
  assert.equal(queueShape({ ...start, review: { ...start.review, parentId: uuid(10) } }, design, uuid(2), []), undefined);
  const pending = queueShape(start, design, uuid(2), [uuid(40)]);
  assert.equal(queueShape(pending, design, uuid(3), []), undefined);
  const result = returned(pending);
  for (const modified of [{ designId: uuid(4) }, { id: uuid(4) }, { parentId: uuid(4) }, { prompt: prompt + " Additional detail." }, { referenceIds: [] }]) {
    assert.equal(settleShape(pending, design, { ...result, ...modified }), pending);
  }
  const settled = settleShape(pending, design, result);
  assert.equal(settled.selectedId, undefined);
  assert.equal(settleShape(settled, design, result), settled);
  assert.equal(shapeSessionSchema.safeParse(settled).success, true);
});

test("failure, interrupted recovery and retry retain the selected revision and enforce the three-attempt ledger", () => {
  const pending = queueShape(start, design, uuid(2), []);
  const selected = { ...settleShape(pending, design, returned(pending)), selectedId: uuid(2),
    configurations: { [uuid(2)]: { ...emptyShapeConfiguration, size: "12", metal: "rose" } } };
  const next = queueShape({ ...selected, review: { ...start.review, parentId: uuid(2) } }, design, uuid(3), []);
  const failed = settleShape(next, design, { ...next.attempts.at(-1), status: "failed" });
  const third = queueShape(failed, design, uuid(4), []);
  const restored = recoverShapeSession(third);
  assert.deepEqual(restored.attempts.map(({ status }) => status), ["succeeded", "failed", "cancelled"]);
  assert.equal(restored.selectedId, uuid(2));
  assert.deepEqual(restored.configurations, selected.configurations);
  assert.equal(settleShape(restored, design, returned(third)), restored);
  assert.equal(queueShape(restored, design, uuid(5), []), undefined);
  assert.equal(shapeSessionSchema.safeParse(restored).success, true);
  assert.equal(shapeSessionSchema.safeParse({ ...restored, selectedId: uuid(3) }).success, false);
  assert.equal(shapeSessionSchema.safeParse({ ...restored, configurations: { [uuid(3)]: emptyShapeConfiguration } }).success, false);
});

test("the owner-scoped v1 draft keeps legacy data and validates ledger design binding", () => {
  const store = new Map();
  const storage = { getItem: (key) => store.get(key), setItem: (key, value) => store.set(key, value) };
  const legacy = { title: "Archived brief", profile: "Quiet curves", material: "Rose gold", gemstone: "",
    brief: emptyAtelierBrief, creative: fromNote("A quiet curve."), previews: { revisions: [] } };
  saveOriginalDesign(storage, owner, design, legacy);
  const original = readOriginalDesign(storage, owner, design);
  assert.deepEqual(JSON.parse(JSON.stringify(original.draft)), JSON.parse(JSON.stringify(legacy)));
  const pending = queueShape(start, design, uuid(2), []);
  saveOriginalDesign(storage, owner, design, { ...original.draft, shapeSession: pending });
  assert.equal(readOriginalDesign(storage, owner, design).draft.previews.revisions.length, 0);
  assert.equal(readOriginalDesign(storage, "account-" + "b".repeat(64), design), undefined);
  assert.throws(() => saveOriginalDesign(storage, owner, uuid(3), { ...original.draft, shapeSession: pending }));
});
