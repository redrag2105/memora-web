import assert from "node:assert/strict";
import test from "node:test";
import { parseEngravingExamples, parseEngravingStyleList } from "./engraving-examples.ts";
import { parseStudioEngravingStyles, studioEngravingStyle } from "./catalog/studio-engraving.ts";
import { needsStudioAsset, studioModelResource } from "./catalog/studio-model-resource.ts";
import { studioAssetSchema, studioCollectionsForTemplate, studioCollectionsSchema } from "./catalog/studio-retail.ts";
import { fitEngravingFootprint } from "../components/3d/studio-engraving.ts";

test("a ring kept from Cart offers collections that publish its template", () => {
  const ring = { id: "044cd74f-3d57-46d6-8d6e-08ab9d674b0e", name: "Saved ring" };
  const catalog = studioCollectionsSchema.parse({ partial: false, collections: [
    { id: "aurelia", name: "Aurelia", material: "YG18K", pieces: [{ ...ring, templateCode: "BAR_001_SW" }] },
    { id: "rose-memory", name: "Roseraie", material: "RG18K", pieces: [
      { id: "c6d8dff2-a6e0-4244-9da2-0e5554d42732", name: "Other ring", templateCode: "SIGNET_002_FP" },
    ] },
    { id: "nocturne", name: "Nocturne", material: "WG18K", pieces: [ring] },
  ] });
  assert.deepEqual(studioCollectionsForTemplate(catalog.collections, "BAR_001_SW").map(({ id }) => id), ["aurelia"]);
});

test("the Studio reads style metadata without requiring the legacy inline SVG", () => {
  const payload = { data: { defaultStyle: "FUTURE", styles: [{ code: "FUTURE", name: "Future" }, { code: "HAIRLINE", name: "Hairline" }] } };
  const styles = parseStudioEngravingStyles("soundwave", parseEngravingStyleList("soundwave", payload));
  assert.equal(styles.defaultCode, "FUTURE");
  assert.equal(studioEngravingStyle(styles).code, "HAIRLINE");
  assert.throws(() => parseEngravingExamples("soundwave", payload));
});

test("fresh asset identities are atomic and incomplete refreshes preserve existing slots on the same asset", () => {
  const empty = { state: "empty", anchors: [], issues: [] };
  const partial = { state: "partial", anchors: [{ slotNumber: 1, nodeName: "CENTER" }], issues: [] };
  const model = { modelUrl: "https://cdn.memora.style/models/ring.glb", mappingVersion: "v1", gemstoneAnchorMetadata: partial };
  assert.equal(needsStudioAsset(model), true);
  assert.equal(needsStudioAsset({ ...model, gemstoneAnchorMetadata: empty }), false);
  assert.equal(needsStudioAsset({ ...model, gemstoneAnchorMetadata: empty }, true), true);
  assert.equal(needsStudioAsset({ ...model, gemstoneAnchorMetadata: empty, engravingAnchor: null }, true), false);
  assert.deepEqual(studioModelResource(model, { modelUrl: model.modelUrl, mappingVersion: "v1" }), model);
  const engravingAnchor = { nodeName: "Gallery engraving.01", surfaceType: "CYLINDER" };
  const refreshed = studioAssetSchema.parse({ modelUrl: model.modelUrl, mappingVersion: "v1", engravingAnchor });
  assert.deepEqual(studioModelResource(model, refreshed), { ...model, engravingAnchor });
  assert.deepEqual(studioModelResource({ ...model, engravingAnchor }, { ...refreshed, engravingAnchor: null }),
    { ...model, engravingAnchor: null });
  const updated = { modelUrl: `${model.modelUrl}?changed=1`, mappingVersion: "v2" };
  assert.deepEqual(studioModelResource({ ...model, engravingAnchor }, updated), updated);
});

test("engraving fits within the authored size and UV bounds with rotation included", () => {
  const surface = { center: [0.5, 0.5], size: [0.8, 0.5], rotation: 0, bounds: [0, 0.21, 1, 0.79] };
  assert.deepEqual(fitEngravingFootprint(surface, 2), { width: 0.8, height: 0.4 });
  assert.equal(fitEngravingFootprint({ ...surface, rotation: Math.PI / 2 }, 2), undefined);
  assert.equal(fitEngravingFootprint({ ...surface, center: [0.1, 0.5] }, 2), undefined);
});
