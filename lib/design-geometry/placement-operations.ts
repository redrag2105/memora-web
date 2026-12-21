import { type CustomPlacement, type GeometryRevision, type PlacementBlock, type StoneAppearance, placementLimit } from "./custom-placement.ts";
import { evaluatePlacement, mirrorSurfaceHit, reanchorPlacement, stoneModelDimensions, surfaceCandidate,
  type RingSurface, type SurfaceHit } from "./ring-surface.ts";

export type PlacementIntent = {
  revision: GeometryRevision; stone: StoneAppearance; setting: CustomPlacement["setting"];
  moving?: string; snap: boolean; symmetric: boolean;
};
export type PlacementPlan = { status: "blocked"; reason: PlacementBlock } |
  { status: "preview"; additions: CustomPlacement[]; replaced: readonly string[] };
const ghostId = "fbc72c7e-145e-4f48-b9b4-8b9870c334a0";
const mirrorGhostId = "fbc72c7e-145e-4f48-b9b4-8b9870c334a1";

export function planPlacement(surface: RingSurface, hit: SurfaceHit | undefined, intent: PlacementIntent,
  current: readonly CustomPlacement[], commit = false): PlacementPlan {
  const moving = current.find(({ id }) => id === intent.moving);
  if (intent.moving && !moving) return { status: "blocked", reason: "REVISION_MISMATCH" };
  const replaced = moving ? [moving.id, ...(moving.pairedWith ? [moving.pairedWith] : [])] : [];
  const symmetric = intent.symmetric || Boolean(moving?.pairedWith);
  const remaining = current.filter(({ id }) => !replaced.includes(id));
  if (remaining.length + (symmetric ? 2 : 1) > placementLimit) return { status: "blocked", reason: "PROHIBITED_SURFACE" };
  const dimensions = stoneModelDimensions(intent.stone, surface.status === "ready" ? surface.mmPerModelUnit : undefined);
  const candidate = hit && dimensions ? surfaceCandidate(surface, hit, Math.max(dimensions.width, dimensions.length) / 2, intent.snap) : hit;
  const id = moving?.id ?? (commit ? crypto.randomUUID() : ghostId);
  const first = evaluatePlacement(surface, candidate, { ...intent, id, placed: remaining });
  if (first.status === "blocked") return first;
  if (!symmetric) return { status: "preview", additions: [first.placement], replaced };
  const mirror = candidate && mirrorSurfaceHit(surface, candidate);
  if (!mirror) return { status: "blocked", reason: "SYMMETRY_UNAVAILABLE" };
  const mirrorId = moving?.pairedWith ?? (commit ? crypto.randomUUID() : mirrorGhostId);
  const second = evaluatePlacement(surface, mirror, { ...intent, id: mirrorId, placed: [...remaining, first.placement] });
  if (second.status === "blocked") return second;
  return { status: "preview", additions: [
    { ...first.placement, pairedWith: second.placement.id },
    { ...second.placement, pairedWith: first.placement.id },
  ], replaced };
}

export function revalidatePlacements(surface: RingSurface, stored: readonly CustomPlacement[]) {
  const accepted: CustomPlacement[] = [];
  const visited = new Set<string>();
  for (const placement of stored) {
    if (visited.has(placement.id)) continue;
    const mate = stored.find(({ id }) => id === placement.pairedWith);
    visited.add(placement.id);
    if (mate) visited.add(mate.id);
    const first = evaluatePlacement(surface, reanchorPlacement(surface, placement), { ...placement, placed: accepted });
    if (first.status === "blocked") continue;
    if (!mate) {
      if (!placement.pairedWith) accepted.push(first.placement);
      continue;
    }
    const second = evaluatePlacement(surface, reanchorPlacement(surface, mate), { ...mate, placed: [...accepted, first.placement] });
    if (second.status !== "blocked") accepted.push({ ...first.placement, pairedWith: mate.id }, { ...second.placement, pairedWith: placement.id });
  }
  return accepted;
}
