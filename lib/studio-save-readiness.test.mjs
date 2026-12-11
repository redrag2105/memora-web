import assert from "node:assert/strict";
import test from "node:test";
import { studioConfigurationIssue } from "./catalog/studio-save-readiness.ts";
import { studioGemstonePositions } from "./catalog/studio-gemstones.ts";

const ready = { material: "ready", gemstones: "ready", incompatible: false, missingRequired: false, validSize: true, validPackage: true };

test("pending and unavailable gemstone catalogs stay distinct from incompatible selections", () => {
  for (const gemstones of ["loading", "unavailable"]) {
    const issue = studioConfigurationIssue({ ...ready, gemstones, incompatible: true, missingRequired: true });
    assert.equal(issue.step, "gemstone");
    assert.match(issue.message, gemstones === "loading" ? /checking/i : /temporarily unavailable/i);
  }
  const issue = studioConfigurationIssue({ ...ready, incompatible: true });
  assert.equal(issue.message, "Review the selected gemstone for this material.");
  assert.equal(issue.priceLabel, "Review gemstone to update price");
});

test("each invalid field has a specific recovery step and a complete configuration can request a quote", () => {
  assert.equal(studioConfigurationIssue(ready), undefined);
  for (const [input, step] of [
    [{ material: "out-of-stock" }, "material"],
    [{ missingRequired: true }, "gemstone"],
    [{ validSize: false }, "size"],
    [{ validPackage: false }, "package"],
  ]) {
    assert.equal(studioConfigurationIssue({ ...ready, ...input }).step, step);
  }
});

test("variant lookup retains an option only at the same supported gemstone position", () => {
  const stock = studioGemstonePositions({ requiredSlots: [1], certifiedSlots: [], standardStones: [
    { variantId: "rose", slotNumber: 1, optionId: "shared" },
    { variantId: "yellow", slotNumber: 1, optionId: "yellow-only" },
    { variantId: "rose", slotNumber: 2, optionId: "yellow-only" },
  ] }, "rose");
  assert.equal(stock[0].required, true);
  assert.deepEqual(stock.map(({ slotNumber, standard }) => [slotNumber, standard.map(({ optionId }) => optionId)]),
    [[1, ["shared"]], [2, ["yellow-only"]]]);
});
