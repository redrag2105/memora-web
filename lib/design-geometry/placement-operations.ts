import { type CustomPlacement, placementLimit } from "./custom-placement.ts";
import { evaluatePlacement, mirrorSurfaceHit, reanchorPlacement, surfaceCandidate,
  type RingSurface, type SurfaceHit } from "./ring-surface.ts";
import { effectiveStoneDimensions } from "./placement-scale.ts";
import type { SurfaceEngraving, SurfaceInteraction, SurfacePlacementPlan } from "./surface-placements.ts";

export type PlacementIntent = Omit<Extract<SurfaceInteraction, { mode: "gemstone" }>, "mode">;
export type PlacementPlan = SurfacePlacementPlan<CustomPlacement>;
const ghostId = "fbc72c7e-145e-4f48-b9b4-8b9870c334a0";
const mirrorGhostId = "fbc72c7e-145e-4f48-b9b4-8b9870c334a1";

export function planPlacement(surface: RingSurface, hit: SurfaceHit | undefined, intent: PlacementIntent,
  current: readonly CustomPlacement[], commit = false, records = current, engravings?: readonly SurfaceEngraving[]): PlacementPlan {
  const moving = records.find(({ id }) => id === intent.moving);
  if (intent.moving && !moving) return { status: "blocked", reason: "REVISION_MISMATCH" };
  const replaced = moving ? [moving.id, ...(moving.pairedWith ? [moving.pairedWith] : [])] : [];
  const symmetric = intent.symmetric || Boolean(moving?.pairedWith);
  const remaining = current.filter(({ id }) => !replaced.includes(id));
  const storedCount = records.filter(({ id }) => !replaced.includes(id)).length;
  if (storedCount + (symmetric ? 2 : 1) > placementLimit) return { status: "blocked", reason: "PLACEMENT_LIMIT" };
  const dimensions = surface.status === "ready" && effectiveStoneDimensions(intent.stone, surface.mmPerModelUnit, surface.previewScale?.mmPerModelUnit);
  const candidate = hit && dimensions ? surfaceCandidate(surface, hit, Math.max(dimensions.width, dimensions.length) / 2, intent.snap) : hit;
  const id = moving?.id ?? (commit ? crypto.randomUUID() : ghostId);
  const first = evaluatePlacement(surface, candidate, { ...intent, id, placed: remaining, engravings });
  if (first.status === "blocked") return first;
  if (!symmetric) return { status: "preview", additions: [first.placement], replaced };
  const mirror = candidate && mirrorSurfaceHit(surface, candidate);
  if (!mirror) return { status: "blocked", reason: "SYMMETRY_UNAVAILABLE" };
  const mirrorId = moving?.pairedWith ?? (commit ? crypto.randomUUID() : mirrorGhostId);
  const second = evaluatePlacement(surface, mirror, { ...intent, id: mirrorId, placed: [...remaining, first.placement], engravings });
  if (second.status === "blocked") return second;
  return { status: "preview", additions: [
    { ...first.placement, pairedWith: second.placement.id },
    { ...second.placement, pairedWith: first.placement.id },
  ], replaced };
}

/** Refit the chosen specification at each saved point. A pair keeps both existing anchors. */
export function planPlacementEdit(surface: RingSurface, intent: PlacementIntent, current: readonly CustomPlacement[],
  records: readonly CustomPlacement[], engravings?: readonly SurfaceEngraving[]): PlacementPlan {
  const target = records.find(({ id }) => id === intent.moving);
  if (!target) return { status: "blocked", reason: "REVISION_MISMATCH" };
  const mate = records.find(({ id }) => id === target.pairedWith);
  if (target.pairedWith && mate?.pairedWith !== target.id) return { status: "blocked", reason: "REVISION_MISMATCH" };
  const replaced = mate ? [target.id, mate.id] : [target.id];
  const remaining = current.filter(({ id }) => !replaced.includes(id));
  const additions: CustomPlacement[] = [];
  for (const placement of mate ? [target, mate] : [target]) {
    const next = evaluatePlacement(surface, reanchorPlacement(surface, placement),
      { ...intent, id: placement.id, placed: [...remaining, ...additions], engravings });
    if (next.status === "blocked") return next;
    additions.push({ ...next.placement, anchor: placement.anchor, pairedWith: placement.pairedWith });
  }
  return { status: "preview", additions, replaced };
}

export function removePlacement(records: readonly CustomPlacement[], id: string) {
  const target = records.find((item) => item.id === id);
  return target ? records.filter((item) => item.id !== id && item.id !== target.pairedWith) : records;
}

export function revalidatePlacements(surface: RingSurface, stored: readonly CustomPlacement[], engravings?: readonly SurfaceEngraving[]) {
  const accepted: CustomPlacement[] = [];
  const visited = new Set<string>();
  for (const placement of stored) {
    if (visited.has(placement.id)) continue;
    const mate = stored.find(({ id }) => id === placement.pairedWith);
    visited.add(placement.id);
    if (mate) visited.add(mate.id);
    const first = evaluatePlacement(surface, reanchorPlacement(surface, placement), { ...placement, placed: accepted, engravings });
    if (first.status === "blocked") continue;
    if (!mate) {
      if (!placement.pairedWith) accepted.push(first.placement);
      continue;
    }
    const second = evaluatePlacement(surface, reanchorPlacement(surface, mate), { ...mate, placed: [...accepted, first.placement], engravings });
    if (second.status !== "blocked") accepted.push({ ...first.placement, pairedWith: mate.id }, { ...second.placement, pairedWith: placement.id });
  }
  return accepted;
}
