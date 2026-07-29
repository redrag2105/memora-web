import type * as THREE from "three";
import type { EngravableBio, RingStudioConfig } from "./ring-studio-config";

/** Dedicated engraving meshes expected on catalog GLBs. */
export const FINGERPRINT_SURFACE_MESH = "finger_print_surface";
export const SOUNDWAVE_SURFACE_MESH = "sound_wave_surface";

export type BiometricTexturePack = {
  overlay: string;
  alpha: string;
  heightmap: string;
  normal: string;
  roughness: string;
  ao: string;
};

/** Default approved sample textures served from `/public`. */
export const DEFAULT_FINGERPRINT_TEXTURES: BiometricTexturePack = {
  overlay: "/fingerprint/fingerprint_overlay.png",
  alpha: "/fingerprint/fingerprint_alpha.png",
  heightmap: "/fingerprint/fingerprint_heightmap.png",
  normal: "/fingerprint/fingerprint_normal.png",
  roughness: "/fingerprint/fingerprint_roughness.png",
  ao: "/fingerprint/fingerprint_ao.png",
};

export const DEFAULT_SOUNDWAVE_TEXTURES: BiometricTexturePack = {
  overlay: "/soundwave/soundwave_overlay.png",
  alpha: "/soundwave/soundwave_alpha.png",
  heightmap: "/soundwave/soundwave_heightmap.png",
  normal: "/soundwave/soundwave_normal.png",
  roughness: "/soundwave/soundwave_roughness.png",
  ao: "/soundwave/soundwave_ao.png",
};

export function getDefaultTexturePack(
  surface: EngravableBio,
): BiometricTexturePack {
  return surface === "soundwave"
    ? DEFAULT_SOUNDWAVE_TEXTURES
    : DEFAULT_FINGERPRINT_TEXTURES;
}

/** Flat list for `useLoader(TextureLoader, urls)`. */
export const BIOMETRIC_TEXTURE_URLS = [
  DEFAULT_FINGERPRINT_TEXTURES.heightmap,
  DEFAULT_FINGERPRINT_TEXTURES.normal,
  DEFAULT_FINGERPRINT_TEXTURES.roughness,
  DEFAULT_FINGERPRINT_TEXTURES.ao,
  DEFAULT_FINGERPRINT_TEXTURES.overlay,
  DEFAULT_FINGERPRINT_TEXTURES.alpha,
  DEFAULT_SOUNDWAVE_TEXTURES.heightmap,
  DEFAULT_SOUNDWAVE_TEXTURES.normal,
  DEFAULT_SOUNDWAVE_TEXTURES.roughness,
  DEFAULT_SOUNDWAVE_TEXTURES.ao,
  DEFAULT_SOUNDWAVE_TEXTURES.overlay,
  DEFAULT_SOUNDWAVE_TEXTURES.alpha,
] as const;

export type LoadedBiometricMaps = {
  heightmap: THREE.Texture | null;
  normal: THREE.Texture | null;
  roughness: THREE.Texture | null;
  ao: THREE.Texture | null;
  overlay: THREE.Texture | null;
  alpha: THREE.Texture | null;
};

export function classifySurfaceMesh(name: string): EngravableBio | null {
  const n = name.trim().toLowerCase().replace(/[-\s]+/g, "_");
  if (n === FINGERPRINT_SURFACE_MESH || n === "fingerprint_surface") {
    return "fingerprint";
  }
  if (n === SOUNDWAVE_SURFACE_MESH || n === "soundwave_surface") {
    return "soundwave";
  }
  return null;
}

export function studioEngravingToSurface(
  engraving: RingStudioConfig["engraving"],
): EngravableBio {
  if (engraving === "voice") return "soundwave";
  return "fingerprint";
}
