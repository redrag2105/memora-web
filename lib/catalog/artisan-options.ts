import { z } from "zod";
import { placementDimensionsSchema, stoneAppearanceSchema, type StoneAppearance } from "../design-geometry/custom-placement.ts";
import { publicCatalogMaterialCodeSchema, publicCatalogMaterialNames } from "./public-catalog.ts";

const fixtureVersion = "artisan-samples-v1";
const cabinetArtwork = (name: string) => `/showcase/atelier/gemstone-cabinet/${name}.webp`;
export const cutArtwork = { round: cabinetArtwork("round"), oval: cabinetArtwork("oval"), square: cabinetArtwork("square") } as const;
export const settingArtwork = { prongs: cabinetArtwork("prongs"), flush: cabinetArtwork("flush"), rim: "/showcase/aftercare/stone-setting.webp" } as const;
export const artisanFinish = z.enum(["polished", "brushed", "hammered"]);
export const artisanMaterial = z.union([publicCatalogMaterialCodeSchema, z.literal("SILVER_SAMPLE")]);

const materialColors = {
  YG18K: ["yellow", "#d9ae5e"],
  RG18K: ["rose", "#e0a18c"],
  WG14K: ["white", "#e5e2dc"],
  WG18K: ["white", "#e3dfd7"],
  PT950: ["white", "#d8dde1"],
  SILVER_SAMPLE: ["white", "#cbd4db"],
} as const satisfies Record<z.infer<typeof artisanMaterial>, readonly [string, string]>;
const materials = publicCatalogMaterialCodeSchema.options.map((id) => ({
  id, name: publicCatalogMaterialNames[id], artwork: materialColors[id][0], color: materialColors[id][1],
}));
export const artisanCapabilities = {
  kind: "fixture",
  version: fixtureVersion,
  materials: [...materials, { id: "SILVER_SAMPLE", name: "Silver", artwork: materialColors.SILVER_SAMPLE[0], color: materialColors.SILVER_SAMPLE[1] }],
  // Presentation only. Even a polished material still needs a verified product capability.
  finishes: [
    { id: "polished", label: "Polished", roughness: .24, note: "Bright, smooth reflection" },
    { id: "brushed", label: "Brushed", roughness: .43, note: "Softer satin reflection" },
    { id: "hammered", label: "Hammered", roughness: null, note: "Surface sample only" },
  ],
  gems: [
    { id: "emerald", label: "Emerald green", color: "#12896b", artwork: cabinetArtwork("emerald") },
    { id: "ruby", label: "Ruby red", color: "#aa194d", artwork: cabinetArtwork("ruby") },
    { id: "sapphire", label: "Sapphire blue", color: "#2364bc", artwork: cabinetArtwork("sapphire") },
    { id: "moissanite", label: "Moissanite", color: "#e3e9eb", artwork: cabinetArtwork("moissanite") },
    { id: "cz", label: "Cubic zirconia", color: "#f1e8d1", artwork: cabinetArtwork("cz") },
  ],
  cuts: stoneAppearanceSchema.shape.cut.options,
  settings: ["prongs", "flush"],
  sizeSample: { minimum: .6, maximum: 5, step: .1, initial: 2 },
  // Limits in model space for these samples only. No millimetre conversion or stock authority.
  dimensions: { unit: "normalized", min: .025, max: .16, step: .001 },
} as const;

export type ArtisanMaterial = z.infer<typeof artisanMaterial>;
export type ArtisanFinish = z.infer<typeof artisanFinish>;
export type ArtisanGemId = (typeof artisanCapabilities.gems)[number]["id"];
export const defaultArtisanGem: StoneAppearance = artisanGem("emerald", {
  cut: "square", dimensions: { unit: "normalized", width: .077, length: .092, depth: .048 },
});

export function artisanGem(id: ArtisanGemId, spec: Pick<StoneAppearance, "cut" | "dimensions" | "requestedSizeMm">): StoneAppearance {
  const gem = artisanCapabilities.gems.find((item) => item.id === id)!;
  return { cut: spec.cut, dimensions: spec.dimensions, requestedSizeMm: spec.requestedSizeMm, label: gem.label, color: gem.color,
    provenance: { kind: "fixture", id, version: fixtureVersion } };
}

export function artisanCut(stone: StoneAppearance, cut: StoneAppearance["cut"]): StoneAppearance {
  if (stone.cut === cut) return stone;
  const { dimensions } = stone;
  return { ...stone, cut, dimensions: { ...dimensions, length: cut === "oval" ? dimensions.width * 1.3 : dimensions.width } };
}

export function sameStoneSpecification(left: StoneAppearance, right: StoneAppearance) {
  const a = stoneAppearanceSchema.safeParse(left);
  const b = stoneAppearanceSchema.safeParse(right);
  return a.success && b.success && JSON.stringify(a.data) === JSON.stringify(b.data);
}

export function artisanMaterialLook(id: ArtisanMaterial | undefined) {
  return id ? materialColors[id] : undefined;
}

export function artisanGemDimensions(unit: StoneAppearance["dimensions"]["unit"], width: number, length: number, depth: number) {
  const dimensions = placementDimensionsSchema.safeParse({ unit, width, length, depth }).data;
  const { min, max } = artisanCapabilities.dimensions;
  if (!dimensions || unit !== "normalized" || [width, length, depth].some((value) => value < min || value > max)) return;
  return dimensions;
}

/** Keep every axis within the fixture bounds as the preview is resized proportionally. */
export function artisanVisualSizeBounds({ width, length, depth }: StoneAppearance["dimensions"]) {
  const { min, max } = artisanCapabilities.dimensions;
  const ratios = [1, length / width, depth / width];
  return {
    minimum: Math.ceil(min * 1000 / Math.min(...ratios)) / 10,
    maximum: Math.floor(max * 1000 / Math.max(...ratios)) / 10,
  };
}
