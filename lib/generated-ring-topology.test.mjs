import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Ray, TorusGeometry, Vector3 } from "three";
import { buildRingSurface, evaluatePlacement } from "./design-geometry/ring-surface.ts";
import { planPlacement, revalidatePlacements } from "./design-geometry/placement-operations.ts";
import { originalDraftSnapshotKey } from "./catalog/original-design-draft.ts";
import { emptyAtelierBrief } from "./catalog/atelier-brief.ts";

const revision = { designId: "test-design", revisionId: "test-revision", assetId: "test-asset:v1" };
const stone = { label: "Preview stone", color: "#227c58", cut: "round", provenance: { kind: "fixture" },
  dimensions: { unit: "normalized", length: .06, width: .06, depth: .03 } };
const intent = { revision, stone, setting: "rim", snap: false, symmetric: false };
const id = "b40f5d62-fcdb-4d09-a56f-aa1be49d2231";
function setup(geometry, extra = false) {
  const frame = new Group();
  const model = new Group();
  const mesh = new Mesh(geometry, new MeshBasicMaterial());
  model.add(mesh);
  if (extra) model.add(new Mesh(new BoxGeometry(.05,.05,.05), mesh.material));
  frame.add(model);
  return { model, frame, mesh };
}

test("closed oblique ring exposes normalized outer previews, never an inferred pair or physical scale", () => {
  const { model, frame, mesh } = setup(new TorusGeometry(.36, .11, 24, 64));
  mesh.rotation.set(.35,-.32,.15);
  const surface = buildRingSurface(model, frame, { revision, generatedPreview: true });
  assert.equal(surface.status, "ready");
  assert.equal(surface.capability, "PREVIEW_PLACEMENT");
  assert.equal(surface.symmetric, false);
  assert.equal(surface.mmPerModelUnit, undefined);
  assert.deepEqual(surface.bodyPaths,[[0]]);
  const radial = new Vector3(Math.cos(.17),Math.sin(.17),0).applyEuler(mesh.rotation);
  const outer = surface.cast(new Ray(radial.clone().multiplyScalar(1.5), radial.clone().negate()));
  const inner = surface.cast(new Ray(new Vector3(), radial));
  assert.equal(evaluatePlacement(surface, inner, { ...intent, id, placed: [] }).reason, "PROHIBITED_SURFACE");
  const preview = planPlacement(surface, outer, intent, [], true);
  assert.equal(preview.status,"preview");
  assert.ok(preview.additions[0].warnings.includes("UNCERTAIN_SCALE"));
  assert.equal(planPlacement(surface, outer, intent, preview.additions).reason,"OVERLAP");
  assert.equal(planPlacement(surface, outer, {...intent,symmetric:true}, []).reason,"SYMMETRY_UNAVAILABLE");
  assert.equal(revalidatePlacements(surface,preview.additions).length,1);
  assert.equal(revalidatePlacements({...surface,revision:{...revision,revisionId:"other"}},preview.additions).length,0);
  surface.dispose();
});

test("additional visible meshes and open or hole-free geometry remain view only", () => {
  for (const {model,frame} of [
    setup(new TorusGeometry(.36,.11,24,64),true),
    setup(new TorusGeometry(.36,.11,24,64,Math.PI)),
    setup(new BoxGeometry(.6,.6,.15)),
  ]) assert.equal(buildRingSurface(model,frame,{revision,generatedPreview:true}).status,"unavailable");
});

test("full-draft snapshot detects edits that do not change the attempts", () => {
  const draft={title:"Study", profile:"", material:"rose", gemstone:"", brief:emptyAtelierBrief};
  assert.notEqual(originalDraftSnapshotKey(draft),originalDraftSnapshotKey({...draft,material:"white"}));
  assert.equal(originalDraftSnapshotKey(draft),originalDraftSnapshotKey({brief:emptyAtelierBrief,...draft}));
});
