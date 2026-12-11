import { Vector3 } from "three";

/** Project a pointer in screen space onto the ring's virtual sphere. */
export function projectRingDrag(x: number, y: number, radius: number, point: Vector3) {
  point.set(x / radius, -y / radius, 0);
  const distance = point.lengthSq();
  if (distance > 1) return point.normalize();
  point.z = Math.sqrt(1 - distance);
  return point;
}
