import assert from "node:assert/strict";
import test from "node:test";
import { toast } from "sonner";
import { customerToast } from "./ui/customer-toast.ts";

test("matching notification text does not replace unrelated actions", () => {
  const destinations = [];
  const first = customerToast.success("Added to your bag.", {
    action: { label: "View bag", onClick: () => destinations.push("first") },
  });
  const second = customerToast.success("Added to your bag.", {
    action: { label: "View bag", onClick: () => destinations.push("second") },
  });
  assert.notEqual(first, second);
  for (const id of [first, second]) toast.getToasts().find((entry) => entry.id === id).action.onClick();
  assert.deepEqual(destinations, ["first", "second"]);
});

test("an explicit operation ID replaces its loading state and keeps the latest action", () => {
  const id = "studio-save:independent-fixture";
  assert.equal(customerToast.loading("Saving draft…", { id }), id);
  assert.equal(customerToast.success("Draft saved.", { id }), id);
  const entries = toast.getToasts().filter((entry) => entry.id === id);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].type, "success");
  assert.equal(entries[0].duration, 3600);
});
