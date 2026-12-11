import assert from "node:assert/strict";
import test from "node:test";
import { readMatchedMemoryRing, resolveMemoryRingGemstones } from "./memory-ar-model.ts";

const id = (digit) => `12345678-1234-4abc-a123-12345678901${digit}`;
const ring = {
  ringItemId: id(1), ringItemVersionId: id(2), ringTemplateId: id(3), templateVariantId: id(4),
  materialName: "Vàng hồng 18K", standardSize: 12, targetSize: 13,
  personalizationPackage: "SOUNDWAVE", gemstones: [],
};

test("WebAR accepts only the requested ring from a successful Gateway match", () => {
  const match = { matched: true, ring, scanToken: "a".repeat(64), contents: { private: true } };
  assert.deepEqual(readMatchedMemoryRing(match, id(1)), ring);
  assert.deepEqual(readMatchedMemoryRing({ statusCode: 200, data: match }, id(1)), ring);
  assert.equal(readMatchedMemoryRing(match, id(9)), undefined);
  assert.equal(readMatchedMemoryRing({ ...match, matched: false }, id(1)), undefined);
  assert.equal(readMatchedMemoryRing({ matched: true }, id(1)), undefined);
});

test("WebAR places matched gemstones only when the receipt and catalog determine the slots", () => {
  const option = (optionId, slotNumber, variantId = id(4)) => ({ optionId, slotNumber, variantId, name: "White sapphire" });
  const catalog = { standardStones: [option(id(5), 1), option(id(5), 2), option(id(6), 1), option(id(9), 1, id(8))] };
  const preview = (gemstones) => resolveMemoryRingGemstones({ ...ring, gemstones }, catalog)?.map(({ slotNumber }) => slotNumber);
  const stone = (gemstoneOptionId, quantity, slotNumber) => ({ gemstoneOptionId, quantity, slotNumber });
  assert.deepEqual(preview([stone(id(5), 2)]), [1, 2]);
  assert.deepEqual(preview([stone(id(5), 1), stone(id(6), 1)]), [1, 2]);
  assert.deepEqual(preview([stone(id(5), 1, 2)]), [2]);
  assert.equal(preview([stone(id(5), 1)]), undefined);
  assert.equal(preview([stone(id(9), 1)]), undefined);
});
