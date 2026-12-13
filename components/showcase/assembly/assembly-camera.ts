import { MathUtils, Vector3, type PerspectiveCamera } from "three";

type Shot = {
  move: [number, number];
  target: [number, number, number];
  eye: [number, number, number];
  desktop: number;
  narrow: number;
};

const shots: Shot[] = [
  { move: [0, 0], target: [-.045, .10, .05], eye: [1.55, 2.18, 5], desktop: 3.69, narrow: 3.19 },
  { move: [.038, .116], target: [-.045, .52, .05], eye: [1.55, 2.53, 5], desktop: 3.31, narrow: 2.80 },
  { move: [.258, .317], target: [-.025, .65, .06], eye: [.85, 4.25, 5], desktop: 3.15, narrow: 2.78 },
  { move: [.466, .529], target: [.24, .16, .11], eye: [1.07, 2.74, 5], desktop: 4.04, narrow: 3.79 },
  { move: [.580, .636], target: [.015, .14, .10], eye: [1.03, 2.69, 5], desktop: 4.46, narrow: 3.96 },
  { move: [.659, .729], target: [.39, .60, -.28], eye: [1.32, 3.43, 5], desktop: 4.49, narrow: 3.81 },
  { move: [.772, .809], target: [.48, .17, -.21], eye: [1.37, 3.30, 5], desktop: 3.92, narrow: 3.36 },
  { move: [.827, .855], target: [1.12, .50, -.12], eye: [-2.6, 1.91, 5.1], desktop: 5.75, narrow: 5.15 },
  { move: [.901, .926], target: [1.43, .40, -.05], eye: [-.60, 1.88, 5.2], desktop: 6.04, narrow: 5.32 },
];

export function positionAssemblyCamera(camera: PerspectiveCamera, progress: number, aspect: number, narrow: boolean,
  focus: Vector3, eye: Vector3) {
  let active = 0;
  for (let index = 1; index < shots.length && progress >= shots[index].move[0]; index++) active = index;
  const shot = shots[active], previous = shots[Math.max(0, active - 1)];
  const blend = active === 0 ? 1 : MathUtils.smootherstep(progress, ...shot.move);
  focus.set(
    MathUtils.lerp(previous.target[0], shot.target[0], blend),
    MathUtils.lerp(previous.target[1], shot.target[1], blend),
    MathUtils.lerp(previous.target[2], shot.target[2], blend),
  );
  eye.set(
    MathUtils.lerp(previous.eye[0], shot.eye[0], blend),
    MathUtils.lerp(previous.eye[1], shot.eye[1], blend),
    MathUtils.lerp(previous.eye[2], shot.eye[2], blend),
  );
  const distance = MathUtils.lerp(5.3, 6, MathUtils.smootherstep(progress, .827, .855));
  const span = narrow ? MathUtils.lerp(previous.narrow, shot.narrow, blend) / aspect
    : MathUtils.lerp(previous.desktop, shot.desktop, blend);
  camera.position.copy(focus).add(eye.setLength(distance));
  camera.lookAt(focus);
  camera.fov = MathUtils.radToDeg(2 * Math.atan(span / (2 * distance)));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
