import { Quaternion, Ray, Vector3 } from "three";
import { sameGeometry, type CustomPlacement } from "./custom-placement.ts";
import { effectiveEngravingDimensions } from "./placement-scale.ts";
import { reanchorPlacement, type RingSurface, type SurfaceHit } from "./ring-surface.ts";
import { validateSurfaceFootprint } from "./surface-collisions.ts";
import { surfaceEngravingSchema, type SurfaceEngraving, type SurfaceInteraction, type SurfacePlacementPlan } from "./surface-placements.ts";

export type EngravingTool = Extract<SurfaceInteraction, { mode: "engraving" }>;
export type EngravingPlan = SurfacePlacementPlan<SurfaceEngraving>;
type Surface = Extract<RingSurface, { status: "ready" }>;
const previewId = "fbc72c7e-145e-4f48-b9b4-8b9870c334a2";

export function engravingSide(surface: Surface, hit: SurfaceHit): SurfaceEngraving["side"] | undefined {
  if (!surface.hole) return;
  const { axis, center } = surface.hole;
  const radial = hit.point.clone().sub(center).projectOnPlane(axis).normalize();
  const dot = hit.normal.dot(radial);
  if (dot > .52) return "outer";
  if (!surface.outsideOnly && dot < -.52) return "inner";
  if (!surface.outsideOnly && Math.abs(hit.normal.dot(axis)) > .7) return "side";
}

export function projectEngraving(surface: Surface, hit: SurfaceHit, x: number, y: number) {
  const frame = new Quaternion().fromArray(hit.anchor.orientation);
  const normal = hit.normal;
  const candidate = surface.cast(new Ray(hit.point.clone().add(new Vector3(x, .05, y).applyQuaternion(frame)), normal.clone().negate()),
    { path: hit.anchor.nodePath, far: .10 });
  return candidate && candidate.normal.dot(normal) >= .72 ? candidate : undefined;
}

export const engravingPatchGrid = { columns: 8, rows: 4 } as const;

export function sampleEngravingPatch(surface: Surface, hit: SurfaceHit, width: number, length: number) {
  const { columns, rows } = engravingPatchGrid;
  const side = engravingSide(surface, hit);
  const points: SurfaceHit[] = [];
  for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) {
    const point = projectEngraving(surface, hit, (column / columns - .5) * width, (.5 - row / rows) * length);
    if (!point || engravingSide(surface, point) !== side) return;
    points.push(point);
  }
  return points;
}

/** The render patch and authored footprint use the same surface probes. */
export function planEngraving(surface: RingSurface, hit: SurfaceHit | undefined, tool: EngravingTool,
  stones: readonly CustomPlacement[], marks: readonly SurfaceEngraving[], commit = false): EngravingPlan {
  if (surface.status !== "ready") return { status: "blocked", reason: "BODY_UNAVAILABLE" };
  if (!sameGeometry(surface.revision, tool.revision)) return { status: "blocked", reason: "REVISION_MISMATCH" };
  if (!hit) return { status: "blocked", reason: "RAY_MISS" };
  if (!sameGeometry(hit.revision, surface.revision)) return { status: "blocked", reason: "REVISION_MISMATCH" };
  const recovered = reanchorPlacement(surface, hit);
  if (!recovered) return { status: "blocked", reason: "PROHIBITED_SURFACE" };
  const selected = marks.find(({ id }) => id === tool.moving);
  if (tool.moving && !selected) return { status: "blocked", reason: "REVISION_MISMATCH" };
  const dim = effectiveEngravingDimensions(tool.engraving, surface.physicalScale, surface.previewScale);
  if (!dim) return { status: "blocked", reason: "SCALE_UNAVAILABLE" };
  if (tool.snap) {
    const candidates: SurfaceHit[] = [];
    for (const neighbor of marks) {
      if (neighbor.id === selected?.id || neighbor.side !== tool.engraving.side || neighbor.artwork.kind !== "sample") continue;
      const anchor = reanchorPlacement(surface, neighbor);
      const size = effectiveEngravingDimensions(neighbor, surface.physicalScale, surface.previewScale);
      if (!anchor || !size) continue;
      const horizontal = (size.width + dim.width) / 2 + .009;
      const vertical = (size.length + dim.length) / 2 + .009;
      for (const [x, y] of [[horizontal, 0], [-horizontal, 0], [0, vertical], [0, -vertical]]) {
        const candidate = projectEngraving(surface, anchor, x, y);
        if (candidate && candidate.point.distanceTo(recovered.point) < .025) candidates.push(candidate);
      }
    }
    candidates.sort((a, b) => a.point.distanceToSquared(recovered.point) - b.point.distanceToSquared(recovered.point));
    for (const candidate of candidates) {
      const aligned = planEngraving(surface, candidate, { ...tool, snap: false }, stones, marks, commit);
      if (aligned.status === "preview") return aligned;
    }
  }
  if (engravingSide(surface, recovered) !== tool.engraving.side || Math.max(dim.width, dim.length) > .4 ||
      surface.prohibitedZones.some((zone) => zone.distanceToPoint(hit.point) <= Math.max(dim.width, dim.length) / 2))
    return { status: "blocked", reason: "PROHIBITED_SURFACE" };
  if (!sampleEngravingPatch(surface, recovered, dim.width, dim.length)) return { status: "blocked", reason: "PROHIBITED_SURFACE" };
  const mark = surfaceEngravingSchema.safeParse({ ...tool.engraving, id: selected?.id ?? (commit ? crypto.randomUUID() : previewId),
    kind: "surface-engraving", revision: surface.revision, anchor: hit.anchor, review: "technical-review-required" }).data;
  if (!mark) return { status: "blocked", reason: "INVALID_INPUT" };
  const occupied = [...stones, ...marks].filter(({ id }) => id !== mark.id);
  for (const item of occupied) {
    const anchor = reanchorPlacement(surface, item)?.anchor;
    if (!anchor) return { status: "blocked", reason: "PROTECTED_ENGRAVING" };
    const result = validateSurfaceFootprint(surface.revision, mark, [{ ...item, anchor }], surface.physicalScale, surface.previewScale);
    if (result.status === "blocked") return { status: "blocked", reason: result.reason };
  }
  return { status: "preview", additions: [mark], replaced: selected ? [selected.id] : [] };
}

export function revalidateEngravings(surface: RingSurface, stones: readonly CustomPlacement[], marks: readonly SurfaceEngraving[]) {
  const accepted: SurfaceEngraving[] = [];
  for (const mark of marks) {
    const result = planEngraving(surface, reanchorPlacement(surface, mark), { mode: "engraving", revision: mark.revision,
      snap: false, moving: mark.id, engraving: mark }, stones, [...accepted, mark]);
    if (result.status === "preview") accepted.push(result.additions[0]);
  }
  return accepted;
}
