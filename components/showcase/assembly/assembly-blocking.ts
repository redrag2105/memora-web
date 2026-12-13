import { Box3, Euler, Matrix3, Matrix4, Quaternion, Vector3 } from "three";
import { OBB } from "three/addons/math/OBB.js";

export const boxRingAngle = 1.14;
export const boxRingScale = .295;
export const seatElevation = .238;
export const boxInteriorCeiling = .815;
export const cargoBoxScale = .41;
export const cargoFloor = .612;
export const cargoRear = -1.57;
export const cargoDepth = -.71;
export const cargoWalls = { side: .568, sideThickness: .12, roof: 1.463, roofThickness: .145,
  bulkhead: .58, bulkheadThickness: .105 };
export const cargoOpeningWidth = 2 * (cargoWalls.side - cargoWalls.sideThickness / 2);
export const cargoOpeningHeight = cargoWalls.roof - cargoWalls.roofThickness / 2 - cargoFloor;
export const boxSize = [2.06, .965, 1.96] as const;
export const lidHinge = [0, .384, -.965] as const;
export const cargoApproach = cargoRear - boxSize[0] * cargoBoxScale / 2 - .12;
export const cargoDoorHinge = [cargoRear, .58, -.571] as const;
export const cargoDoorPanel = { size: [.092, .88, 1.14], at: [-.039, .428, .571] } as const;
export const cargoDoorOpen = 2.08;

type Part = { size: [number, number, number]; at: [number, number, number] };
export const lidParts: Part[] = [
  { size: [2.06, .13, 1.96], at: [0, boxSize[1] - .449, .965] },
  { size: [2.02, .45, .12], at: [0, .233, .06] },
  { size: [2.02, .45, .12], at: [0, .233, 1.87] },
  { size: [.12, .45, 1.78], at: [-.954, .233, .965] },
  { size: [.12, .45, 1.78], at: [.954, .233, .965] },
  { size: [1.82, .053, 1.73], at: [0, boxInteriorCeiling - .3575, .965] },
];

function partBounds(
  part: { size: readonly number[]; at: readonly number[] }, hinge: readonly number[], transform: Matrix4,
) {
  const center = new Vector3().fromArray(part.at).applyMatrix4(transform).add(new Vector3().fromArray(hinge));
  return new OBB(center, new Vector3().fromArray(part.size).multiplyScalar(.5), new Matrix3().setFromMatrix4(transform));
}

export function lidSweepClear(bounds: Box3) {
  const ring = new OBB().fromBox3(bounds);
  const rotation = new Matrix4();
  for (let sample = 0; sample <= 100; sample++) {
    rotation.makeRotationX(-1.94 * (1 - sample / 100));
    if (lidParts.some((part) => partBounds(part, lidHinge, rotation).intersectsOBB(ring))) return false;
  }
  return true;
}

export function cargoClearances() {
  const [length, height, width] = boxSize.map((dimension) => dimension * cargoBoxScale);
  const half = new Vector3(length, height, width).multiplyScalar(.5);
  const seated = new OBB(new Vector3(cargoDepth, cargoFloor + half.y, 0), half);
  const rotation = new Matrix4();
  let doorClear = true, passageClear = true;
  for (let i = 0; i <= 100; i++) {
    rotation.makeRotationY(-cargoDoorOpen * i / 100);
    if (partBounds(cargoDoorPanel, cargoDoorHinge, rotation).intersectsOBB(seated)) doorClear = false;
    const crossing = new OBB(new Vector3(cargoApproach + (cargoDepth - cargoApproach) * i / 100, cargoFloor + half.y, 0), half);
    rotation.makeRotationY(-cargoDoorOpen);
    if (partBounds(cargoDoorPanel, cargoDoorHinge, rotation).intersectsOBB(crossing)) passageClear = false;
  }
  return { side: (cargoOpeningWidth - width) / 2, top: cargoOpeningHeight - height,
    rear: cargoDepth - half.x - cargoRear,
    front: cargoWalls.bulkhead - cargoWalls.bulkheadThickness / 2 - cargoDepth - half.x, doorClear, passageClear };
}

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
  if (!lidSweepClear(seat)) throw new Error("The lid sweep intersects the published Signet");
  return { anchor, bounds: seat };
}
