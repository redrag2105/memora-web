import assert from "node:assert/strict";
import test from "node:test";
import { Quaternion, Vector3 } from "three";
import { projectRingDrag } from "./ui/ring-arcball.ts";

test("vertical drag on opposite edges rolls the held side down and center drag pitches", () => {
  const turn = (x) => {
    const start = projectRingDrag(x, 0, 100, new Vector3());
    const end = projectRingDrag(x, 36, 100, new Vector3());
    const rotation = new Quaternion().setFromUnitVectors(start, end);
    assert.ok(start.applyQuaternion(rotation).distanceTo(end) < 1e-10);
    return rotation;
  };
  const right = turn(100);
  const left = turn(-100);
  const center = turn(0);
  assert.ok(right.z < -0.16 && Math.abs(right.x) < 0.01);
  assert.ok(left.z > 0.16 && Math.abs(left.x) < 0.01);
  assert.ok(center.x > 0.16 && Math.abs(center.z) < 0.01);
});
