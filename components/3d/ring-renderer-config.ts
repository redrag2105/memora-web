import * as THREE from "three";

/** Shared GL + exposure for ring canvases — PBR metals need higher exposure without HDR CDN. */
export const RING_RENDERER_EXPOSURE = {
  hero: 1.78,
  showcase: 1.88,
  livingMemory: 2.05,
  design: 1.92,
} as const;

export function applyRingRendererSettings(
  gl: THREE.WebGLRenderer,
  exposure: number,
) {
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = exposure;
}
