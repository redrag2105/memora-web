import test from "node:test";
import assert from "node:assert/strict";
import { accountCartViewSchema } from "./catalog/account-cart.ts";

const ring = {
  draftId: "50d3c55a-f96b-42c8-91d4-5afae68789ce",
  templateName: "Signet", materialName: "Yellow gold", targetSize: 12,
  estimatedPrice: 6600000, personalizationPackage: "NONE", memoryEnabled: false,
  hasMaintenance: false, gemstoneCount: 0,
};
const quote = {
  draftId: ring.draftId, amount: ring.estimatedPrice, version: 2, explanation: "Hand finishing",
  lines: [{ label: "Gold", amount: 6000000 }, { label: "Finishing", amount: 600000 }],
};

function view(items) {
  return accountCartViewSchema.safeParse({ cart: { items, totalEstimatedPrice: items.length * ring.estimatedPrice } });
}

test("bag keeps catalog items distinct from a priced Custom revision", () => {
  const result = view([{ ...ring, draftId: "4ed112ba-1d06-4a6d-8433-67ac23c52882" }, { ...ring, quote }]);
  assert.equal(result.success, true);
  assert.equal(result.data.cart.items[0].quote, undefined);
  assert.equal(result.data.cart.items[1].quote.version, 2);
});

test("bag does not present another draft’s quote or an inconsistent breakdown", () => {
  for (const invalid of [{ draftId: "4ed112ba-1d06-4a6d-8433-67ac23c52882" }, { version: 0 },
    { lines: quote.lines.slice(1) }, { amount: 1, lines: [{ label: "Gold", amount: 1 }] }]) {
    assert.equal(view([{ ...ring, quote: { ...quote, ...invalid } }]).success, false);
  }
});
