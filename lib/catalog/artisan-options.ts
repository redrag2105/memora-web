import { z } from "zod";
import { placementDimensionsSchema, stoneAppearanceSchema, type StoneAppearance } from "../design-geometry/custom-placement.ts";
import { publicCatalogMaterialCodeSchema, publicCatalogMaterialNames } from "./public-catalog.ts";

const fixtureVersion = "artisan-samples-v1";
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
    { id: "emerald", label: "Emerald green", color: "#12896b", swatch: "bg-emerald-700" },
    { id: "ruby", label: "Ruby red", color: "#aa194d", swatch: "bg-rose-700" },
    { id: "sapphire", label: "Sapphire blue", color: "#2364bc", swatch: "bg-blue-700" },
    { id: "moissanite", label: "Moissanite", color: "#e3e9eb", swatch: "bg-slate-200" },
    { id: "cz", label: "Cubic zirconia", color: "#f1e8d1", swatch: "bg-amber-100" },
  ],
  cuts: stoneAppearanceSchema.shape.cut.options,
  settings: ["rim", "prongs"],
  // Limits in model space for these samples only. No millimetre conversion or stock authority.
  dimensions: { unit: "normalized", min: .025, max: .16, step: .001 },
} as const;

export type ArtisanMaterial = z.infer<typeof artisanMaterial>;
export type ArtisanFinish = z.infer<typeof artisanFinish>;
export type ArtisanGemId = (typeof artisanCapabilities.gems)[number]["id"];
export const defaultArtisanGem: StoneAppearance = artisanGem("emerald", {
  cut: "square", dimensions: { unit: "normalized", width: .077, length: .092, depth: .048 },
});

export function artisanGem(id: ArtisanGemId, spec: Pick<StoneAppearance, "cut" | "dimensions">): StoneAppearance {
  const gem = artisanCapabilities.gems.find((item) => item.id === id)!;
  return { ...spec, label: gem.label, color: gem.color, provenance: { kind: "fixture", id, version: fixtureVersion } };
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
