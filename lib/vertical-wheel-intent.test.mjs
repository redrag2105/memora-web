import assert from "node:assert/strict";
import { test } from "node:test";
import { createVerticalWheelIntent } from "./ui/vertical-wheel-intent.ts";

function wheel(timeStamp, deltaY, options = {}) {
  return { timeStamp, deltaY, deltaX: 0, deltaMode: 0, ctrlKey: false, ...options };
}

test("a trackpad burst advances one slide and the next burst is accepted during the transition", () => {
  const intent = createVerticalWheelIntent(26);
  assert.equal(intent(wheel(0, 10)), undefined);
  assert.equal(intent(wheel(12, 16)), 1);
  assert.equal(intent(wheel(24, 35)), undefined);
  assert.equal(intent(wheel(41, 12)), undefined);
  assert.equal(intent(wheel(108, 100)), 1);
  assert.equal(intent(wheel(128, -100)), -1);
});

test("line wheels accumulate and zoom or horizontal gestures do not advance the carousel", () => {
  const intent = createVerticalWheelIntent(18);
  assert.equal(intent(wheel(0, 100, { ctrlKey: true })), undefined);
  assert.equal(intent(wheel(16, 4, { deltaX: 27 })), undefined);
  assert.equal(intent(wheel(32, 1, { deltaMode: 1 })), undefined);
  assert.equal(intent(wheel(48, 1, { deltaMode: 1 })), 1);
});
