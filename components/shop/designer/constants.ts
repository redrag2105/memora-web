import { Fingerprint, Heart, Mic } from "lucide-react";

export const PANEL_CHROME = 64;
export const PANEL_DURATION = 0.55;
export const PANEL_EASE = "power3.inOut";
export const STEP_DURATION = 0.35;
export const HAND_RING_SRC = "/models/hand_ring.png?v=hand-only-20260724-1245";

/** Fixed ring framing — does not shrink when the bottom panel opens. */
export const RING_MOTION_DEFAULT = { scale: 1.16, y: 0 } as const;

/** Pointer + press feedback for designer chrome controls. */
export const pressable =
  "cursor-pointer transition-[transform,opacity,colors,border-color,background-color] duration-200 ease-out active:scale-95 disabled:cursor-not-allowed disabled:active:scale-100";

export const BIO_ICONS = {
  fingerprint: Fingerprint,
  heartbeat: Heart,
  soundwave: Mic,
} as const;
