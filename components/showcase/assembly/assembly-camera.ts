import { MathUtils, Vector3, type PerspectiveCamera } from "three";

type Shot = {
  move: [number, number];
  target: [number, number, number];
  eye: [number, number, number];
  desktop: number;
  narrow: number;
  /** Phones carry the note below the stage, so the van is centred there instead of offset right. */
  narrowTarget?: [number, number, number];
};

// The authored shots use pose progress, with a small orbit during reading poses.
const shots: Shot[] = [
  { move: [0, 0], target: [-.045, .10, .05], eye: [1.55, 2.18, 5], desktop: 3.69, narrow: 3.19 },
  { move: [.012, .200], target: [-.045, .52, .05], eye: [1.55, 2.53, 5], desktop: 3.31, narrow: 2.80 },
  { move: [.244, .375], target: [-.025, .64, .06], eye: [.78, 4.28, 5], desktop: 2.72, narrow: 2.63 },
  { move: [.450, .540], target: [.24, .16, .11], eye: [1.07, 2.74, 5], desktop: 4.04, narrow: 3.79 },
  { move: [.540, .582], target: [.49, .22, .22], narrowTarget: [.15, .03, .22], eye: [1.05, 3.22, 5], desktop: 4.17, narrow: 3.53 },
  { move: [.598, .638], target: [.015, .18, .12], eye: [.97, 2.77, 5], desktop: 4.37, narrow: 3.79 },
  { move: [.644, .742], target: [.39, .60, -.28], eye: [1.32, 3.43, 5], desktop: 4.49, narrow: 3.81 },
  { move: [.750, .809], target: [.48, .17, -.21], eye: [1.37, 3.30, 5], desktop: 3.92, narrow: 3.36 },
  { move: [.810, .864], target: [1.12, .7, -.12], narrowTarget: [2.55, .7, -.12], eye: [-2.6, 1.91, 5.1], desktop: 4.3, narrow: 5.15 },
  { move: [.893, .932], target: [1.43, .6, -.05], narrowTarget: [2.85, .6, -.05], eye: [-.60, 1.88, 5.2], desktop: 4.55, narrow: 5.32 },
];

const nextEye = new Vector3();
const vertical = new Vector3(0, 1, 0);

export function positionAssemblyCamera(camera: PerspectiveCamera, progress: number, aspect: number, narrow: boolean,
  focus: Vector3, eye: Vector3, scroll?: number) {
  let active = 0;
  for (let index = 1; index < shots.length && progress >= shots[index].move[0]; index++) active = index;
  const shot = shots[active], back = Math.max(0, active - 1), previous = shots[back];
  const blend = active === 0 ? 1 : MathUtils.smootherstep(progress, ...shot.move);
  const from = narrow && previous.narrowTarget ? previous.narrowTarget : previous.target;
  const to = narrow && shot.narrowTarget ? shot.narrowTarget : shot.target;
  focus.set(MathUtils.lerp(from[0], to[0], blend), MathUtils.lerp(from[1], to[1], blend), MathUtils.lerp(from[2], to[2], blend));
  eye.fromArray(previous.eye).lerp(nextEye.fromArray(shot.eye), blend);
  if (scroll !== undefined) {
    const orbit = Math.sin(scroll * Math.PI) * Math.sin(scroll * 4 * Math.PI);
    eye.applyAxisAngle(vertical, orbit * (narrow ? .035 : .065));
  }
  const distance = MathUtils.lerp(5.3, 6, MathUtils.smootherstep(progress, .810, .864));
  const span = narrow ? MathUtils.lerp(previous.narrow, shot.narrow, blend) / aspect
    : MathUtils.lerp(previous.desktop, shot.desktop, blend);
  // Close in only once the specimen is airborne. Keep the face centred as it fills the shot.
  const macro = MathUtils.smootherstep(progress, .316, .412) * (1 - MathUtils.smootherstep(progress, .445, .494));
  // Reserve the left third for the inscription and keep the shank above the progress rail.
  const wide = narrow ? 0 : MathUtils.smoothstep(aspect, 1, 1.55);
  focus.x -= .46 * wide * macro;
  focus.y -= (narrow ? .28 : .19) * macro;
  const portrait = 1 - MathUtils.smoothstep(aspect, 1, 1.32);
  focus.y += (narrow ? .38 + .25 * MathUtils.smoothstep(aspect, .5, .85) : .85 * portrait) * (1 - MathUtils.smootherstep(progress, 0, .12));
  const pair = MathUtils.smootherstep(progress, .46, .55) * (1 - MathUtils.smootherstep(progress, .644, .74));
  const safeSpan = narrow ? Math.max(span, 4.25 + 1.45 * pair) : Math.max(span, 2.94 / aspect);
  const framing = safeSpan * (1 - macro * (narrow ? .12 : .16 * wide));
  camera.position.copy(focus).add(eye.setLength(distance));
  camera.lookAt(focus);
  camera.fov = MathUtils.radToDeg(2 * Math.atan(framing / (2 * distance)));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
