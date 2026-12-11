import { z } from "zod";
import type { EngravingExampleKind } from "../engraving-examples.ts";

export const engravingSurfaceTypeSchema = z.enum(["PLANE", "UNROLLED_ARC", "CYLINDER"]);
export const engravingAnchorSchema = z.object({
  nodeName: z.string().min(1).max(240).refine((name) => name.trim().length > 0),
  surfaceType: engravingSurfaceTypeSchema,
  slotNumber: z.never().optional(),
  slotType: z.never().optional(),
});
export type EngravingAnchor = z.infer<typeof engravingAnchorSchema>;

export function readEngravingAnchor(anchors: unknown, surfaceType?: EngravingAnchor["surfaceType"] | "NONE") {
  if (!Array.isArray(anchors)) return surfaceType === "NONE" ? null : undefined;
  const candidates = anchors.filter((anchor) => anchor && typeof anchor === "object" && "surfaceType" in anchor);
  if (candidates.length === 0) return !surfaceType || surfaceType === "NONE" ? null : undefined;
  // The asset response describes the matching GLB, even if the template summary is older.
  if (candidates.length === 1) return engravingAnchorSchema.safeParse(candidates[0]).data;
}

const styleOption = z.object({ code: z.string().min(1), name: z.string().min(1) });
const styleSet = z.object({ defaultCode: z.string(), options: z.array(styleOption).min(1).max(24) });
const labels: Record<EngravingExampleKind, Record<string, string>> = {
  soundwave: { CLASSIC: "Classic", HAIRLINE: "Hairline", OSCILLOSCOPE: "Continuous wave" },
  fingerprint: { NATURAL: "Natural", CIRCLE: "Circle", HEART: "Heart", SQUARE: "Rounded square" },
};
export const studioSampleLimit = 262_144;
export const studioSampleResponse = z.object({ sampleSvg: z.string().min(1).max(studioSampleLimit) });

export type StudioEngravingStyle = z.infer<typeof styleOption>;
export type StudioEngravingArtwork = StudioEngravingStyle & { kind: EngravingExampleKind; sampleSvg: string;
  placement?: { offsetUMm: number; offsetVMm: number; sizeMm: number; rotationDeltaDeg: number };
  lockedPlacement?: { centerUMm: number; centerVMm: number; widthMm: number; heightMm: number; rotationDeg: number };
};
export type StudioEngravingPreview = { kind: EngravingExampleKind } &
  ({ status: "loading" } | { status: "unavailable"; reason?: "styles" | "stored-style" | "sample" }
    | { status: "ready"; artwork: StudioEngravingArtwork });

export function studioSampleUrl(kind: EngravingExampleKind, code: string) {
  if (!Object.hasOwn(labels[kind], code)) return undefined;
  return `https://cdn.memora.style/samples/personalization/${kind}/${code.toLowerCase()}.svg`;
}

export function parseStudioEngravingStyles(kind: EngravingExampleKind, data: unknown) {
  const result = styleSet.safeParse(data).data;
  if (!result || !result.options.some(({ code }) => code === result.defaultCode) ||
    new Set(result.options.map(({ code }) => code)).size !== result.options.length) return undefined;
  const options = result.options.filter(({ code }) => studioSampleUrl(kind, code))
    .map(({ code }) => ({ code, name: labels[kind][code] }));
  return options.length ? { defaultCode: result.defaultCode, options } : undefined;
}

export function studioEngravingStyle(styles: ReturnType<typeof parseStudioEngravingStyles>, code?: string) {
  return styles?.options.find((style) => style.code === code) ?? styles?.options.find((style) => style.code === styles.defaultCode) ?? styles?.options[0];
}
