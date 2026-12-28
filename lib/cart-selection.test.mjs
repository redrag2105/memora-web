import assert from "node:assert/strict";
import test from "node:test";
import { allCartDraftIds, canSelectAccountRing, cartCheckoutBlock, cartItemEstimate, cartSelectionMode, displayedCartEstimate, retainCartSelection,
  selectAllState, selectedCartEstimate, toggleCartSelection } from "./catalog/cart-selection.ts";

test("cart refresh retains only eligible selected IDs in selection order", () => {
  const available = [{ draftId: "new" }, { draftId: "one" }, { draftId: "two" }];
  assert.deepEqual(retainCartSelection(["removed", "two", "one"], available), ["two", "one"]);
  assert.deepEqual(retainCartSelection(["one", "one", "two", "new"], available), ["one", "two", "new"]);
  assert.deepEqual(retainCartSelection(["removed"], available), []);
});

test("Bag does not display a saved or revised amount for an invalid selected item", () => {
  const first = { draftId: "first", estimatedPrice: 120 };
  const second = { draftId: "second", estimatedPrice: 80 };
  assert.equal(cartItemEstimate(first, { isValid: true, totalEstimatedPrice: 130 }), 130);
  assert.equal(cartItemEstimate(first, { isValid: false, totalEstimatedPrice: 130 }), null);
  assert.equal(cartItemEstimate({ ...first, inStock: false }), null);
  assert.equal(selectedCartEstimate(["first", "second"], [first, {
    ...second, estimatedPrice: cartItemEstimate(second, { isValid: false }),
  }], {}), null);
});

test("management selection supports five rings, mixed state, clear and retained order", () => {
  const items = ["a", "b", "c", "d", "e"].map((draftId) => ({ draftId }));
  let selected = [];
  assert.equal(cartSelectionMode(selected.length), "EMPTY");
  assert.equal(selectAllState(selected, items), false);
  for (const { draftId } of items) {
    selected = toggleCartSelection(selected, draftId, items);
    assert.equal(cartSelectionMode(selected.length), "CHECKOUT");
  }
  assert.equal(selectAllState(selected, items), true);
  assert.deepEqual(allCartDraftIds([...items, items[0]]), selected);
  assert.deepEqual(toggleCartSelection(selected, "unknown", items), selected);
  selected = toggleCartSelection(selected, "b", items);
  assert.equal(selectAllState(selected, items), "mixed");
  assert.deepEqual(retainCartSelection(selected, items.slice(1)), ["c", "d", "e"]);
  assert.equal(selectAllState([], items), false);
  assert.equal(selectAllState(["b"], []), true);
  assert.equal(selectAllState(["b"], [{ draftId: "a" }]), "mixed");
  assert.deepEqual(toggleCartSelection(["a", "b"], "c", items, 2), ["a", "b"]);
});

test("a removable ring can be managed without checkout authorization", () => {
  const items = [{ draftId: "a", estimatedPrice: 100, canCheckout: true }, { draftId: "b", estimatedPrice: 200, canCheckout: false }];
  assert.equal(canSelectAccountRing({ removeKey: "current" }), true);
  assert.equal(canSelectAccountRing({ reviewKey: "current" }), true);
  assert.equal(canSelectAccountRing({}), false);
  assert.equal(cartCheckoutBlock(["a"], items, {}, 100), undefined);
  assert.equal(cartCheckoutBlock(["a", "b"], items, {}, 300), "A selected ring needs your review.");
  assert.match(cartCheckoutBlock(["a"], items, { a: { isValid: false, issues: [{ code: "OUT_OF_STOCK" }] } }, 100), /unavailable material/);
  assert.match(cartCheckoutBlock(["a"], items, { a: { isValid: false, issues: [{ code: "PRICE_CHANGED" }] } }, 100), /updated estimate/);
  assert.match(cartCheckoutBlock(["a"], items, { a: { isValid: false, unavailable: true } }, 100), /couldn’t be verified/);
  assert.match(cartCheckoutBlock(["a"], items, {}, null), /estimate is missing/);
  assert.equal(selectedCartEstimate(["a", "a"], items, {}), null);
  assert.equal(selectedCartEstimate(["a", "b", "c"], [...items, { draftId: "c", estimatedPrice: 10 }], {}), 310);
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
