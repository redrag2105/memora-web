/** Section 2 — slides, master texture, copy & metrics */

export const MORPH_IMAGES = {
  slide1: "/image/ring-engraving.jpg",
  slide2: "/image/ring-fingerprint-gold.jpeg",
  slide3: "/image/ring-finished.png",
  master: "/image/ring-rose-gold.png",
} as const;

export const MORPH_STORY_A =
  "Every ring begins as an idea — refined in Ring Studio, perfected at the atelier, and preserved forever in a private memory card.";

export const MORPH_STORY_B =
  "Fingerprint and voice — collected through their supported channels and engraved in gold with micron-level precision, unique to you alone.";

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
