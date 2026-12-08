import {
  GEMSTONE_OPTIONS,
  METAL_OPTIONS,
  type MetalOption,
  type RingDesign,
  type RingStudioConfig,
  type StoneOption,
  getEngravableFromPackage,
  resolveEngravingSource,
} from "@/components/shop-3d/ring-studio-config";
import { formatVND } from "@/lib/formatters";
import { LIFETIME_POLISHING } from "@/lib/prototype/ring-benefit-options";
import { isKnownCertifiedStone } from "@/lib/prototype/certified-gemstones";
import type { CatalogGemstone, CatalogMaterial } from "@/types/catalog";

export type StudioMaterialOption = {
  id: string;
  label: string;
  swatch: string;
  metal: MetalOption;
  roughness?: number;
  metalness?: number;
  pricePerGram: number;
};

export type StudioGemstoneOption = {
  id: string;
  label: string;
  swatch: string;
  stone: StoneOption;
  price: number;
  certificate?: string;
  cut?: string;
  clarity?: string;
};

type MaterialRenderConfig = {
  colorHex?: string;
  roughness?: number;
  metalness?: number;
};

type GemstoneRenderConfig = {
  colorHex?: string;
};

function parseRenderConfig<T extends object>(raw: string | undefined | null): T | null {
  if (!raw?.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function inferMetalOption(text: string): MetalOption {
  const value = text.toLowerCase();
  if (value.includes("rose") || value.includes("hồng") || value.includes("hong")) {
    return "rose-gold";
  }
  if (value.includes("platinum") || value.includes("bạch") || value.includes("bach")) {
    return "platinum";
  }
  if (
    value.includes("white") ||
    value.includes("silver") ||
    value.includes("bạc") ||
    value.includes("bac") ||
    value.includes("trắng") ||
    value.includes("trang")
  ) {
    return "white-gold";
  }
  return "yellow-gold";
}

export function inferStoneOption(text: string): StoneOption {
  const value = text.toLowerCase();
  if (
    value.includes("sapphire") ||
    value.includes("lam ngọc") ||
    value.includes("xanh dương")
  ) {
    return "sapphire";
  }
  if (
    value.includes("diamond") ||
    value.includes("kim cương") ||
    value.includes("kim cuong") ||
    value.includes("cz")
  ) {
    return "diamond";
  }
  // Colored stones still render as a set stone in 3D — prefer sapphire tint for greens/purples.
  if (
    value.includes("emerald") ||
    value.includes("amethyst") ||
    value.includes("lục") ||
    value.includes("tím") ||
    value.includes("tim")
  ) {
    return "sapphire";
  }
  return "diamond";
}

function defaultSwatchForMetal(metal: MetalOption): string {
  return METAL_OPTIONS.find((m) => m.id === metal)?.swatch ?? "#c9a227";
}

function defaultSwatchForStone(stone: StoneOption): string {
  return GEMSTONE_OPTIONS.find((g) => g.id === stone)?.swatch ?? "#f4f7ff";
}

export function materialToStudioOption(
  material: CatalogMaterial,
): StudioMaterialOption {
  const render = parseRenderConfig<MaterialRenderConfig>(material.renderConfig);
  const metal = inferMetalOption(`${material.name} ${material.color}`);
  const swatch =
    render?.colorHex?.trim() ||
    (material.color.startsWith("#") ? material.color : null) ||
    defaultSwatchForMetal(metal);

  return {
    id: material.id,
    label: material.name,
    swatch,
    metal,
    roughness: render?.roughness,
    metalness: render?.metalness,
    pricePerGram: material.currentPricePerGram ?? 0,
  };
}

export function gemstoneToStudioOption(
  gemstone: CatalogGemstone,
): StudioGemstoneOption {
  const render = parseRenderConfig<GemstoneRenderConfig>(gemstone.renderConfig);
  const stone = inferStoneOption(`${gemstone.type} ${gemstone.color}`);
  const swatch =
    render?.colorHex?.trim() ||
    (gemstone.color.startsWith("#") ? gemstone.color : null) ||
    defaultSwatchForStone(stone);

  const caratLabel =
    gemstone.carat > 0 ? ` · ${gemstone.carat}ct` : "";

  return {
    id: gemstone.id,
    label: `${gemstone.type}${caratLabel}`,
    swatch,
    stone,
    price: gemstone.price ?? 0,
    ...(isKnownCertifiedStone(gemstone.id) && {
      certificate: gemstone.certificationCode, cut: gemstone.cut, clarity: gemstone.clarity,
    }),
  };
}

export function buildStudioMaterialOptions(
  materials: CatalogMaterial[] | null | undefined,
): StudioMaterialOption[] {
  if (!materials?.length) {
    return METAL_OPTIONS.map((m) => ({
      id: m.id,
      label: m.label,
      swatch: m.swatch,
      metal: m.id,
      pricePerGram: 0,
    }));
  }
  return materials.map(materialToStudioOption);
}

export function buildStudioGemstoneOptions(
  gemstones: CatalogGemstone[] | null | undefined,
): StudioGemstoneOption[] {
  const available = (gemstones ?? [])
    .filter((g) => g.isAvailable !== false)
    .map(gemstoneToStudioOption);

  // Stones are required in Ring Studio — never offer "None".
  if (available.length > 0) return available;

  return [
    {
      id: "diamond",
      label: "Diamond",
      swatch: defaultSwatchForStone("diamond"),
      stone: "diamond",
      price: 0,
    },
  ];
}

export function defaultCatalogRingDesign(
  productId: string,
  options: {
    materials: StudioMaterialOption[];
    gemstones: StudioGemstoneOption[];
    baseMaterialId?: string;
  },
): RingDesign {
  const preferredMetal =
    options.materials.find((m) => m.id === options.baseMaterialId) ??
    options.materials[0];
  // Match product-detail preview: always start with a real stone.
  const preferredGem =
    options.gemstones.find((g) => g.id !== "none") ?? options.gemstones[0];

  return {
    productId,
    metal: preferredMetal?.id ?? "yellow-gold",
    gemstone: preferredGem?.id ?? "diamond",
    size: "7",
    package: null,
    placement: "outer",
    // Same default placement as collection product detail preview.
    transform: { orbit: 0.15, scale: 1, rotate: 0 },
  };
}

export function designToCatalogStudioConfig(
  design: RingDesign,
  materials: StudioMaterialOption[],
  gemstones: StudioGemstoneOption[],
  modelUrl?: string,
): RingStudioConfig {
  const material =
    materials.find((m) => m.id === design.metal) ?? materials[0];
  const gemstone =
    gemstones.find((g) => g.id === design.gemstone) ?? gemstones[0];

  const source = resolveEngravingSource(design);
  // Keep fingerprint preview visible by default (same as product detail).
  let engraving: RingStudioConfig["engraving"] = "fingerprint";
  if (source === "soundwave") engraving = "voice";
  else if (source === "fingerprint") engraving = "fingerprint";

  const metal: MetalOption = material?.metal ?? "yellow-gold";
  const stone: StoneOption =
    !gemstone || gemstone.id === "none" ? "diamond" : gemstone.stone;

  return {
    modelUrl,
    metal,
    metalColor: material?.swatch,
    finish: "polished",
    finishRoughness: material?.roughness,
    finishMetalness: material?.metalness,
    width: "classic",
    stone,
    stoneColor: gemstone && gemstone.id !== "none" ? gemstone.swatch : undefined,
    engraving,
    engravingPlacement: design.placement,
    engravingTransform: design.transform,
  };
}

export const PACKAGE_ADDON_VND = 85_000;
export const ENGRAVING_ADDON_VND = 60_000;
/** Assumed band weight (g) for metal delta vs base material. */
export const METAL_BAND_GRAMS = 3;

export type CatalogPriceBreakdown = {
  basePrice: number;
  metalDelta: number;
  gemstonePrice: number;
  packageAddon: number;
  engravingAddon: number;
  /** Size is not priced in Ring Studio. */
  sizePriced: false;
  total: number;
  lines: {
    key: "base" | "metal" | "gemstone" | "package" | "engraving" | "maintenance";
    label: string;
    amount: number;
  }[];
};

/** Line-item breakdown matching the Ring Studio pricing formula. */
export function breakdownCatalogDesignPrice(
  basePrice: number,
  design: RingDesign,
  materials: StudioMaterialOption[],
  gemstones: StudioGemstoneOption[],
  baseMaterialId?: string,
): CatalogPriceBreakdown {
  const material = materials.find((m) => m.id === design.metal);
  const gemstone = gemstones.find((g) => g.id === design.gemstone);
  const baseMaterial =
    materials.find((m) => m.id === baseMaterialId) ?? materials[0];

  let metalDelta = 0;
  if (material && baseMaterial && material.id !== baseMaterial.id) {
    const delta = material.pricePerGram - baseMaterial.pricePerGram;
    if (Number.isFinite(delta) && delta !== 0) {
      metalDelta = Math.round(delta * METAL_BAND_GRAMS);
    }
  }

  const gemstonePrice =
    gemstone && gemstone.id !== "none" ? gemstone.price : 0;
  const hasEngraving = getEngravableFromPackage(design.package).length > 0;
  const packageAddon = hasEngraving ? PACKAGE_ADDON_VND : 0;
  const engravingAddon =
    hasEngraving
      ? ENGRAVING_ADDON_VND
      : 0;
  const maintenancePrice = design.maintenancePlan === LIFETIME_POLISHING.code ? LIFETIME_POLISHING.price : 0;

  const total = Math.max(
    0,
    basePrice + metalDelta + gemstonePrice + packageAddon + engravingAddon,
  ) + maintenancePrice;

  const lines: CatalogPriceBreakdown["lines"] = [
    { key: "base", label: "Base price", amount: basePrice },
  ];
  if (metalDelta !== 0) {
    lines.push({
      key: "metal",
      label: `Metal Δ (×${METAL_BAND_GRAMS}g)`,
      amount: metalDelta,
    });
  }
  if (gemstonePrice !== 0) {
    lines.push({
      key: "gemstone",
      label: gemstone?.label ?? "Gemstone",
      amount: gemstonePrice,
    });
  }
  if (packageAddon !== 0) {
    lines.push({
      key: "package",
      label: "Personalization package",
      amount: packageAddon,
    });
  }
  if (engravingAddon !== 0) {
    lines.push({
      key: "engraving",
      label: "Engraving (FP/SW)",
      amount: engravingAddon,
    });
  }
  if (maintenancePrice) lines.push({ key: "maintenance", label: LIFETIME_POLISHING.label, amount: maintenancePrice });

  return {
    basePrice,
    metalDelta,
    gemstonePrice,
    packageAddon,
    engravingAddon,
    sizePriced: false,
    total,
    lines,
  };
}

/** Catalog prices are already VND. */
export function estimateCatalogDesignPrice(
  basePrice: number,
  design: RingDesign,
  materials: StudioMaterialOption[],
  gemstones: StudioGemstoneOption[],
  baseMaterialId?: string,
): number {
  return breakdownCatalogDesignPrice(
    basePrice,
    design,
    materials,
    gemstones,
    baseMaterialId,
  ).total;
}

export function formatCatalogPrice(vnd: number): string {
  return formatVND(vnd);
}

export function materialLabel(
  design: RingDesign,
  materials: StudioMaterialOption[],
): string {
  return materials.find((m) => m.id === design.metal)?.label ?? "";
}

export function gemstoneLabel(
  design: RingDesign,
  gemstones: StudioGemstoneOption[],
): string {
  const option = gemstones.find((g) => g.id === design.gemstone);
  return option?.certificate ? `${option.label} · ${option.certificate}` : option?.label ?? "";
}

export function materialSwatch(
  design: RingDesign,
  materials: StudioMaterialOption[],
): string | null {
  return materials.find((m) => m.id === design.metal)?.swatch ?? null;
}

export function gemstoneSwatch(
  design: RingDesign,
  gemstones: StudioGemstoneOption[],
): string | null {
  return gemstones.find((g) => g.id === design.gemstone)?.swatch ?? null;
}
