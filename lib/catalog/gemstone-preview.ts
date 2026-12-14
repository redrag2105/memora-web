import { z } from "zod";

export const gemstoneAppearanceSchema = z.object({
  shape: z.string().trim().min(1).max(60).optional().catch(undefined),
  color: z.string().trim().min(1).max(60).optional().catch(undefined),
  dimensionLengthMm: z.number().positive().optional().catch(undefined),
  dimensionWidthMm: z.number().positive().optional().catch(undefined),
});

export const gemstoneAnchorSchema = z.object({
  slotNumber: z.int().nonnegative(),
  nodeName: z.string().min(1).max(120),
});

export type GemstoneAnchor = z.infer<typeof gemstoneAnchorSchema>;
export type GemstonePreview = z.infer<typeof gemstoneAppearanceSchema> & { name: string; slotNumber: number };
export type GemstonePreviewFailure =
  | "MISSING_APPEARANCE" | "INVALID_DIMENSIONS" | "UNSUPPORTED_SHAPE" | "UNSUPPORTED_COLOR"
  | "MISSING_ANCHOR" | "AMBIGUOUS_ANCHOR" | "INVALID_ANCHOR_METADATA" | "MISSING_STONE_MESH"
  | "MISSING_SETTING_MESH" | "AMBIGUOUS_STONE_MESH" | "UNSUPPORTED_MATERIAL" | "HIDDEN_PARENT"
  | "INVALID_BASE_DIAMETER" | "INVALID_ALLOWED_DIAMETERS" | "MODEL_LOAD_FAILED";
export type GemstonePreviewOutcome = { status: "shown" | "scaled" } | { status: "unavailable"; reason: GemstonePreviewFailure };
export type GemstonePreviewResult = GemstonePreviewOutcome & { slotNumber: number };

export const gemstoneAnchorMetadataSchema = z.object({
  state: z.enum(["ready", "empty", "missing", "invalid", "partial"]),
  anchors: z.array(gemstoneAnchorSchema),
  issues: z.array(z.object({
    slotNumber: gemstoneAnchorSchema.shape.slotNumber,
    reason: z.enum(["INVALID_ANCHOR_METADATA", "AMBIGUOUS_ANCHOR"]),
  })),
});
export type GemstoneAnchorMetadata = z.infer<typeof gemstoneAnchorMetadataSchema>;

const anchorEntry = z.object({ slotNumber: z.unknown().optional(), surfaceType: z.string().trim().min(1).optional() });

export function readGemstoneAnchorMetadata(value: unknown): GemstoneAnchorMetadata {
  const issues: GemstoneAnchorMetadata["issues"] = [];
  if (value === undefined || value === null) return { state: "missing", anchors: [], issues };
  if (!Array.isArray(value)) return { state: "invalid", anchors: [], issues };
  const parsed: GemstoneAnchor[] = [];
  let invalid = false;
  for (const entry of value) {
    const fields = anchorEntry.safeParse(entry).data;
    if (fields?.slotNumber === undefined && fields?.surfaceType) continue;
    const anchor = gemstoneAnchorSchema.safeParse(entry).data;
    if (anchor) parsed.push(anchor);
    else {
      invalid = true;
      const slot = gemstoneAnchorSchema.shape.slotNumber.safeParse(fields?.slotNumber).data;
      if (slot !== undefined) issues.push({ slotNumber: slot, reason: "INVALID_ANCHOR_METADATA" });
    }
  }
  const anchors = parsed.filter(({ slotNumber, nodeName }) => {
    const unique = parsed.filter((item) => item.slotNumber === slotNumber || item.nodeName === nodeName).length === 1;
    if (!unique) issues.push({ slotNumber, reason: "AMBIGUOUS_ANCHOR" });
    return unique && !issues.some((issue) => issue.slotNumber === slotNumber);
  });
  return { state: invalid || issues.length ? (anchors.length ? "partial" : "invalid") : anchors.length ? "ready" : "empty",
    anchors, issues: [...new Map(issues.map((issue) => [issue.slotNumber, issue])).values()] };
}

const gemstoneColors: Record<string, string> = {
  ROYAL_BLUE: "#2973c8",
  BLUE: "#387dcc",
  LIGHT_BLUE: "#6cb9df",
  RED: "#bb304a",
  PINK: "#dc719b",
  GREEN: "#369c72",
  YELLOW: "#ebbe44",
  PURPLE: "#9366c8",
  CLEAR: "#eef5ff",
  WHITE: "#eef5ff",
  COLORLESS: "#eef5ff",
};

const diameterPattern = /^\d+(?:\.\d+)?$/;
const tolerance = 1e-4;
const positive = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;
type Seat = { base: number; sizes: number[] } | { base: number; min: number; max: number };

function readSeat({ memora_base_diameter_mm: base, memora_allowed_diameters_mm: allowed, memora_gem_diameter_mm: original }: Record<string, unknown>):
  Seat | "INVALID_BASE_DIAMETER" | "INVALID_ALLOWED_DIAMETERS" {
  // Older published assets expose only their original seat. Its footprint stays fixed.
  if (base === undefined && allowed === undefined && positive(original)) return { base: original, sizes: [original] };
  if (!positive(base)) return "INVALID_BASE_DIAMETER";
  if (typeof allowed !== "string") return "INVALID_ALLOWED_DIAMETERS";
  const range = allowed.trim().split(/\s*-\s*/);
  if (range.length === 2 && range.every((part) => diameterPattern.test(part))) {
    const [min, max] = range.map(Number);
    if (positive(min) && positive(max) && min <= base && base <= max) return { base, min, max };
    return "INVALID_ALLOWED_DIAMETERS";
  }
  const parts = allowed.split(",").map((part) => part.trim());
  if (!parts.every((part) => diameterPattern.test(part))) return "INVALID_ALLOWED_DIAMETERS";
  const sizes = parts.map(Number);
  return sizes.every(positive) && sizes.some((value) => Math.abs(value - base) < tolerance)
    ? { base, sizes } : "INVALID_ALLOWED_DIAMETERS";
}

/** The swatch color the 3D preview uses for a stone's catalog color grade, if it has one. */
export function gemstoneSwatchColor(color: string | undefined) {
  if (!color) return;
  return /^[D-J]$/.test(color) ? gemstoneColors.COLORLESS : Object.hasOwn(gemstoneColors, color) ? gemstoneColors[color] : undefined;
}

export function fitGemstonePreview(stone: GemstonePreview, metadata: Record<string, unknown>, keepDefaultFootprint = false) {
  const { shape, color, dimensionLengthMm: length, dimensionWidthMm: width } = stone;
  if (!shape || !color || length === undefined || width === undefined) return "MISSING_APPEARANCE";
  if (!positive(length) || !positive(width)) return "INVALID_DIMENSIONS";
  if (shape !== "ROUND" && shape !== "OVAL") return "UNSUPPORTED_SHAPE";
  const hex = /^[D-J]$/.test(color) ? gemstoneColors.COLORLESS
    : Object.hasOwn(gemstoneColors, color) ? gemstoneColors[color] : undefined;
  if (!hex) return "UNSUPPORTED_COLOR";
  const seat = readSeat(metadata);
  if (typeof seat === "string") return seat;

  const requested = Math.max(length, width);
  const fitted = "min" in seat
    ? Math.max(seat.min, Math.min(keepDefaultFootprint ? seat.base : seat.max, requested))
    : seat.sizes.reduce((closest, value) => (!keepDefaultFootprint || value <= seat.base + tolerance) &&
      Math.abs(value - requested) < Math.abs(closest - requested) ? value : closest, seat.base);
  return {
    color: hex, scale: fitted / seat.base, widthScale: shape === "OVAL" ? Math.min(length, width) / requested : 1,
    status: Math.abs(fitted - requested) > tolerance ? "scaled" as const : "shown" as const,
  };
}
