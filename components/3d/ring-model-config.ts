/** Canonical BioRing mesh (public/models/ring.glb) */
export const RING_MODEL_PATH = "/models/ring.glb";

/** Band lies in the XZ plane — stand upright, crown facing up */
export const RING_DEFAULT_ROTATION = [
  -Math.PI / 2,
  0,
  0,
] as const satisfies readonly [number, number, number];
