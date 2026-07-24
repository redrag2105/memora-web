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
  const none: StudioGemstoneOption = {
    id: "none",
    label: "None",
    swatch: "#e8e4dc",
    stone: "none",
    price: 0,
  };

  const available = (gemstones ?? [])
    .filter((g) => g.isAvailable !== false)
    .map(gemstoneToStudioOption);

  return [none, ...available];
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

  return {
    productId,
    metal: preferredMetal?.id ?? "yellow-gold",
    gemstone: "none",
    size: "7",
    package: [],
    engravingSource: null,
    placement: "outer",
    transform: { orbit: 0, scale: 1, rotate: 0 },
  };
}

export function designToCatalogStudioConfig(
  design: RingDesign,
  materials: StudioMaterialOption[],
  gemstones: StudioGemstoneOption[],
): RingStudioConfig {
  const material =
    materials.find((m) => m.id === design.metal) ?? materials[0];
  const gemstone =
    gemstones.find((g) => g.id === design.gemstone) ?? gemstones[0];

  const source = resolveEngravingSource(design);
  let engraving: RingStudioConfig["engraving"] = "none";
  if (source === "fingerprint") engraving = "fingerprint";
  if (source === "soundwave") engraving = "voice";

  const metal: MetalOption = material?.metal ?? "yellow-gold";
  const stone: StoneOption = gemstone?.stone ?? "none";

  return {
    metal,
    metalColor: material?.swatch,
    finish: "polished",
    finishRoughness: material?.roughness,
    finishMetalness: material?.metalness,
    width: "classic",
    stone: gemstone?.id === "none" ? "none" : stone,
    stoneColor: gemstone && gemstone.id !== "none" ? gemstone.swatch : undefined,
    engraving,
    engravingPlacement: design.placement,
    engravingTransform: design.transform,
  };
}

const PACKAGE_ADDON_VND = 85_000;
const ENGRAVING_ADDON_VND = 60_000;

/** Catalog prices are already VND. */
export function estimateCatalogDesignPrice(
  basePrice: number,
  design: RingDesign,
  materials: StudioMaterialOption[],
  gemstones: StudioGemstoneOption[],
  baseMaterialId?: string,
): number {
  const material = materials.find((m) => m.id === design.metal);
  const gemstone = gemstones.find((g) => g.id === design.gemstone);
  const baseMaterial =
    materials.find((m) => m.id === baseMaterialId) ?? materials[0];

  let total = basePrice;

  // Relative metal premium vs the product's base material (~3g band).
  if (material && baseMaterial && material.id !== baseMaterial.id) {
    const delta = material.pricePerGram - baseMaterial.pricePerGram;
    if (Number.isFinite(delta) && delta !== 0) {
      total += Math.round(delta * 3);
    }
  }

  if (gemstone && gemstone.id !== "none") {
    total += gemstone.price;
  }

  total += design.package.length * PACKAGE_ADDON_VND;
  if (getEngravableFromPackage(design.package).length > 0) {
    total += ENGRAVING_ADDON_VND;
  }

  return Math.max(0, total);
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
  return gemstones.find((g) => g.id === design.gemstone)?.label ?? "";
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
