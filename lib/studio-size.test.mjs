import assert from "node:assert/strict";
import test from "node:test";
import { isStudioSize, studioSizeShortcuts } from "./catalog/studio-size.ts";

test("Studio keeps exact decimal sizes inside the published range", () => {
  const variant = { minSize: 10, maxSize: 14, standardSize: 12 };
  assert.deepEqual(studioSizeShortcuts(variant), [10, 11, 12, 13, 14]);
  assert.equal(isStudioSize("12.37", variant), true);
  assert.equal(isStudioSize("12,37", variant), true);
  for (const value of ["", " ", "NaN", "Infinity", "9.99", "14.01", "12.", "0xc", "1.2e1"]) {
    assert.equal(isStudioSize(value, variant), false);
  }
});

test("Studio shortcuts include published decimal bounds, default and fixed sizes", () => {
  assert.deepEqual(studioSizeShortcuts({ minSize: 10.25, maxSize: 12.5, standardSize: 11.25 }), [10.25, 11, 11.25, 12, 12.5]);
  const fixed = { minSize: 12.5, maxSize: 12.5, standardSize: 12.5 };
  assert.deepEqual(studioSizeShortcuts(fixed), [12.5]);
  assert.equal(isStudioSize("12.5", fixed), true);
  assert.equal(isStudioSize("12", fixed), false);
});
