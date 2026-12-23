import type { CustomPlacement } from "./custom-placement.ts";
import { revalidateEngravings } from "./engraving-operations.ts";
import { revalidatePlacements } from "./placement-operations.ts";
import { effectiveStoneDimensions } from "./placement-scale.ts";
import type { RingSurface } from "./ring-surface.ts";
import type { SurfaceEngraving } from "./surface-placements.ts";

export function resolveDesignPreview(surface: Extract<RingSurface, { status: "ready" }> | undefined,
  placements: readonly CustomPlacement[], engravings: readonly SurfaceEngraving[]) {
  const stones = surface ? revalidatePlacements(surface, placements, engravings) : [];
  const marks = surface ? revalidateEngravings(surface, stones, engravings.map(({ previewText: _privateText, ...mark }) => {
    void _privateText;
    return mark;
  })) : [];
  const recessed = stones.some(({ setting }) => setting === "flush");
  // Photo compositing and shareable thumbnails use the same normalized, portable settings.
  // Their renderer does not cut recesses or consume owner-private inscription content.
  const portableStones = stones.flatMap((placement) => {
    if (placement.setting === "flush") return [];
    const dimensions = effectiveStoneDimensions(placement.stone, surface?.mmPerModelUnit, surface?.previewScale?.mmPerModelUnit);
    return dimensions ? [{ ...placement, stone: { ...placement.stone, requestedSizeMm: undefined,
      dimensions: { unit: "normalized" as const, ...dimensions } } }] : [];
  });
  const unresolvedStones = placements.length - stones.length;
  const unresolvedMarks = engravings.length - marks.length;
  return {
    stones, marks, unresolvedStones, unresolvedMarks,
    portable: { stones: portableStones, recessed, engravings: engravings.length > 0, unresolved: unresolvedStones + unresolvedMarks > 0 },
  };
}
