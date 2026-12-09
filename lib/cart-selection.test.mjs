import assert from "node:assert/strict";
import test from "node:test";
import { displayedCartEstimate, retainCartSelection, selectedCartEstimate } from "./catalog/cart-selection.ts";

test("cart refresh retains only eligible selected IDs in selection order", () => {
  const available = [{ draftId: "new" }, { draftId: "one" }, { draftId: "two" }];
  assert.deepEqual(retainCartSelection(["removed", "two", "one"], available), ["two", "one"]);
  assert.deepEqual(retainCartSelection(["one", "one", "two", "new"], available), ["one", "two"]);
  assert.deepEqual(retainCartSelection(["removed"], available), []);
});

test("cart estimates use the preview, preserve a returned zero and never add a partial total", () => {
  const items = [{ draftId: "one", estimatedPrice: 120 }, { draftId: "two", estimatedPrice: 0 }];
  assert.equal(displayedCartEstimate(0), null);
  assert.equal(displayedCartEstimate(100, 0), 0);
  assert.equal(selectedCartEstimate([], items, {}), null);
  assert.equal(selectedCartEstimate(["one", "two"], items, {}), null);
  assert.equal(selectedCartEstimate(["one", "two"], items, { two: { totalEstimatedPrice: 35 } }), 155);
  assert.equal(selectedCartEstimate(["one", "unknown"], items, {}), null);
});
