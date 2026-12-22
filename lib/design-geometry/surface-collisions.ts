import { Matrix3, Matrix4, Quaternion, Vector3 } from "three";
import { OBB } from "three/addons/math/OBB.js";
import { sameGeometry, type GeometryRevision } from "./custom-placement.ts";
import { dimensionsInModelUnits, scaleForRevision, type PhysicalScale } from "./placement-scale.ts";
import type { SurfacePlacement } from "./surface-placements.ts";

function footprint(record: SurfacePlacement, scale?: number) {
  const rotation = new Quaternion().fromArray(record.anchor.orientation).normalize();
  const axis = new Vector3(0, 1, 0).applyQuaternion(rotation);
  const normal = new Vector3().fromArray(record.anchor.normal);
  if (axis.dot(normal) < .98) return { reason: "INVALID_INPUT" as const };
  const stone = record.kind === "custom-surface";
  const dimensions = dimensionsInModelUnits(stone ? record.stone.dimensions : record.dimensions, scale);
  if (!dimensions) return { reason: "SCALE_UNAVAILABLE" as const };
  const { width, depth, length } = dimensions;
  const center = new Vector3().fromArray(record.anchor.point);
  // Reserve the stone above its seat and the engraving envelope on both sides of its surface.
  if (stone) center.addScaledVector(axis, depth / 2);
  return { box: new OBB(center, new Vector3(width / 2, depth / 2, length / 2),
    new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(rotation))) };
}

/** Mixed footprint checks run after both sides have been reanchored on the same body. */
export function validateSurfaceFootprint(revision: GeometryRevision, edit: SurfacePlacement,
  occupied: readonly SurfacePlacement[], scale?: PhysicalScale) {
  if (!sameGeometry(edit.revision, revision)) return { status: "blocked" as const, reason: "REVISION_MISMATCH" as const };
  const mm = scaleForRevision(scale, revision)?.mmPerModelUnit;
  const candidate = footprint(edit, mm);
  if (candidate.reason) return { status: "blocked" as const, reason: candidate.reason };
  for (const existing of occupied) {
    if (!sameGeometry(existing.revision, revision)) return { status: "blocked" as const, reason: "REVISION_MISMATCH" as const, conflictId: existing.id };
    if (edit.id === existing.id || (edit.kind === "custom-surface" && existing.kind === "custom-surface")) continue;
    const other = footprint(existing, mm);
    if (other.reason) return { status: "blocked" as const, reason: other.reason, conflictId: existing.id };
    if (candidate.box.intersectsOBB(other.box)) return {
      status: "blocked" as const, reason: "OVERLAP" as const, conflictId: existing.id,
    };
  }
  return { status: "clear" as const };
}
