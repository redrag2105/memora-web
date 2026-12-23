import test from "node:test";
import assert from "node:assert/strict";
import { Box3, BoxGeometry, Group, Mesh, MeshBasicMaterial, Quaternion, Ray, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { normalizeRingObject } from "../components/3d/prepare-ring-model.ts";
import { gemstoneChoiceSchema } from "./catalog/gemstone-selection.ts";
import { customPlacementSchema, placementLimit, readPlacements, serializePlacements } from "./design-geometry/custom-placement.ts";
import { fixtureBodyName, fixtureGeometry, fixtureGlb } from "./design-geometry/fixture-models.ts";
import { planPlacement, planPlacementEdit, removePlacement, revalidatePlacements } from "./design-geometry/placement-operations.ts";
import { artisanCapabilities, artisanGem, artisanGemDimensions } from "./catalog/artisan-options.ts";
import { effectiveStoneDimensions } from "./design-geometry/placement-scale.ts";
import { planEngraving, revalidateEngravings } from "./design-geometry/engraving-operations.ts";
import { supportsDigitalSignature } from "./catalog/mf01-configuration.ts";
import { validateDemoText } from "./catalog/signature-demo.ts";
import { buildRingSurface, evaluatePlacement, meshNormalToModel, meshToModelMatrix, mirrorSurfaceHit,
  modelPointToWorld, reanchorPlacement, revisionPlacementSurface, stoneModelDimensions, surfaceCandidate, worldPointToModel } from "./design-geometry/ring-surface.ts";

const revision = { designId: "test-design", revisionId: "revision-1", assetId: "test-asset-1" };
const later = { ...revision, revisionId: "revision-2", assetId: "test-asset-2" };
const id = "3ce45464-e885-4f65-a4a6-be63f9d71dc7";
const stone = { label: "Test stone", color: "#761c38", cut: "round", dimensions: { unit: "normalized", width: .064, length: .064, depth: .037 },
  provenance: { kind: "fixture" } };
const material = new MeshBasicMaterial();
const close = (a, b, tolerance = 1e-5) => assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b}`);
const ray = (z = .025) => new Ray(new Vector3(0, 1, z), new Vector3(0, -1, 0));
const placement = (surface, hit = surface.cast(ray()), extras = {}) =>
  evaluatePlacement(surface, hit, { id, revision, stone, setting: "rim", placed: [], ...extras });

function setup(t, shape = "band", options = {}, alter) {
  const frame = new Group(), model = new Group(), nested = new Group();
  const mesh = new Mesh(fixtureGeometry(shape), material);
  mesh.name = fixtureBodyName;
  frame.add(model); model.add(nested); nested.add(mesh);
  alter?.({ frame, model, nested, mesh });
  normalizeRingObject(model);
  const surface = buildRingSurface(model, frame, { revision, ...options });
  t.after(() => {
    if (surface.status === "ready") surface.dispose();
    mesh.geometry.dispose();
  });
  return { frame, model, nested, mesh, surface };
}

test("both procedural fixtures are valid GLBs with a single body and unmodified source geometry", async (t) => {
  for (const shape of ["band", "sculptural"]) {
    const bytes = fixtureGlb(shape);
    assert.equal(new DataView(bytes).getUint32(0, true), 0x46546c67);
    const { scene } = await new GLTFLoader().parseAsync(bytes, "");
    const frame = new Group();
    frame.add(scene);
    const mesh = scene.getObjectByName(fixtureBodyName);
    assert.ok(mesh.isMesh);
    const original = mesh.geometry.getAttribute("position").array.slice();
    const boundingSphere = mesh.geometry.boundingSphere;
    normalizeRingObject(scene);
    const surface = buildRingSurface(scene, frame, { revision, bodyNodes: [fixtureBodyName] });
    assert.equal(surface.status, "ready");
    assert.ok(surface.cast(ray()));
    assert.deepEqual(mesh.geometry.getAttribute("position").array, original);
    assert.equal(mesh.geometry.boundingSphere, boundingSphere);
    t.after(() => { surface.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); });
  }
});

test("the cabinet preserves requested sizes across scale changes and gates recessed sample seats", (t) => {
  const { surface } = setup(t, "band", { sampleFlush: true });
  const resized = setup(t, "band", { sampleFlush: true, referenceDiameterMm: 19.5 }).surface;
  const unknown = setup(t, "sculptural", { generatedPreview: true, sampleFlush: true }).surface;
  const calibrated = setup(t, "band", { scale: { revision, calibrationId: "test-calibration", mmPerModelUnit: 30 } }).surface;
  assert.equal(surface.previewScale.source, "reference-diameter");
  assert.equal(resized.previewScale.source, "selected-size-chart");
  for (const requestedSizeMm of [.6, 2, 5]) {
    const spec = { ...stone, requestedSizeMm };
    assert.ok(effectiveStoneDimensions(spec, undefined, surface.previewScale.mmPerModelUnit).width >
      effectiveStoneDimensions(spec, undefined, resized.previewScale.mmPerModelUnit).width);
    assert.equal(effectiveStoneDimensions(spec, calibrated.mmPerModelUnit, 200).width, requestedSizeMm / 30);
    assert.equal(effectiveStoneDimensions(spec), undefined);
  }
  const spec = { ...stone, requestedSizeMm: 1.2 };
  const flush = placement(surface, surface.cast(ray(0)), { stone: spec, setting: "flush" });
  assert.equal(flush.placement?.setting, "flush");
  assert.equal(revalidatePlacements(resized, [flush.placement])[0].stone.requestedSizeMm, 1.2);
  assert.equal(placement(surface, surface.cast(ray(.18)), { stone: { ...spec, requestedSizeMm: 5 }, setting: "flush" }).status, "blocked");
  assert.equal(placement(unknown, unknown.cast(ray()), { stone: spec, setting: "flush" }).reason, "SETTING_UNAVAILABLE");
});

test("a text study keeps Unicode on the exact surface and shares collisions in both editing orders", (t) => {
  const { surface } = setup(t);
  const hit = surface.cast(ray());
  const content = "Thương mãi nhé";
  const selection = { service: "TEXT", zone: "shoulder", font: "serif", text: content, prepared: false };
  assert.equal(validateDemoText(selection).state, "valid");
  assert.equal(validateDemoText({ ...selection, text: "ấ".repeat(19) }).state, "too-long");
  assert.equal(validateDemoText({ ...selection, text: "💕" }).state, "invalid-glyph");
  const tool = { mode: "engraving", revision, snap: false, engraving: { service: "TEXT", side: "outer", zoneId: "outer",
    layoutRevision: "test-v1", fontId: "serif", artwork: { kind: "sample", ref: "text", version: "v1" }, previewText: content,
    dimensions: { unit: "normalized", width: .064, length: .025, depth: .012 } } };
  const authored = planEngraving(surface, hit, tool, [], [], true);
  assert.equal(authored.status, "preview");
  assert.equal(authored.additions[0].previewText, content);
  assert.equal(revalidateEngravings(surface, [], authored.additions).length, 1);
  assert.equal(planEngraving(surface, hit, { ...tool, engraving: { ...tool.engraving, side: "inner" } }, [], []).status, "blocked");
  const placed = placement(surface, hit).placement;
  assert.equal(planEngraving(surface, hit, tool, [placed], []).reason, "OVERLAP");
  assert.equal(placement(surface, hit, { engravings: authored.additions }).reason, "PROTECTED_ENGRAVING");
  assert.equal(supportsDigitalSignature(["TEXT"]), false);
  assert.equal(supportsDigitalSignature(["TEXT", "FINGERPRINT", "SOUNDWAVE"]), true);
});

test("placement eligibility is bound to the exact design, revision and asset", (t) => {
  const { surface } = setup(t);
  assert.equal(revisionPlacementSurface(surface, revision), surface);
  assert.equal(revisionPlacementSurface(surface, { ...revision, designId: "another-design" }), undefined);
  assert.equal(revisionPlacementSurface(surface, { ...revision, assetId: "another-asset" }), undefined);
  assert.equal(revisionPlacementSurface(surface, later), undefined);
  assert.equal(revisionPlacementSurface({ status: "unavailable", reason: "NO_BODY" }, revision), undefined);
});

test("unresolved stones count towards the revision limit while retaining the option to move one", (t) => {
  const { surface } = setup(t);
  const hit = surface.cast(ray());
  const base = placement(surface, hit);
  assert.ok(base.placement);
  const stored = Array.from({ length: placementLimit }, (_, index) => ({
    ...base.placement, id: `11215d08-cea6-4abb-8924-${String(index).padStart(12, "0")}`,
    anchor: { ...base.placement.anchor, triangle: 2 ** 20 },
  }));
  const visible = revalidatePlacements(surface, stored);
  assert.deepEqual(visible, []);
  const intent = { revision, stone, setting: "rim", symmetric: false, snap: true };
  assert.deepEqual(planPlacement(surface, hit, intent, visible, false, stored), { status: "blocked", reason: "PLACEMENT_LIMIT" });
  assert.deepEqual(planPlacement(surface, hit, { ...intent, symmetric: true }, visible, false, stored.slice(1)),
    { status: "blocked", reason: "PLACEMENT_LIMIT" });
  const moved = planPlacement(surface, hit, { ...intent, moving: stored[0].id }, visible, true, stored);
  assert.equal(moved.status, "preview");
  assert.deepEqual(moved.replaced, [stored[0].id]);
  assert.equal(moved.additions[0].id, stored[0].id);
});

test("MEMORA normalization and world point conversion are stable under rotated nested transforms", (t) => {
  const { frame, model, mesh, surface } = setup(t, "band", {}, ({ nested, mesh }) => {
    nested.position.set(.35, -.1, .21);
    nested.rotation.z = .6;
    nested.scale.set(1.4, .85, .6);
    mesh.rotation.z = .2;
  });
  assert.equal(surface.status, "ready");
  const normalization = new Box3().setFromObject(model);
  close(normalization.getCenter(new Vector3()).length(), 0);
  close(Math.max(...normalization.getSize(new Vector3()).toArray()), 1);
  frame.rotation.set(.4, -.45, .3);
  frame.scale.set(.9, 1.4, .7);
  frame.position.set(3, -4, .7);
  const importedVertex = new Vector3(.2, .3, .04);
  const canonical = importedVertex.clone().applyMatrix4(meshToModelMatrix(frame, mesh));
  close(worldPointToModel(frame, mesh.localToWorld(importedVertex.clone())).distanceTo(canonical), 0);
  close(worldPointToModel(frame, modelPointToWorld(frame, canonical)).distanceTo(canonical), 0);
  const startWorld = modelPointToWorld(frame, ray().origin);
  const endWorld = modelPointToWorld(frame, ray().at(1, new Vector3()));
  const hit = surface.pick(new Ray(startWorld, endWorld.sub(startWorld).normalize()));
  assert.ok(hit);
  close(hit.point.distanceTo(surface.cast(ray()).point), 0);
  const normal = meshNormalToModel(frame, mesh, new Vector3(0, 0, 1));
  const matrix = meshToModelMatrix(frame, mesh);
  close(normal.dot(new Vector3(1, 0, 0).transformDirection(matrix)), 0);
  close(normal.dot(new Vector3(0, 1, 0).transformDirection(matrix)), 0);
  close(normal.length(), 1);
});

test("only visible validated body meshes are selected; missing, ambiguous and invalid geometry remain unavailable", (t) => {
  const named = setup(t, "band", { bodyNodes: [fixtureBodyName] }, ({ model }) => {
    const hidden = new Mesh(new BoxGeometry(1, .1, 1), material);
    hidden.visible = false;
    const gem = new Mesh(new BoxGeometry(1, .1, 1), material);
    gem.name = "GEMSTONE_1";
    model.add(hidden, gem);
    t.after(() => { hidden.geometry.dispose(); gem.geometry.dispose(); });
  });
  assert.equal(named.surface.status, "ready");
  assert.equal(named.surface.cast(ray()).anchor.nodeName, fixtureBodyName);
  assert.equal(setup(t, "band", {}, ({ mesh }) => { mesh.visible = false; }).surface.reason, "NO_BODY");
  assert.equal(setup(t, "band", {}, ({ model }) => {
    const extra = new Mesh(new BoxGeometry(.4, .2, .1), material);
    model.add(extra); t.after(() => extra.geometry.dispose());
  }).surface.reason, "AMBIGUOUS_BODY");
  assert.equal(setup(t, "band", { bodyNodes: ["MISSING_ROLE"] }).surface.reason, "NO_BODY");
  assert.equal(setup(t, "band", {}, ({ mesh }) => { mesh.geometry.index.setX(0, 65535); }).surface.reason, "INVALID_GEOMETRY");
  const solid = setup(t, "band", {}, ({ mesh }) => { mesh.geometry.dispose(); mesh.geometry = new BoxGeometry(1, .2, .7); });
  assert.equal(solid.surface.status, "ready");
  assert.equal(solid.surface.hole, undefined);
  const mixed = setup(t, "band", {}, ({ mesh }) => {
    mesh.geometry.dispose();
    mesh.geometry = new BoxGeometry(1, .2, .7);
    const hidden = material.clone();
    hidden.visible = false;
    mesh.material = [material, material, hidden, material, material, material];
    t.after(() => hidden.dispose());
  });
  assert.equal(mixed.surface.status, "ready");
  assert.equal(mixed.surface.cast(ray()), undefined);
  assert.ok(mixed.surface.cast(new Ray(new Vector3(0, -1, 0), new Vector3(0, 1, 0))));
});

test("orient, snap and mirror from actual surface samples on a band and sculptural crown", (t) => {
  for (const shape of ["band", "sculptural"]) {
    const { surface } = setup(t, shape);
    assert.equal(surface.status, "ready");
    assert.ok(surface.hole);
    const hit = surface.cast(ray(.008));
    assert.ok(hit);
    const snap = surfaceCandidate(surface, hit, .033, true);
    assert.ok(Math.abs(snap.point.z - surface.hole.center.z) < .008);
    close(new Vector3(0, 1, 0).applyQuaternion(new Quaternion().fromArray(hit.anchor.orientation)).dot(hit.normal), 1);
    const side = surface.cast(ray(.065));
    const mirror = mirrorSurfaceHit(surface, side);
    assert.ok(mirror);
    assert.ok((side.point.z - surface.hole.center.z) * (mirror.point.z - surface.hole.center.z) < 0);
    assert.ok(reanchorPlacement(surface, placement(surface, side).placement));
  }
});

test("classifies overlap, protected engraving, malformed input, unknown scale and calibrated previews", (t) => {
  const { surface } = setup(t);
  const hit = surface.cast(ray());
  const preview = placement(surface, hit);
  assert.equal(preview.status, "preview-with-concerns");
  assert.ok(preview.placement.warnings.includes("UNCERTAIN_SCALE"));
  assert.equal(preview.placement.review, "technical-review-required");
  const second = "ca099b4d-5541-4dce-af62-283d3885b7ce";
  assert.equal(placement(surface, hit, { id: second, placed: [preview.placement] }).reason, "OVERLAP");
  assert.notEqual(placement(surface, hit, { placed: [preview.placement] }).status, "blocked");
  const bounds = new Box3(hit.point.clone().addScalar(-.02), hit.point.clone().addScalar(.02));
  const protectedSurface = setup(t, "band", { protectedZones: [bounds] }).surface;
  assert.equal(placement(protectedSurface).reason, "PROTECTED_ENGRAVING");
  const prohibited = setup(t, "band", { prohibitedZones: [bounds] }).surface;
  assert.equal(placement(prohibited).reason, "PROHIBITED_SURFACE");
  const miss = surface.cast(new Ray(new Vector3(3, 0, 0), new Vector3(1, 0, 0)));
  assert.equal(evaluatePlacement(surface, miss, { id, revision, stone, setting: "rim", placed: [] }).reason, "RAY_MISS");
  const mmStone = { ...stone, dimensions: { unit: "mm", width: 2, length: 2, depth: 1 } };
  assert.equal(placement(surface, hit, { stone: mmStone }).reason, "SCALE_UNAVAILABLE");
  const calibrated = setup(t, "band", { scale: { revision, mmPerModelUnit: 25, calibrationId: "synthetic-datum" } }).surface;
  close(stoneModelDimensions(mmStone, calibrated.mmPerModelUnit).width, .08);
  const sized = placement(calibrated, calibrated.cast(ray()), { stone: mmStone }).placement;
  assert.ok(!sized.warnings.includes("UNCERTAIN_SCALE"));
  const resized = setup(t, "band", { scale: { revision, mmPerModelUnit: 4, calibrationId: "smaller-synthetic-datum" } }).surface;
  assert.equal(revalidatePlacements(resized, [sized]).length, 0);
  const staleCalibration = setup(t, "band", { scale: { revision: later, mmPerModelUnit: 25, calibrationId: "different-model" } }).surface;
  assert.equal(staleCalibration.mmPerModelUnit, undefined);
  assert.equal(placement(surface, hit, { stone: { ...stone, dimensions: { ...stone.dimensions, width: Infinity } } }).reason, "INVALID_INPUT");
});

test("symmetric placement binds reciprocal identities and restores against the exact revision only", (t) => {
  const { surface } = setup(t);
  const next = planPlacement(surface, surface.cast(ray(.065)), { revision, stone, symmetric: true, snap: true, setting: "rim" }, [], true);
  assert.equal(next.status, "preview");
  assert.equal(next.additions.length, 2);
  const [first, second] = next.additions;
  assert.equal(first.pairedWith, second.id);
  assert.equal(second.pairedWith, first.id);
  const raw = serializePlacements(revision, next.additions);
  assert.deepEqual(readPlacements(raw, revision), next.additions);
  assert.equal(readPlacements(raw, later), undefined);
  assert.equal(revalidatePlacements(surface, readPlacements(raw, revision)).length, 2);
  const stale = setup(t, "sculptural", { revision: later }).surface;
  assert.equal(reanchorPlacement(stale, first), undefined);
  assert.equal(evaluatePlacement(stale, stale.cast(ray()), { id, revision, stone, setting: "rim", placed: [] }).reason, "REVISION_MISMATCH");
  assert.equal(evaluatePlacement(stale, surface.cast(ray()), { id, revision: later, stone, setting: "rim", placed: [] }).reason, "REVISION_MISMATCH");
  assert.equal(readPlacements(raw.replace(first.pairedWith, first.id), revision), undefined);
  assert.equal(gemstoneChoiceSchema.safeParse(first).success, false);
  assert.equal(customPlacementSchema.safeParse({ slotNumber: 1, optionId: id }).success, false);
  assert.equal(customPlacementSchema.safeParse({ ...first, anchor: { ...first.anchor, normal: [0, 0, 0] } }).success, false);
  assert.equal(customPlacementSchema.safeParse({ ...first, anchor: { ...first.anchor, point: [NaN, 0, 0] } }).success, false);
});

test("artisan fixtures keep cut and dimensions independent and edit or remove a pair atomically", (t) => {
  for (const { id } of artisanCapabilities.gems) for (const cut of artisanCapabilities.cuts) {
    const spec = { cut, dimensions: { ...stone.dimensions, length: cut === "round" ? .064 : .07 } };
    const sample = artisanGem(id, spec);
    assert.equal(sample.cut, cut);
    assert.deepEqual(sample.dimensions, spec.dimensions);
    assert.equal(sample.provenance.id, id);
  }
  assert.equal(artisanGemDimensions("mm", .07, .07, .07), undefined);
  assert.equal(artisanGemDimensions("normalized", .07, .18, .07), undefined);
  const { surface } = setup(t);
  const intent = { revision, stone, symmetric: true, snap: true, setting: "rim" };
  const pair = planPlacement(surface, surface.cast(ray(.065)), intent, [], true).additions;
  const edited = planPlacementEdit(surface, { ...intent, moving: pair[0].id, setting: "prongs" }, pair, pair);
  assert.equal(edited.status, "preview");
  assert.deepEqual(edited.additions.map(({ id, pairedWith, anchor }) => ({ id, pairedWith, anchor })),
    pair.map(({ id, pairedWith, anchor }) => ({ id, pairedWith, anchor })));
  const blocked = planPlacementEdit(surface, { ...intent, moving: pair[0].id, setting: "flush" }, pair, pair);
  assert.equal(blocked.status, "blocked");
  assert.deepEqual(revalidatePlacements(surface, pair).map(({ id }) => id), pair.map(({ id }) => id));
  assert.deepEqual(removePlacement(pair, pair[1].id), []);
});
