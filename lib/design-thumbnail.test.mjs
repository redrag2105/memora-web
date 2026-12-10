import assert from "node:assert/strict";
import test from "node:test";
import { describeCartDesign, designPreviewKey } from "./catalog/design-thumbnail.ts";
import { confirmedCartDesignUpdate } from "./catalog/cart-design.ts";

const variantId = "891565ba-d043-4f6a-b45c-9f8ea6e1ced0";
const alternateId = "4b7f41e6-1960-4abb-abea-8e8fe3d46425";
const optionId = "986f32a9-9fd5-46e3-aa4d-9a83119f7127";
const privateId = "ad6095d0-6929-4317-9418-1e00de6275d3";
const templateCode = "BAR_001_SW";

test("thumbnail identity follows the saved variant and stable gemstone slots without any private references", () => {
  const stone = { slotNumber: 1, gemstoneOptionId: optionId, certifiedGemstoneId: privateId };
  const other = { ...stone, slotNumber: 2, gemstoneOptionId: alternateId };
  const preview = describeCartDesign(templateCode, variantId, [stone, other]);
  assert.deepEqual(preview.stones[0], { slotNumber: 1, optionId, certified: true });
  assert.equal(JSON.stringify(preview).includes(privateId), false);
  assert.equal(designPreviewKey(preview), designPreviewKey(describeCartDesign(templateCode, variantId, [other, stone])));
  assert.notEqual(designPreviewKey(preview), designPreviewKey(describeCartDesign(templateCode, alternateId, [stone, other])));
  assert.notEqual(designPreviewKey(preview), designPreviewKey(describeCartDesign(templateCode, variantId, [{ ...stone, slotNumber: 3 }, other])));
  assert.equal(describeCartDesign(templateCode, variantId, [stone, stone]), undefined);
});

test("only an authoritative newer revision can advance the baseline for the same draft and price", () => {
  const revision = "2026-12-10T00:00:00.000Z";
  const receipt = { draftId: privateId, revision: "2026-12-10T00:00:01.000Z", estimatedPrice: 7200000 };
  assert.deepEqual(confirmedCartDesignUpdate(receipt, privateId, revision, receipt.estimatedPrice), receipt);
  for (const invalid of [{ ...receipt, revision }, { ...receipt, revision: undefined }, { ...receipt, draftId: variantId },
    { ...receipt, estimatedPrice: 1 }, { ...receipt, unrelated: true }]) {
    assert.equal(confirmedCartDesignUpdate(invalid, privateId, revision, receipt.estimatedPrice), undefined);
  }
});
