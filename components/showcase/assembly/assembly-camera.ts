import { MathUtils, Vector3, type PerspectiveCamera } from "three";
import { assemblyBeats, assemblyScrollAt } from "./assembly-score";

type Shot = {
  move: [number, number];
  target: [number, number, number];
  eye: [number, number, number];
  desktop: number;
  narrow: number;
  /** Phones carry the note below the stage, so the van is centred there instead of offset right. */
  narrowTarget?: [number, number, number];
};

// Each move spans most of the beat that motivates it, so the camera travels with the
// beat's weighted glide and lands just before the contact it frames.
const shots: Shot[] = [
  { move: [0, 0], target: [-.045, .10, .05], eye: [1.55, 2.18, 5], desktop: 3.69, narrow: 3.19 },
  { move: [.012, .200], target: [-.045, .52, .05], eye: [1.55, 2.53, 5], desktop: 3.31, narrow: 2.80 },
  { move: [.244, .375], target: [-.025, .65, .06], eye: [.85, 4.25, 5], desktop: 3.15, narrow: 2.78 },
  { move: [.450, .556], target: [.24, .16, .11], eye: [1.07, 2.74, 5], desktop: 4.04, narrow: 3.79 },
  { move: [.562, .641], target: [.015, .14, .10], eye: [1.03, 2.69, 5], desktop: 4.46, narrow: 3.96 },
  { move: [.644, .742], target: [.39, .60, -.28], eye: [1.32, 3.43, 5], desktop: 4.49, narrow: 3.81 },
  { move: [.750, .809], target: [.48, .17, -.21], eye: [1.37, 3.30, 5], desktop: 3.92, narrow: 3.36 },
  { move: [.810, .864], target: [1.12, .7, -.12], narrowTarget: [2.55, .7, -.12], eye: [-2.6, 1.91, 5.1], desktop: 4.3, narrow: 5.15 },
  { move: [.893, .932], target: [1.43, .6, -.05], narrowTarget: [2.85, .6, -.05], eye: [-.60, 1.88, 5.2], desktop: 4.55, narrow: 5.32 },
];

// While a shot holds, the camera keeps a slow orbit and push-in driven by scroll,
// leaning toward the next shot's side. A following move blends from the drifted
// pose, so the drift carries into the cut instead of resetting. The opening shot
// starts drifting with the first beat, keeping the foundation still identical to
// its poster.
const drift = { orbit: .42, push: .26 };
const azimuth = ({ eye }: Shot) => Math.atan2(eye[0], eye[2]);
const lean = shots.map((shot, index) => {
  const next = shots[index + 1];
  const turn = next ? azimuth(next) - azimuth(shot) : 1;
  return Math.abs(turn) < .01 ? -1 : Math.sign(turn);
});
const driftFrom = shots.map(({ move }, index) => index === 0 ? assemblyBeats[0].from : assemblyScrollAt(move[0]));
const up = new Vector3(0, 1, 0), drifted = new Vector3();

function shotEye(index: number, scroll: number, out: Vector3) {
  const travel = Math.max(0, scroll - driftFrom[index]);
  return out.fromArray(shots[index].eye).applyAxisAngle(up, lean[index] * drift.orbit * travel);
}

function shotSpan(index: number, scroll: number, narrow: boolean, aspect: number) {
  const shot = shots[index];
  const travel = Math.max(0, scroll - driftFrom[index]);
  return (narrow ? shot.narrow / aspect : shot.desktop) * (1 - drift.push * travel);
}

export function positionAssemblyCamera(camera: PerspectiveCamera, progress: number, aspect: number, narrow: boolean,
  focus: Vector3, eye: Vector3, scroll = 0) {
  let active = 0;
  for (let index = 1; index < shots.length && progress >= shots[index].move[0]; index++) active = index;
  const shot = shots[active], back = Math.max(0, active - 1), previous = shots[back];
  const blend = active === 0 ? 1 : MathUtils.smootherstep(progress, ...shot.move);
  const from = narrow && previous.narrowTarget ? previous.narrowTarget : previous.target;
  const to = narrow && shot.narrowTarget ? shot.narrowTarget : shot.target;
  focus.set(MathUtils.lerp(from[0], to[0], blend), MathUtils.lerp(from[1], to[1], blend), MathUtils.lerp(from[2], to[2], blend));
  shotEye(back, scroll, eye).lerp(shotEye(active, scroll, drifted), blend);
  const distance = MathUtils.lerp(5.3, 6, MathUtils.smootherstep(progress, ...shots[7].move));
  const span = MathUtils.lerp(shotSpan(back, scroll, narrow, aspect), shotSpan(active, scroll, narrow, aspect), blend);
  camera.position.copy(focus).add(eye.setLength(distance));
  camera.lookAt(focus);
  camera.fov = MathUtils.radToDeg(2 * Math.atan(span / (2 * distance)));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
