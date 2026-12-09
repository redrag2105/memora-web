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
export type GemstonePreviewStatus = "shown" | "scaled" | "unavailable";

export function readGemstoneAnchors(value: unknown): GemstoneAnchor[] {
  if (!Array.isArray(value)) return [];
  const parsed = value.flatMap((entry) => {
    const anchor = gemstoneAnchorSchema.safeParse(entry).data;
    return anchor ? [anchor] : [];
  });
  return parsed.filter(({ slotNumber, nodeName }) =>
    parsed.filter((anchor) => anchor.slotNumber === slotNumber || anchor.nodeName === nodeName).length === 1);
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

/** The preview fits the published GLB seat and preserves the oval's aspect ratio. */
export function fitGemstonePreview(stone: GemstonePreview, baseDiameter: unknown, allowedDiameters: unknown, keepDefaultFootprint = false) {
  const { shape, color, dimensionLengthMm: length, dimensionWidthMm: width } = stone;
  if (!length || !width || (shape !== "ROUND" && shape !== "OVAL") || typeof baseDiameter !== "number" ||
      !Number.isFinite(baseDiameter) || baseDiameter <= 0 || typeof allowedDiameters !== "string" || !color) return;
  const hex = /^[D-J]$/.test(color) ? gemstoneColors.COLORLESS
    : Object.hasOwn(gemstoneColors, color) ? gemstoneColors[color] : undefined;
  const allowed = allowedDiameters.split(",").map(Number);
  if (!hex || !allowed.every((value) => Number.isFinite(value) && value > 0) ||
      !allowed.some((value) => Math.abs(value - baseDiameter) < 1e-4)) return;

  const requested = Math.max(length, width);
  const sizes = keepDefaultFootprint ? allowed.filter((size) => size <= baseDiameter + 1e-4) : allowed;
  const fitted = sizes.reduce((closest, value) => Math.abs(value - requested) < Math.abs(closest - requested) ? value : closest);
  const scale = fitted / baseDiameter;
  return {
    color: hex, scale, widthScale: shape === "OVAL" ? Math.min(length, width) / requested : 1,
    status: Math.abs(fitted - requested) > 1e-4 ? "scaled" as const : "shown" as const,
  };
}
