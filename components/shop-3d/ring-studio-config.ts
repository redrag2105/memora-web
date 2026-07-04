export type RingMetal = "yellow" | "rose" | "white" | "platinum";
export type RingWidth = 2.5 | 3 | 3.5 | 4;
export type RingFinish = "polished" | "satin" | "brushed";
export type RingEngraving = "none" | "fingerprint" | "pulse" | "voice";
export type RingStone = "none" | "diamond" | "sapphire";

export type RingStudioConfig = {
  metal: RingMetal;
  width: RingWidth;
  finish: RingFinish;
  engraving: RingEngraving;
  stone: RingStone;
};

export const DEFAULT_RING_CONFIG: RingStudioConfig = {
  metal: "yellow",
  width: 3,
  finish: "polished",
  engraving: "fingerprint",
  stone: "none",
};

export const RING_METAL_OPTIONS: { id: RingMetal; label: string; hex: string }[] = [
  { id: "yellow", label: "18K Yellow", hex: "#c9ad7a" },
  { id: "rose", label: "14K Rose", hex: "#e8b4a0" },
  { id: "white", label: "18K White", hex: "#e8e6e3" },
  { id: "platinum", label: "Platinum", hex: "#d4d4d8" },
];

export const RING_WIDTH_OPTIONS: RingWidth[] = [2.5, 3, 3.5, 4];

export const RING_FINISH_OPTIONS: { id: RingFinish; label: string }[] = [
  { id: "polished", label: "Polished" },
  { id: "satin", label: "Satin" },
  { id: "brushed", label: "Brushed" },
];

export const RING_ENGRAVING_OPTIONS: { id: RingEngraving; label: string }[] = [
  { id: "none", label: "None" },
  { id: "fingerprint", label: "Fingerprint" },
  { id: "pulse", label: "Heartbeat" },
  { id: "voice", label: "Voice wave" },
];

export const RING_STONE_OPTIONS: { id: RingStone; label: string; hex: string }[] = [
  { id: "none", label: "No stone", hex: "transparent" },
  { id: "diamond", label: "Diamond", hex: "#f5f8ff" },
  { id: "sapphire", label: "Sapphire", hex: "#4a6fa5" },
];

export function getMetalColor(metal: RingMetal) {
  return RING_METAL_OPTIONS.find((m) => m.id === metal)?.hex ?? "#c9ad7a";
}

export function getFinishParams(finish: RingFinish) {
  switch (finish) {
    case "polished":
      return { roughness: 0.14, metalness: 0.96 };
    case "satin":
      return { roughness: 0.38, metalness: 0.9 };
    case "brushed":
      return { roughness: 0.58, metalness: 0.84 };
  }
}

export function getTubeRadius(width: RingWidth) {
  return 0.07 + (width - 2.5) * 0.018;
}

export function buildDesignCode(config: RingStudioConfig, productId: string) {
  const metal = config.metal.slice(0, 2).toUpperCase();
  const finish = config.finish.slice(0, 3).toUpperCase();
  const engr = config.engraving === "none" ? "00" : config.engraving.slice(0, 2).toUpperCase();
  const stone = config.stone === "none" ? "00" : config.stone.slice(0, 2).toUpperCase();
  const width = String(config.width).replace(".", "");
  return `BR-${productId}-${metal}${width}${finish}${engr}${stone}`;
}
