import assert from "node:assert/strict";
import test from "node:test";
import { CartRemovalScopeChanged, cartRemovalMessage, removeCartSelection } from "./catalog/cart-removal.ts";
import { retainCartSelection } from "./catalog/cart-selection.ts";

function fixture({ fail, recover, signal = new AbortController().signal } = {}) {
  let cart = { id: "current", items: ["a", "b", "c", "d"].map((draftId) => ({ draftId, key: "revision-0" })) };
  const calls = [];
  let reads = 0;
  function deleteItem(id) {
    cart = { ...cart, items: cart.items.filter(({ draftId }) => draftId !== id)
      .map((item) => ({ ...item, key: `revision-${calls.length}` })) };
  }
  return {
    calls,
    run: (ids, overrides = {}) => removeCartSelection({
      ids, initial: cart, signal, view: (value) => value,
      canRemove: (value, id) => Boolean(value.items.find(({ draftId }) => draftId === id)?.key),
      read: async () => (++reads > 1 && recover ? recover(cart) : cart),
      remove: async (value, id) => {
        assert.equal(value, cart);
        calls.push([id, value.items.find(({ draftId }) => draftId === id).key]);
        const problem = fail?.(id, deleteItem);
        if (problem) throw problem;
        deleteItem(id);
        return cart;
      },
      failure: (error) => error.message === "stale key" ? "changed" : error.message === "expired" ? "session" : "stop",
      ...overrides,
    }),
  };
}

test("removes exactly the confirmed one, two or three IDs and uses fresh keys in order", async () => {
  for (const count of [1, 2, 3]) {
    const { run, calls } = fixture();
    const selected = ["a", "b", "c"].slice(0, count);
    const result = await run([...selected, "a"]);
    assert.deepEqual(calls, selected.map((id, index) => [id, `revision-${index}`]));
    assert.equal(result.removed, count);
    assert.equal(result.failed, 0);
    assert.ok(result.cart.items.some(({ draftId }) => draftId === "d"));
  }
});

test("stale key leaves that ring selected and continues only after verifying the current cart", async () => {
  const { run, calls } = fixture({ fail: (id) => id === "b" && new Error("stale key") });
  const selected = ["a", "b", "c"];
  const result = await run(selected);
  assert.deepEqual(calls, [["a", "revision-0"], ["b", "revision-1"], ["c", "revision-1"]]);
  assert.deepEqual(retainCartSelection(selected, result.cart.items), ["b"]);
  assert.equal(cartRemovalMessage(result.removed, result.failed), "2 rings removed. 1 ring couldn't be removed.");
});

test("an uncertain write is reconciled without replay or additional mutations", async () => {
  const { run, calls } = fixture({ fail: (id, remove) => { remove(id); return new Error("timed out"); } });
  const result = await run(["a", "b", "c"]);
  assert.deepEqual(calls, [["a", "revision-0"]]);
  assert.equal(result.removed, 1);
  assert.equal(result.failed, 2);
  assert.deepEqual(retainCartSelection(["a", "b", "c"], result.cart.items), ["b", "c"]);
});

test("unverified readback keeps the last confirmed cart and requires a refresh", async () => {
  const { run, calls } = fixture({ fail: () => new Error("timed out"), recover: () => { throw new Error("offline"); } });
  const result = await run(["a", "b"]);
  assert.equal(result.refreshRequired, true);
  assert.equal(result.removed, 0);
  assert.equal(result.failed, 2);
  assert.equal(calls.length, 1);
});

test("missing removal authorization blocks the batch and cancellation sends no writes", async () => {
  const { run, calls } = fixture();
  assert.equal((await run(["a", "b"], { canRemove: (_, id) => id !== "b" })).failed, 2);
  assert.equal(calls.length, 0);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(run(["a"], { signal: controller.signal }), { name: "AbortError" });
  assert.equal(calls.length, 0);
});

test("a changed cart or expired session stops further writes and cannot publish the old cart", async () => {
  const expired = fixture({ fail: () => new Error("expired") });
  await assert.rejects(expired.run(["a", "b"]), CartRemovalScopeChanged);
  assert.equal(expired.calls.length, 1);
  const replacement = fixture({ fail: () => new Error("stale key"), recover: (cart) => ({ ...cart, id: "replacement" }) });
  await assert.rejects(replacement.run(["a", "b"]), CartRemovalScopeChanged);
  assert.equal(replacement.calls.length, 1);
});
