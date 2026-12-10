import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial } from "three";
import { bindStudioGemstoneSlots, showStudioGemstone } from "../components/3d/studio-gemstone-model.ts";
import { fitGemstonePreview, readGemstoneAnchorMetadata } from "./catalog/gemstone-preview.ts";

const sapphire = {
  name: "Blue Sapphire", slotNumber: 1, shape: "OVAL", color: "ROYAL_BLUE", dimensionLengthMm: 6, dimensionWidthMm: 4,
};
const discrete = { memora_base_diameter_mm: 1.7, memora_allowed_diameters_mm: "1.3,1.7,1.8" };
const mapping = (...entries) => readGemstoneAnchorMetadata(entries.map(([slotNumber, nodeName]) => ({ slotNumber, nodeName })));

test("gemstone anchors omit engraving nodes and ambiguous mappings", () => {
  assert.deepEqual(readGemstoneAnchorMetadata([
    { slotNumber: 1, nodeName: "STONE_LEFT" },
    { slotNumber: 2, nodeName: "STONE_RIGHT" },
    { slotNumber: 2, nodeName: "STONE_RIGHT_EXTRA" },
    { nodeName: "Engrave_Inner_Plane", surfaceType: "INNER_FLAT" },
  ]), { state: "partial", anchors: [{ slotNumber: 1, nodeName: "STONE_LEFT" }],
    issues: [{ slotNumber: 2, reason: "AMBIGUOUS_ANCHOR" }] });
  assert.equal(readGemstoneAnchorMetadata(undefined).state, "missing");
  assert.equal(readGemstoneAnchorMetadata([]).state, "empty");
  assert.equal(readGemstoneAnchorMetadata([{ nodeName: "Engrave_Inner_Plane", surfaceType: "INNER_FLAT" }]).state, "empty");
  assert.deepEqual(readGemstoneAnchorMetadata([{ slotNumber: 2 }]), { state: "invalid", anchors: [],
    issues: [{ slotNumber: 2, reason: "INVALID_ANCHOR_METADATA" }] });
  assert.equal(mapping([1, "SAME_NODE"], [2, "SAME_NODE"]).state, "invalid");
});

test("oversize catalog ovals keep their ratio and fit the declared model diameters", () => {
  assert.deepEqual(fitGemstonePreview(sapphire, discrete), {
    color: "#2973c8", scale: 1.8 / 1.7, widthScale: 4 / 6, status: "scaled",
  });
  assert.equal(fitGemstonePreview(sapphire, discrete, true).scale, 1);
  assert.equal(fitGemstonePreview(sapphire, { ...discrete, memora_base_diameter_mm: undefined }), "INVALID_BASE_DIAMETER");
});

test("the original-only seats published for Bypass and Signet keep their mesh footprint", () => {
  for (const diameter of [1.8, 1.5]) {
    assert.deepEqual(fitGemstonePreview(sapphire, { memora_gem_diameter_mm: diameter }), {
      color: "#2973c8", scale: 1, widthScale: 4 / 6, status: "scaled",
    });
  }
  assert.equal(fitGemstonePreview(sapphire, { memora_gem_diameter_mm: 1.8, memora_allowed_diameters_mm: "broken" }),
    "INVALID_BASE_DIAMETER");
});

test("the published Signet Classic range clamps both ends and caps a shared footprint at the base", () => {
  const range = { memora_base_diameter_mm: 3.3, memora_allowed_diameters_mm: "2.4-3.5" };
  assert.equal(fitGemstonePreview(sapphire, range).scale, 3.5 / 3.3);
  assert.equal(fitGemstonePreview(sapphire, range, true).scale, 1);
  assert.equal(fitGemstonePreview({ ...sapphire, dimensionLengthMm: 1, dimensionWidthMm: 1 }, range).scale, 2.4 / 3.3);
  for (const value of ["1.3,1.8", "1.7,,1.8", "1.8-1.3", "1.8-2.2", "0-2", "1.3-1.7-1.8"]) {
    assert.equal(fitGemstonePreview(sapphire, { ...discrete, memora_allowed_diameters_mm: value }), "INVALID_ALLOWED_DIAMETERS");
  }
  assert.equal(fitGemstonePreview(sapphire, { ...discrete, memora_allowed_diameters_mm: "1.7" }).scale, 1);
});

test("the preview requires complete published appearance and rejects unsupported fields", () => {
  for (const key of ["shape", "color", "dimensionLengthMm", "dimensionWidthMm"]) {
    assert.equal(fitGemstonePreview({ ...sapphire, [key]: undefined }, discrete), "MISSING_APPEARANCE");
  }
  assert.equal(fitGemstonePreview({ ...sapphire, dimensionLengthMm: Infinity }, discrete), "INVALID_DIMENSIONS");
  assert.equal(fitGemstonePreview({ ...sapphire, shape: "PEAR" }, discrete), "UNSUPPORTED_SHAPE");
  assert.equal(fitGemstonePreview({ ...sapphire, color: "UNKNOWN" }, discrete), "UNSUPPORTED_COLOR");
});

test("Studio mounts one gemstone in its exact slot and restores the model on removal", () => {
  const geometry = new BoxGeometry();
  const material = new MeshPhysicalMaterial({ color: "#ffffff" });
  const ring = new Group();
  function createSlot(number) {
    const anchor = new Group();
    anchor.name = "GEM_SLOT_" + number;
    anchor.userData = {
      memora_role: "gem_slot", memora_gem: "round_brilliant",
      memora_base_diameter_mm: 1.7, memora_allowed_diameters_mm: "1.3,1.7,1.8",
    };
    const stone = new Mesh(geometry, material);
    const setting = new Mesh(geometry, material);
    stone.name = "GEMSTONE_" + number;
    setting.name = "GEM_SETTING_" + number;
    stone.visible = false;
    setting.visible = false;
    anchor.add(stone, setting);
    ring.add(anchor);
    return { anchor, stone, setting };
  }
  const first = createSlot(1);
  const second = createSlot(2);
  const slots = bindStudioGemstoneSlots(ring, mapping([1, first.anchor.name], [2, second.anchor.name]));
  const preview = showStudioGemstone(slots, { ...sapphire, slotNumber: 2 });
  assert.equal(preview.status, "scaled");
  assert.equal(second.stone.visible, true);
  assert.equal(second.setting.visible, true);
  assert.equal(first.stone.visible, false);
  assert.notEqual(second.stone.material, material);
  assert.equal(second.stone.material.color.getHexString(), "2973c8");
  assert.equal(material.color.getHexString(), "ffffff");
  const neighbor = showStudioGemstone(slots, { ...sapphire, slotNumber: 1 }, true);
  assert.equal(first.stone.visible, true);
  assert.equal(second.stone.visible, true);
  preview.clear();
  preview.clear();
  assert.equal(first.stone.visible, true);
  assert.equal(second.stone.visible, false);
  assert.equal(second.setting.visible, false);
  assert.equal(second.stone.material, material);
  assert.deepEqual(second.anchor.scale.toArray(), [1, 1, 1]);
  const replacement = showStudioGemstone(slots, { ...sapphire, slotNumber: 2, color: "E" });
  assert.equal(second.stone.material.color.getHexString(), "eef5ff");
  replacement.clear();
  neighbor.clear();
  assert.equal(showStudioGemstone(slots, { ...sapphire, slotNumber: 3 }).reason, "MISSING_ANCHOR");
  ring.visible = false;
  assert.equal(showStudioGemstone(slots, sapphire).reason, "HIDDEN_PARENT");
  ring.visible = true;
  first.stone.material = new MeshBasicMaterial();
  assert.equal(showStudioGemstone(slots, sapphire).reason, "UNSUPPORTED_MATERIAL");
  first.stone.material.dispose();
  first.stone.material = material;

  first.anchor.remove(first.setting);
  assert.equal(showStudioGemstone(bindStudioGemstoneSlots(ring, mapping([1, first.anchor.name])), sapphire).reason, "MISSING_SETTING_MESH");
  first.anchor.remove(first.stone);
  assert.equal(showStudioGemstone(bindStudioGemstoneSlots(ring, mapping([1, first.anchor.name])), sapphire).reason, "MISSING_STONE_MESH");
  first.anchor.userData.memora_gem = "princess";
  assert.equal(showStudioGemstone(bindStudioGemstoneSlots(ring, mapping([1, first.anchor.name])), sapphire).reason, "INVALID_ANCHOR_METADATA");
  const duplicate = new Group();
  duplicate.name = first.anchor.name;
  ring.add(duplicate);
  assert.equal(showStudioGemstone(bindStudioGemstoneSlots(ring, mapping([1, first.anchor.name])), sapphire).reason, "AMBIGUOUS_ANCHOR");
  material.dispose();
  geometry.dispose();
});
