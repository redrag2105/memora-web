/** Section 2 — slides, master texture, copy & metrics */

export const MORPH_IMAGES = {
  slide1: "/image/khac.jpg",
  slide2: "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
  slide3: "/image/hoanthanh.png",
  master: "/image/f7a0d28e-651c-4a85-ab8e-81263210534e.jpg",
} as const;

export const MORPH_STORY_A =
  "Every ring begins as an idea — refined in Ring Studio, perfected at the atelier, and preserved forever in a private memory card.";

export const MORPH_STORY_B =
  "Fingerprint, heartbeat, and voice — captured at the atelier and engraved in gold with micron-level precision, unique to you alone.";

/** @deprecated Use MORPH_STORY_A */
export const MORPH_STORY = MORPH_STORY_A;

export const MORPH_SLOGAN = {
  line1: "Crafted for",
  line2: "forever",
} as const;

export const MORPH_SCROLL_HINT = "Scroll to explore";

export type MorphMetric = {
  id: string;
  label: string;
  value: number;
  suffix: string;
  decimals: number;
};

export const MORPH_METRICS: MorphMetric[] = [
  { id: "designs", label: "Designs", value: 10, suffix: "K+", decimals: 0 },
  { id: "ateliers", label: "Ateliers", value: 7, suffix: "", decimals: 0 },
  { id: "memories", label: "Memories", value: 35, suffix: "K+", decimals: 0 },
];
