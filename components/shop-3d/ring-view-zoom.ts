/**
 * Shared view-zoom constants for the /design stage.
 * Wheel zoom dollies the 3D ring only — the 2D hand stays fixed.
 *
 * Near max zoom:
 * - Ring lifts in world Y
 * - Look-at must NOT fully chase that lift (otherwise the ring stays
 *   glued over the palm on screen — same bug as tracking RING_BASE_Y)
 * - Dolly/FOV stay conservative so the ring isn't oversized
 */

/** Stage group Y in ring-editor-canvas. */
export const STAGE_GROUP_Y = 0.62;

/** Local Y of the ring inside the stage group at default framing. */
export const RING_BASE_Y = 0.88;

/**
 * Dolly range — near plane is 0.3 closer for a larger max zoom size.
 */
export const CAM_Z_MIN = 1.65;
export const CAM_Z_MAX = 5.25;
export const CAM_Z_DEFAULT = 2.65;

export const CAM_X_FAR = 0.02;
export const CAM_X_NEAR = 0;

export const CAM_Y_FAR = 0.9;
export const CAM_Y_NEAR = 1.28;

export const FOV_FAR = 40;
/** Soft FOV tighten at max zoom — readable without oversizing. */
export const FOV_NEAR = 29;

/**
 * Look below the ring (upper-frame placement).
 * Near max: modest bias — clear of the hand, with headroom to spin face-on.
 */
export const LOOK_BIAS_FAR = 0.3;
export const LOOK_BIAS_MID = 0.08;
export const LOOK_BIAS_NEAR = 0.12;

/**
 * Extra local Y near max zoom — just enough to clear the palm,
 * not a large gap that pushes the crown into the top edge.
 */
export const RING_LIFT_NEAR = 0.35;

/** How much of the lift the look-at ignores (0 = chase fully, 1 = ignore all). */
export const RING_LIFT_LOOK_IGNORE = 0.55;

/** GSAP wheel dolly for the ring camera. */
export const VIEW_ZOOM_DURATION = 0.7;
export const VIEW_ZOOM_EASE = "power3.out";
export const VIEW_ZOOM_WHEEL_SENS = 0.0028;

export function zoomFromCamZ(camZ: number) {
  return (CAM_Z_MAX - camZ) / (CAM_Z_MAX - CAM_Z_MIN);
}

export const DEFAULT_VIEW_ZOOM = zoomFromCamZ(CAM_Z_DEFAULT);

function clamp01(t: number) {
  return Math.min(1, Math.max(0, t));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** Zoom past default → 0..1 (used to ease into inspection framing). */
export function zoomInAmount(zoom: number) {
  const t = clamp01(zoom);
  if (t <= DEFAULT_VIEW_ZOOM) return 0;
  return (t - DEFAULT_VIEW_ZOOM) / Math.max(1e-6, 1 - DEFAULT_VIEW_ZOOM);
}

/**
 * Bias dips mid zoom-in for a closer look, then eases slightly back up
 * near max — clears the palm without parking under the top edge.
 */
export function lookAtYBias(zoom: number) {
  const a = zoomInAmount(zoom);
  if (a < 0.55) {
    return lerp(LOOK_BIAS_FAR, LOOK_BIAS_MID, a / 0.55);
  }
  return lerp(LOOK_BIAS_MID, LOOK_BIAS_NEAR, (a - 0.55) / 0.45);
}

/** Extra ring height — eases in toward max zoom (gentle, not a big leap). */
export function ringLiftForZoom(zoom: number) {
  const a = zoomInAmount(zoom);
  return lerp(0, RING_LIFT_NEAR, a * a);
}

export function lerpCam(a: number, b: number, t: number) {
  return lerp(a, b, clamp01(t));
}
