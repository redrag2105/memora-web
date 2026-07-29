export type MetalOption = "yellow-gold" | "white-gold" | "rose-gold" | "platinum";
export type FinishOption = "polished" | "brushed" | "matte";
export type WidthOption = "slim" | "classic" | "bold";
export type StoneOption = "none" | "diamond" | "sapphire";
export type RingSize = "5" | "6" | "7" | "8" | "9" | "10" | "11" | "12";

/** Biometric package options — multi-select yields up to 7 packages. */
export type BioOption = "fingerprint" | "heartbeat" | "soundwave";

/** Engraving that can be cut into the metal. Heartbeat is not engravable on-ring. */
export type EngravableBio = "fingerprint" | "soundwave";

export type EngravingPlacement = "outer" | "inner";

export type EngravingTransform = {
  orbit: number;
  scale: number;
  rotate: number;
};

/** Config consumed by the 3D ring model. */
export type RingStudioConfig = {
  /** Optional GLB URL from catalog product `model3dUrl`. */
  modelUrl?: string;
  metal: MetalOption;
  /** Override from catalog `renderConfig.colorHex` when present. */
  metalColor?: string;
  finish: FinishOption;
  finishRoughness?: number;
  finishMetalness?: number;
  width: WidthOption;
  stone: StoneOption;
  /** Override from catalog gemstone `renderConfig.colorHex` when present. */
  stoneColor?: string;
  stoneTransmission?: number;
  stoneIor?: number;
  stoneRoughness?: number;
  stoneMetalness?: number;
  engraving: "none" | "fingerprint" | "pulse" | "voice";
  engravingPlacement?: EngravingPlacement;
  engravingTransform?: EngravingTransform;
};

/** Full design state for the Nike-style designer + mobile design code. */
export type RingDesign = {
  productId: string;
  /** Catalog material id, or legacy `MetalOption` when using static fallbacks. */
  metal: string;
  /** Catalog gemstone id, `"none"`, or legacy `StoneOption`. */
  gemstone: string;
  size: RingSize;
  package: BioOption[];
  /** Which engravable bio is applied to the ring (required when both FP + SW selected). */
  engravingSource: EngravableBio | null;
  placement: EngravingPlacement;
  transform: EngravingTransform;
};

export const METAL_OPTIONS: { id: MetalOption; label: string; swatch: string }[] = [
  { id: "yellow-gold", label: "Yellow Gold", swatch: "#c9a227" },
  { id: "white-gold", label: "White Gold", swatch: "#d8dde6" },
  { id: "rose-gold", label: "Rose Gold", swatch: "#b76e79" },
  { id: "platinum", label: "Platinum", swatch: "#a8b0bc" },
];

export const GEMSTONE_OPTIONS: { id: StoneOption; label: string; swatch: string }[] = [
  { id: "none", label: "None", swatch: "#e8e4dc" },
  { id: "diamond", label: "Diamond", swatch: "#f4f7ff" },
  { id: "sapphire", label: "Sapphire", swatch: "#3d5a8a" },
];

export const SIZE_OPTIONS: RingSize[] = ["5", "6", "7", "8", "9", "10", "11", "12"];

export const BIO_OPTIONS: {
  id: BioOption;
  label: string;
  description: string;
  engravable: boolean;
}[] = [
  {
    id: "fingerprint",
    label: "FingerPrint",
    description: "Engrave a fingerprint pattern directly on the band.",
    engravable: true,
  },
  {
    id: "heartbeat",
    label: "HeartBeat",
    description: "Capture a pulse for your memory experience (not engraved on-ring).",
    engravable: false,
  },
  {
    id: "soundwave",
    label: "SoundWave",
    description: "Engrave a voice or sound waveform on the band.",
    engravable: true,
  },
];

export const defaultRingDesign = (productId: string): RingDesign => ({
  productId,
  metal: "yellow-gold",
  gemstone: "none",
  size: "7",
  package: [],
  engravingSource: null,
  placement: "outer",
  transform: { orbit: 0, scale: 1, rotate: 0 },
});

export function getEngravableFromPackage(pkg: BioOption[]): EngravableBio[] {
  const out: EngravableBio[] = [];
  if (pkg.includes("fingerprint")) out.push("fingerprint");
  if (pkg.includes("soundwave")) out.push("soundwave");
  return out;
}

export function packageNeedsEngraving(pkg: BioOption[]): boolean {
  return getEngravableFromPackage(pkg).length > 0;
}

/** Package-only heartbeat → design path complete after package step. */
export function packageIsHeartbeatOnly(pkg: BioOption[]): boolean {
  return pkg.length === 1 && pkg[0] === "heartbeat";
}

export function resolveEngravingSource(design: RingDesign): EngravableBio | null {
  const engravable = getEngravableFromPackage(design.package);
  if (engravable.length === 0) return null;
  if (engravable.length === 1) return engravable[0];
  return design.engravingSource;
}

export function designToStudioConfig(design: RingDesign): RingStudioConfig {
  const source = resolveEngravingSource(design);
  let engraving: RingStudioConfig["engraving"] = "none";
  if (source === "fingerprint") engraving = "fingerprint";
  if (source === "soundwave") engraving = "voice";

  const metal = (
    METAL_OPTIONS.some((m) => m.id === design.metal)
      ? design.metal
      : "yellow-gold"
  ) as MetalOption;

  const stone = (
    GEMSTONE_OPTIONS.some((g) => g.id === design.gemstone)
      ? design.gemstone
      : design.gemstone === "none"
        ? "none"
        : "none"
  ) as StoneOption;

  return {
    metal,
    finish: "polished",
    width: "classic",
    stone,
    engraving,
    engravingPlacement: design.placement,
    engravingTransform: design.transform,
  };
}

export const SIZE_METRICS: Record<RingSize, { cir: string; dia: string }> = {
  "5": { cir: "44.2 mm", dia: "14.1 mm" },
  "6": { cir: "46.0 mm", dia: "14.7 mm" },
  "7": { cir: "47.8 mm", dia: "15.2 mm" },
  "8": { cir: "49.6 mm", dia: "15.8 mm" },
  "9": { cir: "51.5 mm", dia: "16.4 mm" },
  "10": { cir: "53.3 mm", dia: "17.0 mm" },
  "11": { cir: "55.1 mm", dia: "17.5 mm" },
  "12": { cir: "56.9 mm", dia: "18.1 mm" },
};

export function isDesignComplete(design: RingDesign): boolean {
  if (design.package.length === 0) return false;
  const engravable = getEngravableFromPackage(design.package);
  if (engravable.length === 0) return true;
  if (engravable.length === 1) return true;
  return design.engravingSource !== null;
}

export function packageLabel(pkg: BioOption[]): string {
  if (pkg.length === 0) return "No package";
  const labels = BIO_OPTIONS.filter((b) => pkg.includes(b.id)).map((b) => b.label);
  return labels.join(" + ");
}

/** Legacy USD-ish estimate used when catalog options are unavailable. */
export function estimateDesignPrice(basePrice: number, design: RingDesign): number {
  let total = basePrice;
  if (design.gemstone === "diamond") total += 180;
  if (design.gemstone === "sapphire") total += 120;
  if (design.metal === "platinum") total += 90;
  if (design.metal === "white-gold" || design.metal === "rose-gold") total += 40;
  total += design.package.length * 85;
  if (resolveEngravingSource(design)) total += 60;
  return total;
}

/** @deprecated Prefer `formatVND` from `@/lib/formatters` for catalog (VND) prices. */
export function formatVnd(usdApprox: number): string {
  const vnd = Math.round(usdApprox * 25_000);
  return `${vnd.toLocaleString("vi-VN")}₫`;
}

export function buildDesignCode(design: RingDesign): string {
  const source = resolveEngravingSource(design) ?? "none";
  const pkg = [...design.package].sort().join("+") || "none";
  const t = design.transform;
  const raw = [
    "BR",
    design.productId,
    design.metal,
    design.gemstone,
    `sz${design.size}`,
    pkg,
    `eng:${source}`,
    design.placement,
    `o${Math.round(t.orbit)}`,
    `s${t.scale.toFixed(2)}`,
    `r${Math.round(t.rotate)}`,
  ].join("|");

  if (typeof window === "undefined") {
    return `BIORING-${btoa(raw).replace(/=+$/, "").slice(0, 16).toUpperCase()}`;
  }
  return `BIORING-${btoa(unescape(encodeURIComponent(raw)))
    .replace(/=+$/, "")
    .slice(0, 20)
    .toUpperCase()}`;
}

export function getMetalColor(metal: MetalOption): string {
  switch (metal) {
    case "yellow-gold":
      return "#c9a227";
    case "white-gold":
      return "#d8dde6";
    case "rose-gold":
      return "#b76e79";
    case "platinum":
      return "#a8b0bc";
  }
}

export function getFinishParams(finish: FinishOption): { roughness: number; metalness: number } {
  switch (finish) {
    case "polished":
      return { roughness: 0.18, metalness: 1 };
    case "brushed":
      return { roughness: 0.42, metalness: 0.92 };
    case "matte":
      return { roughness: 0.68, metalness: 0.85 };
  }
}

export function getTubeRadius(width: WidthOption): number {
  switch (width) {
    case "slim":
      return 0.12;
    case "classic":
      return 0.16;
    case "bold":
      return 0.22;
  }
}

/** @deprecated Prefer defaultRingDesign + designToStudioConfig */
export const defaultRingConfig = (): RingStudioConfig => ({
  metal: "yellow-gold",
  finish: "polished",
  width: "classic",
  stone: "none",
  engraving: "none",
});

/** @deprecated Prefer buildDesignCode(RingDesign) */
export function buildDesignCodeFromConfig(
  productId: string,
  config: RingStudioConfig,
): string {
  const design: RingDesign = {
    ...defaultRingDesign(productId),
    metal: config.metal,
    gemstone: config.stone,
    package:
      config.engraving === "fingerprint"
        ? ["fingerprint"]
        : config.engraving === "voice"
          ? ["soundwave"]
          : config.engraving === "pulse"
            ? ["heartbeat"]
            : [],
    engravingSource:
      config.engraving === "fingerprint"
        ? "fingerprint"
        : config.engraving === "voice"
          ? "soundwave"
          : null,
  };
  return buildDesignCode(design);
}
