import assert from "node:assert/strict";
import test from "node:test";
import { Group, Mesh, MeshBasicMaterial, Quaternion, Ray, Vector3 } from "three";
import { emptyAtelierBrief } from "./catalog/atelier-brief.ts";
import { listOriginalDesigns, readOriginalDesign, saveOriginalDesign } from "./catalog/original-design-draft.ts";
import { activeOriginalEngravingPlacements, chooseOriginalEngravings, originalEngravingText, originalMaterialAppearance, selectOriginalShape, shapeGeometry, shapeSessionSchema, updateOriginalShapeConfiguration } from "./catalog/original-shape-session.ts";
import { originalPersonalization } from "./catalog/original-personalization.ts";
import { readPlacements, serializePlacements } from "./design-geometry/custom-placement.ts";
import { fixtureBodyName, fixtureGeometry } from "./design-geometry/fixture-models.ts";
import { planPlacement, revalidatePlacements } from "./design-geometry/placement-operations.ts";
import { planEngraving } from "./design-geometry/engraving-operations.ts";
import { resolveDesignPreview } from "./design-geometry/resolved-design-preview.ts";
import { buildRingSurface, reanchorPlacement } from "./design-geometry/ring-surface.ts";
import { validateSurfaceFootprint } from "./design-geometry/surface-collisions.ts";
import { readSurfacePlacements, serializeSurfacePlacements, surfaceChoices, surfaceEngravingReadiness, surfaceEngravingSchema, surfaceSnapshotByteLimit,
  undoSurfaceEdit } from "./design-geometry/surface-placements.ts";

const uuid = number => `11215d08-cea6-4abb-8924-${String(number).padStart(12, "0")}`;
const owner = "account-" + "a".repeat(64);
const otherOwner = "account-" + "b".repeat(64);
const draftId = uuid(1);
const fixture = { id: uuid(2), designId: draftId, prompt: "A tapered wraparound band.", referenceIds: [],
  status: "succeeded", artifact: { kind: "fixture-glb", fixture: "band" } };
const generated = { ...fixture, id: uuid(3), parentId: fixture.id, engine: "meshy",
  artifact: { kind: "generated-glb", assetId: uuid(3), version: 1, meshCount: 1 } };
const revision = shapeGeometry(fixture);
const generatedRevision = shapeGeometry(generated);
const config = { metal: "yellow", size: "12", engraving: "FINGERPRINT", placements: [] };
const session = { attempts: [fixture, generated], selectedId: fixture.id, reviewedId: fixture.id, configurations: { [fixture.id]: config } };
const anchor = { nodePath: [0], nodeName: "Ring", triangle: 1, point: [0, 0, 0], normal: [0, 1, 0], orientation: [0, 0, 0, 1] };
const dims = { unit: "normalized", width: .08, length: .16, depth: .04 };
const stone = { kind: "custom-surface", id: uuid(4), revision, anchor,
  stone: { cut: "oval", label: "Preview sapphire", color: "#6698d5", dimensions: dims, provenance: { kind: "fixture" } },
  setting: "rim", warnings: [], review: "technical-review-required" };
const mark = { kind: "surface-engraving", id: uuid(5), service: "TEXT", revision, anchor, side: "outer", zoneId: "outer-band",
  layoutRevision: "layout-v1", fontId: "serif", artwork: { kind: "sample", ref: "text-example", version: "v1" },
  dimensions: dims, review: "technical-review-required" };
const snapshot = { version: 2, ownerScope: owner, revision, stones: [stone], engravings: [] };
const sourceArtwork = { kind: "source-preview", ownerScope: owner, ref: "render", version: "p1", source: { ref: "source", version: "v1" } };
const storage = () => {
  const items = new Map();
  return { get length() { return items.size; }, key: i => [...items.keys()][i] ?? null, getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value), removeItem: key => items.delete(key) };
};

test("legacy placement fixtures retain V1 and upgrade losslessly when read in the authorized scope", () => {
  const mate = { ...stone, id: uuid(6), pairedWith: stone.id, setting: "prongs" };
  const stones = [{ ...stone, pairedWith: mate.id }, mate];
  const serialized = serializePlacements(revision, stones);
  assert.deepEqual(JSON.parse(serialized), { version: 1, revision, placements: stones });
  assert.deepEqual(readPlacements(serialized, revision), stones);
  const migrated = readSurfacePlacements(serialized, snapshot);
  assert.deepEqual(migrated, { ...snapshot, stones });
  assert.equal(readSurfacePlacements(serialized, { ...snapshot, revision: generatedRevision }), undefined);
  assert.equal(readSurfacePlacements(serialized, { ...snapshot, ownerScope: "" }), undefined);
  assert.equal(readSurfacePlacements(serializeSurfacePlacements(migrated), { ...snapshot, ownerScope: otherOwner }), undefined);
  assert.equal(readSurfacePlacements("invalid", snapshot), undefined);
});

test("mixed V2 serializes independent cuts and dimensions, all settings and multiple engraving placements", () => {
  const stones = ["rim", "prongs", "flush"].map((setting, index) => ({ ...stone, id: uuid(20 + index), setting, stone: {
    ...stone.stone, cut: ["round", "square", "oval"][index], dimensions: { ...dims, width: .06 + .01 * index },
  } }));
  const engravings = [mark, { ...mark, id: uuid(6), layoutRevision: "layout-v2", side: "inner" },
    { ...mark, id: uuid(7), layoutRevision: "layout-v3", service: "SOUNDWAVE", artwork: sourceArtwork }];
  const mixed = { ...snapshot, stones, engravings };
  const encoded = serializeSurfacePlacements(mixed);
  assert.deepEqual(readSurfacePlacements(encoded, snapshot), mixed);
  assert.equal(readSurfacePlacements(encoded, { ...snapshot, revision: { ...revision, assetId: "altered" } }), undefined);
  assert.throws(() => serializePlacements(revision, stones));
  assert.throws(() => serializeSurfacePlacements({ ...mixed, engravings: [mark, mark] }));
  assert.throws(() => serializeSurfacePlacements({ ...mixed, engravings: [mark, { ...mark, id: uuid(19) }] }));
  assert.throws(() => serializeSurfacePlacements({ ...mixed, engravings: [{ ...mark, id: stones[0].id }] }));
  assert.throws(() => serializeSurfacePlacements({ ...mixed, engravings: [{ ...mark, revision: generatedRevision }] }));
  assert.throws(() => serializeSurfacePlacements({ ...mixed, ownerScope: otherOwner }));
  assert.equal(surfaceEngravingSchema.safeParse({ ...mark, artwork: { ...sourceArtwork, ref: "data:image/png;base64,AA" } }).success, false);
  assert.equal(surfaceEngravingSchema.safeParse({ ...mark, artwork: { ...sourceArtwork, rawText: "private" } }).success, false);
});

test("Original v1 drafts restore with and without parity fields and reject stolen or intake-only references", () => {
  const local = storage();
  const now = Date.now();
  const base = { title: "Archived draft", material: "", gemstone: "", profile: "", brief: emptyAtelierBrief };
  const legacy = { ...base, shapeSession: session };
  const key = `memora:studio-draft:${owner}:original:${draftId}`;
  local.setItem(key, JSON.stringify({ version: 1, origin: "CREATE_FROM_SCRATCH", id: draftId, owner, updatedAt: now, draft: legacy }));
  assert.deepEqual(readOriginalDesign(local, owner, draftId, now).draft, legacy);
  const catalogMaterial = { materialId: uuid(8), materialCode: "YG18K", catalogVersion: "catalog-v3", finishId: "satin-v2" };
  const engravingPlacements = [{ ...mark, previewText: "Thương mãi nhé", requestedWidthMm: 2.5 },
    { ...mark, id: uuid(9), layoutRevision: "sound-layout-v1", service: "SOUNDWAVE", artwork: sourceArtwork }];
  const next = updateOriginalShapeConfiguration(session, fixture.id, current => ({
    ...current, catalogMaterial, engravingPlacements, technicalReview: "technical-review-required",
  }));
  const draft = { ...base, shapeSession: next };
  const persisted = JSON.parse(JSON.stringify(draft));
  local.setItem(key, JSON.stringify({ version: 1, origin: "CREATE_FROM_SCRATCH", id: draftId, owner, updatedAt: now, draft: persisted }));
  const migrated = readOriginalDesign(local, owner, draftId, now).draft;
  const migratedConfig = migrated.shapeSession.configurations[fixture.id];
  assert.equal(originalEngravingText(migratedConfig, mark.layoutRevision), "Thương mãi nhé");
  assert.equal(migratedConfig.engravingPlacements[0].previewText, undefined);
  assert.equal(serializeSurfacePlacements({ ...snapshot, engravings: engravingPlacements }).includes("Thương mãi nhé"), false);
  saveOriginalDesign(local, owner, draftId, draft, now);
  assert.deepEqual(readOriginalDesign(local, owner, draftId, now).draft, migrated);
  assert.equal(JSON.parse(local.getItem(key)).version, 1);
  assert.equal(listOriginalDesigns(local, otherOwner).length, 0);
  local.setItem(key.replace(owner, otherOwner), local.getItem(key));
  assert.equal(readOriginalDesign(local, otherOwner, draftId, now), undefined);
  assert.throws(() => saveOriginalDesign(local, otherOwner, draftId, draft, now));
  assert.throws(() => saveOriginalDesign(local, owner, uuid(101), draft, now));
  const fingerprint = { ...engravingPlacements[1], service: "FINGERPRINT" };
  const privateIntake = updateOriginalShapeConfiguration(next, fixture.id, current => ({ ...current, engravingPlacements: [fingerprint] }));
  assert.throws(() => saveOriginalDesign(local, owner, draftId, { ...base, shapeSession: privateIntake }, now));
  assert.deepEqual(readOriginalDesign(local, owner, draftId, now).draft, migrated);
});

test("surface undo restores exact gemstone and service choices without restoring revoked artwork", () => {
  const before = { ...snapshot, choices: { personalization: ["SOUNDWAVE"], soundwaveSourcePlan: "after-deposit" } };
  const after = { ...snapshot, choices: { personalization: [], gemstonePreference: {
    setting: "flush", stone: { ...stone.stone, requestedSizeMm: 1.7 },
  } } };
  const edit = { id: uuid(40), before, after };
  assert.deepEqual(undoSurfaceEdit(after, edit), before);
  assert.equal(undoSurfaceEdit({ ...after, choices: { personalization: ["TEXT"] } }, edit), undefined);
  assert.equal(undoSurfaceEdit({ ...after, ownerScope: otherOwner }, edit), undefined);
  const protectedMark = { ...mark, service: "SOUNDWAVE", artwork: sourceArtwork };
  assert.equal(undoSurfaceEdit(after, { ...edit, before: { ...before, engravings: [protectedMark] } }), undefined);
});

test("an unresolved millimetre preference survives size changes and a new shape without copying anchors", () => {
  const gemstonePreference = { setting: "flush", stone: { ...stone.stone, requestedSizeMm: 2.4 } };
  const withPreference = updateOriginalShapeConfiguration(session, fixture.id, current =>
    ({ ...current, placements: [stone], gemstonePreference }));
  const withNewSize = updateOriginalShapeConfiguration(withPreference, fixture.id, current => ({ ...current, size: "14" }));
  const newRevision = selectOriginalShape(withNewSize, generated.id);
  assert.deepEqual(withNewSize.configurations[fixture.id].gemstonePreference, gemstonePreference);
  assert.deepEqual(newRevision.configurations[generated.id].gemstonePreference, gemstonePreference);
  assert.deepEqual(newRevision.configurations[generated.id].placements, []);
  assert.equal(newRevision.reviewedId, undefined);
});

test("shape switches preserve catalog identity as pending and keep geometry and review scoped to their original revision", () => {
  const geometryEdited = updateOriginalShapeConfiguration(session, fixture.id, current => ({ ...current, engravingPlacements: [mark],
    catalogMaterial: { materialId: uuid(7), materialCode: "YG18K", catalogVersion: "v1", finishId: "v1-satin" },
    technicalReview: "technical-review-required" }));
  assert.equal(geometryEdited.reviewedId, undefined);
  const selected = selectOriginalShape(geometryEdited, generated.id);
  assert.deepEqual(selected.configurations[generated.id], { ...config, personalization: undefined,
    catalogMaterial: geometryEdited.configurations[fixture.id].catalogMaterial, materialCompatibility: "pending" });
  assert.equal(selected.configurations[fixture.id], geometryEdited.configurations[fixture.id]);
  const edit = (delta) => updateOriginalShapeConfiguration(selected, generated.id, current => ({ ...current, ...delta }));
  assert.equal(edit({ engravingPlacements: [mark] }), selected);
  assert.equal(edit({ engravingPlacements: [{ ...mark, revision: { ...generatedRevision, assetId: "wrong" } }] }), selected);
  const sameModel = { ...mark, revision: generatedRevision };
  assert.equal(edit({ engravingPlacements: [{ ...sameModel, dimensions: { ...dims, unit: "mm" } }] }), selected);
  assert.equal(edit({ technicalReview: "approved" }), selected);
  assert.equal(shapeSessionSchema.safeParse(edit({ engravingPlacements: [sameModel] })).success, true);
});

test("surface footprints block mixed, engraving and rotated overlaps while preserving separation across the band", () => {
  const check = (edit, occupied) => validateSurfaceFootprint(revision, edit, occupied);
  assert.deepEqual(check(stone, [mark]), { status: "blocked", reason: "OVERLAP", conflictId: mark.id });
  assert.deepEqual(check(mark, [stone]), { status: "blocked", reason: "OVERLAP", conflictId: stone.id });
  assert.deepEqual(check(mark, [mark]), { status: "clear" });
  const angle = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2).toArray();
  const moved = { ...mark, id: uuid(6), anchor: { ...anchor, point: [.115, 0, 0] } };
  assert.equal(check(mark, [moved]).status, "clear");
  assert.equal(check(mark, [{ ...moved, anchor: { ...moved.anchor, orientation: angle } }]).reason, "OVERLAP");
  const opposite = { ...mark, id: uuid(7), anchor: { ...anchor, point: [0, -.12, 0], normal: [0, -1, 0], orientation: [1, 0, 0, 0] } };
  assert.equal(check(stone, [opposite]).status, "clear");
  assert.equal(check(stone, [{ ...mark, revision: generatedRevision }]).reason, "REVISION_MISMATCH");
  assert.equal(check(stone, [{ ...opposite, anchor: { ...opposite.anchor, orientation: anchor.orientation } }]).reason, "INVALID_INPUT");
});

test("millimetre overlap requires exact calibration and Flush stays unresolved on the live planner", (t) => {
  const mm = { ...mark, dimensions: { unit: "mm", width: 1, length: 2, depth: .5 } };
  const calibrated = { revision, calibrationId: "fixture-calibration", mmPerModelUnit: 12 };
  assert.equal(validateSurfaceFootprint(revision, stone, [mm]).reason, "SCALE_UNAVAILABLE");
  assert.equal(validateSurfaceFootprint(revision, stone, [mm], { ...calibrated, revision: generatedRevision }).reason, "SCALE_UNAVAILABLE");
  assert.equal(validateSurfaceFootprint(revision, stone, [mm], calibrated).reason, "OVERLAP");
  const model = new Group();
  const mesh = new Mesh(fixtureGeometry("band"), new MeshBasicMaterial());
  mesh.name = fixtureBodyName;
  model.add(mesh);
  t.after(() => { mesh.geometry.dispose(); mesh.material.dispose(); });
  const surface = buildRingSurface(model, model, { revision });
  assert.equal(surface.status, "ready");
  try {
    const ray = new Ray(new Vector3(0, 1.5, 0), new Vector3(0, -1, 0));
    const hit = surface.cast(ray);
    assert.ok(hit);
    const intent = { revision, setting: "rim", stone: stone.stone, snap: false, symmetric: false };
    assert.equal(planPlacement(surface, hit, intent, []).status, "preview");
    assert.equal(planPlacement(surface, hit, intent, [], false, [], [{ ...mark, anchor: hit.anchor }]).reason, "PROTECTED_ENGRAVING");
    assert.equal(planPlacement(surface, hit, { ...intent, setting: "flush" }, []).reason, "SETTING_UNAVAILABLE");
    assert.deepEqual(revalidatePlacements(surface, [{ ...stone, anchor: hit.anchor, setting: "flush" }]), []);
  } finally {
    surface.dispose();
  }
});

test("3D resolves Flush and text while the portable fitting layer carries placement coverage without private text", (t) => {
  const model = new Group();
  const mesh = new Mesh(fixtureGeometry("band"), new MeshBasicMaterial());
  mesh.name = fixtureBodyName;
  model.add(mesh);
  const surface = buildRingSurface(model, model, { revision, sampleFlush: true });
  assert.equal(surface.status, "ready");
  t.after(() => { surface.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); });
  const crown = surface.cast(new Ray(new Vector3(0, 1, .025), new Vector3(0, -1, 0)));
  const bottom = surface.cast(new Ray(new Vector3(0, -1, 0), new Vector3(0, 1, 0)));
  const flush = planPlacement(surface, crown, { revision, setting: "flush", snap: false, symmetric: false,
    stone: { ...stone.stone, cut: "round", requestedSizeMm: 1.2, dimensions: { ...dims, length: dims.width } } }, []);
  assert.equal(flush.status, "preview");
  const inscription = planEngraving(surface, bottom, { mode: "engraving", revision, snap: false,
    engraving: { ...mark, dimensions: { unit: "normalized", width: .07, length: .025, depth: .009 }, previewText: "Thương" } },
  flush.additions, []);
  assert.equal(inscription.status, "preview");
  const resolved = resolveDesignPreview(surface, flush.additions, inscription.additions);
  assert.equal(resolved.stones[0].setting, "flush");
  assert.equal(resolved.marks[0].previewText, undefined);
  assert.deepEqual(resolved.portable, { stones: [], recessed: true, engravings: true, unresolved: false });
});

test("undo requires the exact owner, revision and current head, preserving all marks as one operation", () => {
  const after = { ...snapshot, engravings: [mark] };
  const edit = { id: uuid(8), before: snapshot, after };
  assert.deepEqual(undoSurfaceEdit(JSON.parse(JSON.stringify(after)), edit), snapshot);
  assert.equal(undoSurfaceEdit(snapshot, edit), undefined);
  assert.equal(undoSurfaceEdit({ ...after, ownerScope: otherOwner }, edit), undefined);
  assert.equal(undoSurfaceEdit(after, { ...edit, before: { ...snapshot, revision: generatedRevision, stones: [] } }), undefined);
  assert.equal(undoSurfaceEdit({ ...after, engravings: [{ ...mark, anchor: { ...anchor, point: [1, 0, 0] } }] }, edit), undefined);
});

test("a source preview or deferral applies only to the exact verified placement and MF01 evidence", () => {
  const policy = { scope: { ownerScope: owner, ringId: draftId, policyVersion: "policy-v1" },
    stage: "shopping", allowSoundwaveDeferral: false };
  const placement = { ...mark, artwork: sourceArtwork };
  const layout = { ...policy.scope, service: mark.service, zoneId: mark.zoneId, fontId: mark.fontId, designRevision: mark.layoutRevision };
  const intent = { service: mark.service, zoneId: mark.zoneId, fontId: mark.fontId, source: {
    state: "CONFIRMED", ref: "source", version: "v1", layout,
    preview: { ref: "render", version: "p1", kind: "source", sourceRef: "source", sourceVersion: "v1", layout },
    confirmation: { version: "confirmed-v1", designRevision: mark.layoutRevision, sourceVersion: "v1", previewRef: "render", previewVersion: "p1" },
  } };
  assert.equal(surfaceEngravingReadiness(mark, intent, policy, mark), "sample");
  assert.equal(surfaceEngravingReadiness(placement, intent, policy, placement), "confirmed-source");
  assert.equal(surfaceEngravingReadiness(placement, intent, policy), "needs-source");
  assert.equal(surfaceEngravingReadiness({ ...placement, dimensions: { ...dims, length: .22 } }, intent, policy, placement), "needs-source");
  assert.equal(surfaceEngravingReadiness(placement, intent, { ...policy, scope: { ...policy.scope, ownerScope: otherOwner } }, placement), "needs-source");
  assert.equal(surfaceEngravingReadiness(placement, { ...intent, source: { ...intent.source, state: "REVOKED" } }, policy, placement), "needs-source");
  const fingerprint = { ...mark, service: "FINGERPRINT", fontId: undefined };
  const deferred = { service: "FINGERPRINT", zoneId: mark.zoneId,
    layoutAcknowledgement: { ...layout, service: "FINGERPRINT", fontId: undefined } };
  assert.equal(surfaceEngravingReadiness(fingerprint, deferred, policy, fingerprint), "deferred");
  assert.equal(surfaceEngravingReadiness(fingerprint, deferred, policy), "sample");
});

test("deselection stops geometry conflicts and service setup does not restore removed layouts", () => {
  const fingerprint = { ...mark, id: uuid(120), service: "FINGERPRINT", layoutRevision: "fp-layout" };
  const marks = [mark, fingerprint];
  const configured = { ...session, configurations: { [fixture.id]: {
    ...config, personalization: ["TEXT", "FINGERPRINT"], engravingPlacements: marks, technicalReview: "technical-review-required",
  } } };
  const edit = (current, choices) => updateOriginalShapeConfiguration(current, fixture.id, prior => chooseOriginalEngravings(prior, choices));
  const noText = edit(configured, ["FINGERPRINT"]);
  assert.equal(noText.reviewedId, undefined);
  assert.equal(noText.configurations[fixture.id].technicalReview, "needs-revalidation");
  assert.deepEqual(activeOriginalEngravingPlacements(noText.configurations[fixture.id]), [fingerprint]);
  const noEngraving = edit(noText, []);
  assert.deepEqual(activeOriginalEngravingPlacements(noEngraving.configurations[fixture.id]), []);
  assert.deepEqual(noEngraving.configurations[fixture.id].engravingPlacements, []);
  assert.deepEqual(activeOriginalEngravingPlacements(edit(noEngraving, ["TEXT"]).configurations[fixture.id]), []);
  assert.deepEqual(activeOriginalEngravingPlacements(chooseOriginalEngravings({
    ...config, personalization: [], engravingPlacements: marks,
  }, ["TEXT"])), []);
  assert.deepEqual(activeOriginalEngravingPlacements({ ...config, engraving: "NONE", engravingPlacements: marks }), []);
});

test("No engraving retains protected sources and exact Undo restores their previous activation", () => {
  const protectedMark = { ...mark, id: uuid(121), service: "SOUNDWAVE", layoutRevision: "protected-layout", artwork: sourceArtwork };
  const active = { ...config, engraving: undefined, personalization: ["TEXT", "FINGERPRINT", "SOUNDWAVE"],
    soundwaveSourcePlan: "after-deposit", engravingPlacements: [mark, protectedMark] };
  const removed = chooseOriginalEngravings(active, []);
  assert.deepEqual(removed.engravingPlacements, [protectedMark]);
  assert.deepEqual(removed.inactiveEngravingIds, [protectedMark.id]);
  assert.equal(removed.soundwaveSourcePlan, undefined);
  const again = chooseOriginalEngravings(removed, ["SOUNDWAVE"]);
  assert.deepEqual(activeOriginalEngravingPlacements(again), []);
  assert.deepEqual(again.engravingPlacements, [protectedMark]);
  const surfaceState = (value) => ({ ...snapshot, engravings: value.engravingPlacements, choices: surfaceChoices(value) });
  const edit = { id: uuid(122), before: surfaceState(active), after: surfaceState(removed) };
  const restored = undoSurfaceEdit(surfaceState(removed), edit);
  assert.deepEqual(activeOriginalEngravingPlacements({ ...config, ...restored.choices, engravingPlacements: restored.engravings }), [mark, protectedMark]);
  assert.equal(undoSurfaceEdit(surfaceState(again), edit), undefined);
  assert.equal(undoSurfaceEdit({ ...surfaceState(removed), ownerScope: otherOwner }, edit), undefined);
});

test("SoundWave timing stays ring-wide and independent of multiple layouts or the last layout", () => {
  const a = { ...mark, id: uuid(123), service: "SOUNDWAVE", layoutRevision: "wave-a" };
  const b = { ...a, id: uuid(124), layoutRevision: "wave-b" };
  const initial = { ...config, personalization: ["TEXT", "FINGERPRINT", "SOUNDWAVE"], engravingPlacements: [mark, a, b] };
  const stored = updateOriginalShapeConfiguration(session, fixture.id, () => initial);
  const planned = updateOriginalShapeConfiguration(stored, fixture.id, current => ({ ...current, soundwaveSourcePlan: "after-deposit" }));
  const timing = planned.configurations[fixture.id];
  assert.deepEqual(timing.engravingPlacements, initial.engravingPlacements);
  const summary = (value) => originalPersonalization(value, [a]).services.find(({ service }) => service === "SOUNDWAVE");
  assert.deepEqual(summary(initial).layouts.map(({ needsReview }) => needsReview), [false, true]);
  assert.equal(summary(initial).source, "Recording plan pending");
  assert.equal(summary(timing).source, "Sample waveform · Preview only");
  const dropOnlyMarks = { ...timing, engravingPlacements: [mark] };
  assert.equal(summary(dropOnlyMarks).source, "Sample waveform · Preview only");
  assert.equal(summary(dropOnlyMarks).layout, "Layout open");
  assert.equal(updateOriginalShapeConfiguration(planned, generated.id, () => dropOnlyMarks), planned);
});

test("protected fingerprint and waveform presentation takes precedence over acquisition prompts", () => {
  const fingerprint = { ...mark, id: uuid(125), layoutRevision: "fp-protected", service: "FINGERPRINT", artwork: sourceArtwork };
  const wave = { ...fingerprint, id: uuid(126), layoutRevision: "wave-protected", service: "SOUNDWAVE" };
  const value = { ...config, personalization: ["FINGERPRINT", "SOUNDWAVE"], soundwaveSourcePlan: "after-deposit", engravingPlacements: [fingerprint, wave] };
  const summary = originalPersonalization(value, [wave]).services.filter(({ selected }) => selected);
  assert.deepEqual(summary.map(({ source, needsReview }) => [source, needsReview]), [["Protected source", true], ["Protected source", false]]);
  assert.equal(originalPersonalization(chooseOriginalEngravings(value, [])).services.some(({ protectedSource }) => protectedSource), false);
});

test("catalog material takes visual precedence in a historical draft and a new local choice clears a stale reference", () => {
  const catalogMaterial = { materialId: uuid(121), materialCode: "WG18K", catalogVersion: "v1", finishId: "polished" };
  const old = { ...config, metal: "yellow", catalogMaterial };
  assert.equal(originalMaterialAppearance(old), "white");
  const existing = { ...session, configurations: { [fixture.id]: old } };
  const same = updateOriginalShapeConfiguration(existing, fixture.id, current => ({ ...current, metal: "white" }));
  assert.equal(same.reviewedId, fixture.id);
  assert.deepEqual(same.configurations[fixture.id].catalogMaterial, catalogMaterial);
  const revised = updateOriginalShapeConfiguration(existing, fixture.id, current => ({ ...current, metal: "rose" }));
  assert.equal(revised.reviewedId, undefined);
  assert.equal(revised.configurations[fixture.id].catalogMaterial, undefined);
  assert.equal(originalMaterialAppearance(revised.configurations[fixture.id]), "rose");
});

test("snapshot budget rejects oversized transport without adding a production engraving count", () => {
  assert.equal(readSurfacePlacements(serializeSurfacePlacements(snapshot) + " ".repeat(surfaceSnapshotByteLimit), snapshot), undefined);
  const engravings = Array.from({ length: 640 }, (_, index) => ({
    ...mark, id: uuid(200 + index), layoutRevision: `layout-${index}`,
  }));
  assert.throws(() => serializeSurfacePlacements({ ...snapshot, engravings }));
  assert.ok(serializeSurfacePlacements({ ...snapshot, engravings: engravings.slice(0, 48) }));
});

test("anchor recovery preserves the engraving angle along the verified tangent", (t) => {
  const model = new Group();
  const mesh = new Mesh(fixtureGeometry("band"), new MeshBasicMaterial());
  mesh.name = fixtureBodyName;
  model.add(mesh);
  const surface = buildRingSurface(model, model, { revision });
  assert.equal(surface.status, "ready");
  t.after(() => { surface.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); });
  const hit = surface.cast(new Ray(new Vector3(0, 1.5, 0), new Vector3(0, -1, 0)));
  const rotated = new Quaternion().setFromAxisAngle(hit.normal, Math.PI / 3).multiply(new Quaternion().fromArray(hit.anchor.orientation));
  const anchored = { ...mark, anchor: { ...hit.anchor, orientation: rotated.toArray() } };
  const current = reanchorPlacement(surface, anchored);
  assert.ok(current);
  assert.ok(Math.abs(new Quaternion().fromArray(current.anchor.orientation).dot(rotated)) > .9999);
  assert.equal(reanchorPlacement(surface, { ...anchored, anchor: { ...anchored.anchor, triangle: hit.anchor.triangle + 32 } }), undefined);
});
