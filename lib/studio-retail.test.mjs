import assert from "node:assert/strict";
import test from "node:test";
import { cartCheckoutHref, readStudioSelection, studioCartHref, studioReturnDestination } from "./catalog/studio-retail.ts";

test("Studio selects up to two distinct cart drafts that belong to the currently loaded cart", () => {
  const first = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
  const second = "9898929b-c9aa-4136-aecb-345098ee3d7c";
  const unrelated = "41274f34-cbce-4ae4-8adc-c1ea0b67bf48";
  const url = studioCartHref(["/cart", first.toUpperCase(), first, second, unrelated]);
  assert.equal(url, `/cart?ring=${first}&ring=${second}`);
  assert.equal(cartCheckoutHref([first, second]), `/checkout?ring=${first}&ring=${second}`);
  for (const origin of ["designs", "studio"]) {
    assert.equal(cartCheckoutHref([first], false, origin), `/checkout?ring=${first}&from=${origin}`);
    assert.equal(cartCheckoutHref([first, second], false, origin), "/cart");
  }
  assert.equal(cartCheckoutHref([first, second, unrelated]), `/checkout?ring=${first}&ring=${second}&ring=${unrelated}`);
  assert.equal(cartCheckoutHref([first, first.toUpperCase()]), "/cart");
  assert.equal(cartCheckoutHref([first, "invalid"]), "/cart");
  assert.equal(cartCheckoutHref(["invalid"]), "/cart");
  assert.deepEqual(readStudioSelection([{ draftId: first }, { draftId: unrelated }], new URL(url, "https://web.example").search),
    [first]);
  assert.deepEqual(readStudioSelection([{ draftId: first }], "?ring=invalid"), []);
});

test("Cart resumes only a recognized Studio page on the same origin", () => {
  const id = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
  const path = `/design/${id}?collection=aurelia&material=YG18K`;
  const cart = new URL(studioCartHref([], path), "https://web.example");
  assert.equal(cart.searchParams.get("studio"), path);
  assert.equal(studioReturnDestination(`/design/edit/${id}?scope=account&next=https://other.example`), `/design/edit/${id}?scope=account`);
  assert.equal(studioReturnDestination(`//other.example/design/${id}`), undefined);
  assert.equal(studioCartHref([], "/profile"), "/cart");
});
