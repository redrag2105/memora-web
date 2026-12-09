import assert from "node:assert/strict";
import test from "node:test";
import { studioGemstonePositions } from "./catalog/studio-gemstones.ts";

test("Studio groups the exact variant's standard and certified options by position", () => {
  const a = { variantId: "chosen", slotNumber: 1, optionId: "sapphire", name: "Sapphire" };
  const b = { ...a, slotNumber: 2, inStock: false };
  const c = { variantId: "chosen", slotNumber: 2, optionId: "diamond", name: "Diamond", shape: "ROUND" };
  const d = { ...c, slotNumber: 3 };
  const result = studioGemstonePositions({
    standardStones: [{ ...a, variantId: "other", slotNumber: 0 }, b, a],
    certifiedSlots: [2, 3, 5],
    certifiedOptions: [d, c, { ...c, variantId: "other", slotNumber: 5 }, { ...c, slotNumber: 4 }],
  }, "chosen");
  assert.deepEqual(result, [
    { slotNumber: 1, standard: [a], certified: [] },
    { slotNumber: 2, standard: [b], certified: [c] },
    { slotNumber: 3, standard: [], certified: [d] },
  ]);
});

test("Studio does not expose an empty or unmapped certified position", () => {
  assert.deepEqual(studioGemstonePositions({
    certifiedSlots: [0, 2],
    certifiedOptions: [{ variantId: "wrong", slotNumber: 0, optionId: "stone" }],
  }, "chosen"), []);
});
