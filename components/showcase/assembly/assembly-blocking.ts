import { Box3, Euler, Matrix4, Quaternion, Vector3 } from "three";

export const boxRingAngle = 1.14;
export const boxRingScale = .295;
export const seatElevation = .238;
export const boxInteriorCeiling = .815;
export const cargoBoxScale = .41;
export const cargoFloor = .612;
export const cargoRear = -1.57;
export const cargoDepth = -.71;
export const cargoOpeningWidth = 1.016;
export const cargoOpeningHeight = .775;
export const boxSize = [2.06, .965, 1.96] as const;

export function fitSeat(bounds: Box3) {
  const matrix = new Matrix4().compose(new Vector3(),
    new Quaternion().setFromEuler(new Euler(boxRingAngle, 0, 0)), new Vector3().setScalar(boxRingScale));
  const seated = bounds.clone().applyMatrix4(matrix);
  const center = seated.getCenter(new Vector3());
  const anchor = new Vector3(-center.x, seatElevation - seated.min.y, -center.z);
  const seat = seated.translate(anchor);
  if (seat.max.y >= boxInteriorCeiling || seat.max.x >= .85 || seat.max.z >= .63) {
    throw new Error("The published Signet exceeds the presentation insert");
  }
  return { anchor, bounds: seat };
}
