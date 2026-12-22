import assert from "node:assert/strict";
import test from "node:test";
import { emptyAtelierBrief } from "./catalog/atelier-brief.ts";
import { atelierCreativeSchema, emptyCreative, recordAtelierMessage, removeAtelierReference, setAtelierPreference } from "./catalog/atelier-creative-state.ts";
import { confirmShapeReview, emptyShapeConfiguration, initialShapeSession, queueShape, recoverShapeSession, selectedOriginalEngravings, selectOriginalShape, settleShape, shapeAttemptLedgerKey, shapeSessionSchema, updateOriginalShapeConfiguration } from "./catalog/original-shape-session.ts";
import { isShapePrompt, localShapeGuide } from "./catalog/shape-guide.ts";
import { originalShapeGuidance } from "./catalog/original-shape-guidance.ts";
import { readOriginalDesign, saveOriginalDesign } from "./catalog/original-design-draft.ts";

const connector = localShapeGuide.guide;
const uuid = (number) => `11215d08-cea6-4abb-8924-${String(number).padStart(12, "0")}`;
const owner = "account-" + "a".repeat(64);
const design = uuid(1);
const prompt = "Create a tapered, wraparound ring with a koi motif.";
const start = { ...initialShapeSession, review: confirmShapeReview({ text: prompt }, []) };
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

test("local guide recognizes common Vietnamese shapes and asks about a new refinement", () => {
  const fish = connector(fromNote("nhẫn con cá"), false);
  assert.equal(fish.question, "motif");
  const described = connector(fromNote("Nhẫn cá koi quấn quanh, vàng hồng và ngọc lục bảo"), false);
  assert.equal(described.ready, true);
  assert.match(described.prompt, /wraparound/);
  assert.equal(described.preferences.material, "Rose gold");
  assert.equal(described.preferences.stone, "Emerald");
  assert.doesNotMatch(described.prompt, /gold|emerald/);
  const older = fromNote("A rounded sculptural ring.");
  const vague = connector(fromNote("Make it nicer", older), false, { base: prompt, from: 1 });
  assert.equal(vague.ready, false);
  assert.equal(vague.question, "motif");
  const refined = connector(fromNote("Use a braided contour", older), false, { base: prompt, from: 1 });
  assert.equal(refined.ready, true);
  assert.match(refined.prompt, /braided/);
  const novel = connector(fromNote("An open band with a marionette silhouette and a private engraving message."), false);
  assert.equal(novel.ready, true);
  assert.match(novel.privateNote, /marionette/);
  assert.match(novel.prompt, /marionette silhouette/);
  assert.doesNotMatch(novel.prompt, /engraving|private/);
  assert.equal(isShapePrompt("   "), false);
  assert.equal(isShapePrompt("Choose an emerald and engrave a ring"), false);
  assert.equal(isShapePrompt("Tạo nhẫn quấn quanh bằng vàng hồng"), false);
});

test("the guide keeps qualitative form in mixed-language prompts and defers product details", () => {
  const vague = originalShapeGuidance.guide(fromNote("Toi muon nhan con ca"), false).decision;
  assert.equal(vague.status, "NEED_INFO");
  assert.equal(vague.questions[0].attribute, "variation");
  const examples = [
    ["A Betta fish ring with a flowing tail, raised scales and a closed band in rose gold with emeralds in the eyes. Size 12.", /flowing tail|raised scales/i],
    ["Nhẫn con rồng dáng hở, vảy nổi, đuôi uốn cong, vàng hồng, khắc chữ", /vảy nổi|đuôi uốn cong/i],
    ["A ring shaped like a flower with folded petals in platinum.", /folded petals/i],
    ["An original ring with hummingbird wings that interlock in white gold.", /hummingbird wings that interlock/i],
  ];
  for (const [note, feature] of examples) {
    const result = originalShapeGuidance.guide(fromNote(note), false).decision;
    assert.equal(result.status, "READY", note);
    assert.match(result.prompt, feature);
    assert.doesNotMatch(result.prompt, /gold|emerald|size 12|vàng|khắc|platinum/i);
    assert.ok(result.deferred.material);
    assert.equal(isShapePrompt(result.prompt), true);
  }
});

test("a novel ring contour and the customer's own shape direction survive review", () => {
  const note = fromNote("A ring shaped like a folded paper fan with crossed ends in rose gold. Use a diamond.");
  const reviewed = connector(setAtelierPreference(note, "motif", {
    status: "confirmed", value: "Angular ridges meeting at an off-center opening",
  }), false);
  assert.equal(reviewed.ready, true);
  assert.match(reviewed.prompt, /folded paper fan with crossed ends/);
  assert.match(reviewed.prompt, /Angular ridges meeting at an off-center opening/);
  assert.doesNotMatch(reviewed.prompt, /rose gold|diamond/i);
  assert.equal(isShapePrompt(reviewed.prompt), true);
  assert.equal(reviewed.preferences.material, "Rose gold");
  assert.equal(reviewed.preferences.stone, "Diamond");
});

test("removing a reference-only note still leaves a valid, reviewable private brief", () => {
  const item = { id: uuid(9), name: "reference.png" };
  const note = fromNote("", { ...emptyCreative, attachments: [item] });
  const changed = fromNote("A sculptural ring with a braided outline.", note);
  const remaining = removeAtelierReference(changed, item.id);
  assert.equal(atelierCreativeSchema.safeParse(remaining).success, true);
  assert.equal(remaining.messages.length, 1);
  assert.match(remaining.messages[0].text, /braided/);
  assert.equal(confirmShapeReview({ text: "Create a ring from the chosen outline from the visual reference." }, []), undefined);
});

test("explicit confirmation is bound to references and parent, including older reviews", () => {
  const parentLedger = queueShape(start, design, uuid(2), []);
  const completed = settleShape(parentLedger, design, returned(parentLedger));
  const reference = uuid(40);
  const review = confirmShapeReview({ text: prompt, parentId: uuid(2) }, [reference]);
  assert.ok(queueShape({ ...completed, review }, design, uuid(4), [reference]));
  assert.equal(queueShape({ ...completed, review }, design, uuid(4), []), undefined);
  assert.equal(queueShape({ ...completed, review: { ...review, parentId: undefined } }, design, uuid(4), [reference]), undefined);
  assert.equal(queueShape({ ...completed, review: { text: prompt, confirmed: prompt } }, design, uuid(4), []), undefined);
  assert.equal(confirmShapeReview({ text: "   " }, []), undefined);
});

test("Original engraving intent preserves legacy values and independent service choices", () => {
  assert.equal(selectedOriginalEngravings(emptyShapeConfiguration), undefined);
  assert.deepEqual(selectedOriginalEngravings({ ...emptyShapeConfiguration, engraving: "SOUNDWAVE" }), ["SOUNDWAVE"]);
  assert.deepEqual(selectedOriginalEngravings({ ...emptyShapeConfiguration, engraving: "NONE" }), []);
  assert.deepEqual(selectedOriginalEngravings({ ...emptyShapeConfiguration, engraving: "SOUNDWAVE", personalization: ["TEXT", "FINGERPRINT"] }),
    ["TEXT", "FINGERPRINT"]);
});

test("configuration edits build on the latest selection and invalidate review only on a valid revision edit", () => {
  const revisionId = uuid(2);
  const started = queueShape(start, design, revisionId, []);
  const selected = selectOriginalShape(settleShape(started, design, returned(started)), revisionId);
  const reviewed = { ...selected, reviewedId: revisionId };
  assert.equal(updateOriginalShapeConfiguration(reviewed, uuid(3), (current) => ({ ...current, metal: "rose" })), reviewed);
  assert.equal(updateOriginalShapeConfiguration(reviewed, revisionId, (current) => ({ ...current, metal: "bronze" })), reviewed);
  const metal = updateOriginalShapeConfiguration(reviewed, revisionId, (current) => ({ ...current, metal: "rose", gemstoneChoice: "none" }));
  const size = updateOriginalShapeConfiguration(metal, revisionId, (current) => ({ ...current, size: "12" }));
  assert.equal(size.reviewedId, undefined);
  assert.deepEqual(size.configurations[revisionId], { ...emptyShapeConfiguration, metal: "rose", gemstoneChoice: "none", size: "12",
    sizeReference: { system: "MEMORA_VN", chart: "memora-vn-v1" } });
  assert.equal(size.attempts, reviewed.attempts);
  assert.equal(shapeSessionSchema.safeParse(size).success, true);
});

test("the Original draft cursor restores a step only for the selected revision", () => {
  const id = uuid(2);
  const pending = queueShape(start, design, id, []);
  const selected = { ...settleShape(pending, design, returned(pending)), selectedId: id };
  assert.equal(shapeSessionSchema.safeParse(selected).success, true);
  const configurationCursor = { revisionId: id, step: "size", showShapeStudy: true };
  const stored = new Map();
  const storage = { setItem: (key, value) => stored.set(key, value), getItem: (key) => stored.get(key) };
  saveOriginalDesign(storage, owner, design, {
    title: "", profile: "", material: "", gemstone: "", brief: emptyAtelierBrief,
    shapeSession: { ...selected, configurationCursor },
  });
  assert.deepEqual(readOriginalDesign(storage, owner, design).draft.shapeSession.configurationCursor, configurationCursor);
  assert.equal(shapeSessionSchema.safeParse({
    ...selected, configurationCursor: { revisionId: uuid(3), step: "size" },
  }).success, false);
});

test("explicit revision selection carries preferences without copying geometry or review", () => {
  const first = uuid(2);
  const second = uuid(3);
  const pending = queueShape(start, design, first, []);
  const one = settleShape(pending, design, returned(pending));
  const retry = queueShape(one, design, second, []);
  const two = settleShape(retry, design, returned(retry));
  assert.equal(selectOriginalShape(retry, second), retry);
  const existingPlacement = { id: uuid(4) };
  const current = { ...two, selectedId: first, reviewedId: first,
    candidateId: second,
    configurations: { [first]: { metal: "rose", size: "12", personalization: ["SOUNDWAVE"], placements: [existingPlacement] } } };
  const next = selectOriginalShape(current, second);
  assert.deepEqual(next.configurationCursor, { revisionId: second, step: "material" });
  assert.equal(next.reviewedId, undefined);
  assert.equal(next.candidateId, undefined);
  assert.equal(next.attempts, current.attempts);
  assert.deepEqual(next.configurations[first].placements, [existingPlacement]);
  assert.deepEqual(next.configurations[second], {
    metal: "rose", materialCompatibility: "pending", size: "12", personalization: ["SOUNDWAVE"], engraving: undefined, placements: [],
  });
  assert.equal(selectOriginalShape(next, first).configurations[first], current.configurations[first]);
});

test("a failed remote attempt can be retried after comparing its saved ledger", () => {
  const pending = queueShape(start, design, uuid(2), [], "meshy");
  const failed = settleShape(pending, design, { ...pending.attempts[0], status: "failed", failureNote: "Provider unavailable." });
  assert.equal(shapeAttemptLedgerKey(failed), shapeAttemptLedgerKey(shapeSessionSchema.parse(JSON.parse(JSON.stringify(failed)))));
  assert.notEqual(shapeAttemptLedgerKey(failed), shapeAttemptLedgerKey(pending));
  assert.ok(queueShape(failed, design, uuid(3), [], "meshy"));
});

test("only reviewed text can start a job and only the matching pending job can settle", () => {
  assert.equal(queueShape({ ...start, review: { text: prompt } }, design, uuid(2), []), undefined);
  assert.equal(queueShape({ ...start, review: { ...start.review, text: prompt + " Use soft curves." } }, design, uuid(2), []), undefined);
  assert.equal(queueShape({ ...start, review: { ...start.review, parentId: uuid(10) } }, design, uuid(2), []), undefined);
  const pending = queueShape({ ...start, review: confirmShapeReview({ text: prompt }, [uuid(40)]) }, design, uuid(2), [uuid(40)]);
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
  const next = queueShape({ ...selected, review: confirmShapeReview({ text: prompt, parentId: uuid(2) }, []) }, design, uuid(3), []);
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
