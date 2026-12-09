import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh, MeshPhysicalMaterial } from "three";
import { bindStudioGemstoneSlots, showStudioGemstone } from "../components/3d/studio-gemstone-model.ts";
import { fitGemstonePreview, readGemstoneAnchors } from "./catalog/gemstone-preview.ts";

const sapphire = {
  name: "Blue Sapphire", slotNumber: 1, shape: "OVAL", color: "ROYAL_BLUE", dimensionLengthMm: 6, dimensionWidthMm: 4,
};

test("gemstone anchors omit engraving nodes and ambiguous mappings", () => {
  assert.deepEqual(readGemstoneAnchors([
    { slotNumber: 1, nodeName: "STONE_LEFT" },
    { slotNumber: 2, nodeName: "STONE_RIGHT" },
    { slotNumber: 2, nodeName: "STONE_RIGHT_EXTRA" },
    { nodeName: "Engrave_Inner_Plane" },
  ]), [{ slotNumber: 1, nodeName: "STONE_LEFT" }]);
});

test("oversize catalog ovals keep their ratio and fit the declared model diameters", () => {
  assert.deepEqual(fitGemstonePreview(sapphire, 1.7, "1.3,1.7,1.8"), {
    color: "#2973c8", scale: 1.8 / 1.7, widthScale: 4 / 6, status: "scaled",
  });
  assert.equal(fitGemstonePreview(sapphire, 1.7, "1.3,1.7,1.8", true).scale, 1);
  assert.equal(fitGemstonePreview(sapphire, undefined, "1.3,1.7,1.8"), undefined);
  assert.equal(fitGemstonePreview({ ...sapphire, shape: "PEAR" }, 1.7, "1.3,1.7,1.8"), undefined);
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
  const slots = bindStudioGemstoneSlots(ring, [
    { slotNumber: 1, nodeName: first.anchor.name }, { slotNumber: 2, nodeName: second.anchor.name },
  ]);
  const preview = showStudioGemstone(slots, { ...sapphire, slotNumber: 2 });
  assert.equal(preview.status, "scaled");
  assert.equal(second.stone.visible, true);
  assert.equal(second.setting.visible, true);
  assert.equal(first.stone.visible, false);
  assert.notEqual(second.stone.material, material);
  assert.equal(second.stone.material.color.getHexString(), "2973c8");
  assert.equal(material.color.getHexString(), "ffffff");
  preview.clear();
  assert.equal(second.stone.visible, false);
  assert.equal(second.setting.visible, false);
  assert.equal(second.stone.material, material);
  assert.deepEqual(second.anchor.scale.toArray(), [1, 1, 1]);
  assert.equal(showStudioGemstone(slots, { ...sapphire, slotNumber: 3 }).status, "unavailable");
  first.anchor.userData.memora_gem = "princess";
  assert.equal(bindStudioGemstoneSlots(ring, [{ slotNumber: 1, nodeName: first.anchor.name }]).size, 0);
  material.dispose();
  geometry.dispose();
});
