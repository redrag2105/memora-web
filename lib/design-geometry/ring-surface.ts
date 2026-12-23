import { Box3, BufferGeometry, DoubleSide, Matrix3, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Ray, Raycaster, Vector3,
  type Object3D } from "three";
import { customPlacementSchema, sameGeometry, stoneAppearanceSchema, type Anchor, type CustomPlacement, type GeometryRevision,
  type PlacementResult, type PlacementWarning, type StoneAppearance, type SurfaceAnchorBinding, type Vec3 } from "./custom-placement.ts";
import { estimateRingAxis, inspectClosedRingBody } from "./generated-ring-topology.ts";
import { dimensionsInModelUnits, effectiveStoneDimensions, estimatePreviewScale, scaleForRevision, type PhysicalScale, type PreviewScale } from "./placement-scale.ts";
import { validateSurfaceFootprint } from "./surface-collisions.ts";
import type { SurfaceEngraving } from "./surface-placements.ts";

export type { PhysicalScale } from "./placement-scale.ts";

const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)] as const;
const epsilon = .0001;
const excludedName = /(?:^|[_ .-])(?:gem(?:stone)?|stone|prong|setting|engraving|fingerprint|soundwave|helper|collider|collision|proxy)(?:[_ .-]|$)/i;
const nonBodyRole = /gem|stone|setting|engraving|helper|collision|proxy/i;
const array = (vector: Vector3): Vec3 => vector.toArray();
const finite = (vector: Vector3) => array(vector).every(Number.isFinite);
export const meshToModelMatrix = (frame: Object3D, node: Object3D) => {
  node.updateWorldMatrix(true, false);
  frame.updateWorldMatrix(true, false);
  return new Matrix4().copy(frame.matrixWorld).invert().multiply(node.matrixWorld);
};
export function worldPointToModel(frame: Object3D, point: Vector3) {
  frame.updateWorldMatrix(true, false);
  return frame.worldToLocal(point.clone());
}
export function modelPointToWorld(frame: Object3D, point: Vector3) {
  frame.updateWorldMatrix(true, false);
  return frame.localToWorld(point.clone());
}
export function meshNormalToModel(frame: Object3D, mesh: Object3D, normal: Vector3) {
  return normal.clone().applyNormalMatrix(new Matrix3().getNormalMatrix(meshToModelMatrix(frame, mesh)));
}

export type SurfaceHit = { revision: GeometryRevision; anchor: Anchor; point: Vector3; normal: Vector3 };
type Body = { mesh: Mesh; path: number[]; normalMatrix: Matrix3 };
type Hole = { center: Vector3; axis: Vector3; diameter?: number };
type SurfaceOptions = { revision: GeometryRevision; bodyNodes?: readonly string[]; scale?: PhysicalScale; generatedPreview?: boolean;
  referenceDiameterMm?: number; sampleFlush?: boolean;
  protectedZones?: readonly Box3[]; prohibitedZones?: readonly Box3[] };
type KnownSurface = { status: "ready"; revision: GeometryRevision; hole?: Hole;
  capability: "PREVIEW_PLACEMENT" | "VERIFIED_CONFIGURATION"; symmetric: boolean; outsideOnly: boolean; bodyPaths: readonly number[][];
  physicalScale?: PhysicalScale; mmPerModelUnit?: number; previewScale?: PreviewScale; flushPreview: boolean; bounds: Box3;
  cast: (ray: Ray, options?: { twoSided?: boolean; path?: readonly number[]; far?: number }) => SurfaceHit | undefined;
  pick: (worldRay: Ray) => SurfaceHit | undefined; protectedZones: readonly Box3[]; prohibitedZones: readonly Box3[]; dispose: () => void };
export type RingSurface = KnownSurface | { status: "unavailable"; reason: "NO_BODY" | "AMBIGUOUS_BODY" | "INVALID_GEOMETRY" | "INVALID_FRAME" | "UNVERIFIED_RING_BODY" };

export function revisionPlacementSurface(surface: RingSurface | undefined, revision: GeometryRevision) {
  return surface?.status === "ready" && sameGeometry(surface.revision, revision) ? surface : undefined;
}

function renderable(node: Object3D, frame: Object3D) {
  for (let ancestor: Object3D | null = node; ancestor; ancestor = ancestor.parent) {
    if (!ancestor.visible || excludedName.test(ancestor.name) || nonBodyRole.test(String(ancestor.userData.memora_role ?? ""))) return false;
    if (ancestor === frame) return true;
  }
  return false;
}

function pathFrom(root: Object3D, node: Object3D): number[] {
  const path: number[] = [];
  for (let current = node; current !== root && current.parent; current = current.parent) path.unshift(current.parent.children.indexOf(current));
  return path;
}

function validGeometry(geometry: BufferGeometry) {
  const vertices = geometry.getAttribute("position");
  if (!vertices || vertices.count < 3 || vertices.count > 500_000 || vertices.itemSize !== 3) return false;
  if ((geometry.index?.count ?? vertices.count) % 3 !== 0) return false;
  for (let i = 0; i < vertices.count; i++) {
    if (![vertices.getX(i), vertices.getY(i), vertices.getZ(i)].every(Number.isFinite)) return false;
  }
  const index = geometry.index;
  if (index) for (let i = 0; i < index.count; i++) {
    const vertex = index.getX(i);
    if (!Number.isInteger(vertex) || vertex < 0 || vertex >= vertices.count) return false;
  }
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i < (index?.count ?? vertices.count); i += 3) {
    a.fromBufferAttribute(vertices, index ? index.getX(i) : i);
    b.fromBufferAttribute(vertices, index ? index.getX(i + 1) : i + 1).sub(a);
    c.fromBufferAttribute(vertices, index ? index.getX(i + 2) : i + 2).sub(a);
    if (b.cross(c).lengthSq() > 0) return true;
  }
  return false;
}

export function surfaceOrientation(normal: Vector3) {
  const axis = Math.abs(normal.x) < .9 ? axes[0] : axes[2];
  const tangent = axis.clone().addScaledVector(normal, -axis.dot(normal)).normalize();
  const bitangent = tangent.clone().cross(normal).normalize();
  return { tangent, bitangent, rotation: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(tangent, normal, bitangent)) };
}

function findHole(bounds: Box3, cast: KnownSurface["cast"], estimatedAxis?: Vector3): Hole | undefined {
  const center = bounds.getCenter(new Vector3());
  const candidates = estimatedAxis ? [estimatedAxis, ...axes.filter(axis => Math.abs(axis.dot(estimatedAxis)) < .97)] : axes;
  const options = candidates.flatMap((axis) => {
    if ([1, -1].some((sign) => cast(new Ray(center, axis.clone().multiplyScalar(sign)), { twoSided: true }))) return [];
    const { tangent: u, bitangent: v } = surfaceOrientation(axis);
    const radii = Array.from({ length: 8 }, (_, i) => {
      const angle = i * Math.PI / 4;
      const direction = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle));
      const hit = cast(new Ray(center, direction));
      return hit?.point.distanceTo(center) ?? 0;
    });
    const min = Math.min(...radii), ratio = min / Math.max(...radii);
    return min >= .07 && ratio >= .55 ? [{ axis, diameter: ratio >= .8 ? min * 2 : undefined }] : [];
  });
  return options.length === 1 ? { center, ...options[0], axis: options[0].axis.clone() } : undefined;
}

/** frame is the unscaled parent of the MEMORA-normalized model. Additions share this frame. */
export function buildRingSurface(model: Object3D, frame: Object3D, options: SurfaceOptions): RingSurface {
  const revision = { ...options.revision };
  frame.updateWorldMatrix(true, true);
  if (!Number.isFinite(frame.matrixWorld.determinant()) || Math.abs(frame.matrixWorld.determinant()) < 1e-10)
    return { status: "unavailable", reason: "INVALID_FRAME" };
  const possible: Mesh[] = [];
  model.traverse((node) => {
    if (!(node instanceof Mesh) || !renderable(node, frame)) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    if (materials.some(({ visible, opacity }) => visible && opacity > 0)) possible.push(node);
  });
  const selected = options.bodyNodes ? possible.filter((node) => options.bodyNodes?.includes(node.name)) : possible;
  if (!selected.length) return { status: "unavailable", reason: "NO_BODY" };
  if (options.bodyNodes ? selected.length !== options.bodyNodes.length || new Set(selected.map(({ name }) => name)).size !== selected.length
    : selected.length !== 1) return { status: "unavailable", reason: "AMBIGUOUS_BODY" };
  const frames = selected.map((mesh) => meshToModelMatrix(frame, mesh));
  if (selected.some((mesh, index) => {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const determinant = frames[index].determinant();
    return mesh.type !== "Mesh" || Object.values(mesh.geometry.morphAttributes).some((values) => values.length) ||
      !materials.length || Array.isArray(mesh.material) && !mesh.geometry.groups.some(({ materialIndex }) => {
        const groupMaterial = materials[materialIndex ?? 0];
        return groupMaterial?.visible && groupMaterial.opacity > 0;
      }) ||
      !validGeometry(mesh.geometry) || !Number.isFinite(determinant) || Math.abs(determinant) < 1e-10;
  })) return { status: "unavailable", reason: "INVALID_GEOMETRY" };
  let estimatedAxis: Vector3 | undefined;
  if (options.generatedPreview) {
    let visibleMeshes = 0;
    model.traverseVisible(node => { if (node instanceof Mesh) visibleMeshes++; });
    const body = selected.length === 1 && visibleMeshes === 1 ? inspectClosedRingBody(selected[0].geometry) : undefined;
    if (!body || frames[0].determinant() <= 0) return { status: "unavailable", reason: "UNVERIFIED_RING_BODY" };
    const stride = Math.max(1, Math.floor(body.positions.count / 700));
    const points: Vector3[] = [];
    for (let i = 0; i < body.positions.count; i += stride) {
      points.push(new Vector3().fromBufferAttribute(body.positions, i).applyMatrix4(frames[0]));
    }
    estimatedAxis = estimateRingAxis(points);
  }

  const material = new MeshBasicMaterial({ side: DoubleSide });
  const bounds = new Box3();
  const bodies = new Map<Mesh, Body>();
  selected.forEach((mesh, index) => {
    const matrix = frames[index];
    // This CPU-only mesh borrows the buffers. Three lazily caches bounding volumes
    // on geometry during raycasts, so give it private geometry metadata as well.
    const source = mesh.geometry;
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", source.getAttribute("position"));
    geometry.setIndex(source.index);
    geometry.setDrawRange(source.drawRange.start, source.drawRange.count);
    let proxyMaterial: MeshBasicMaterial | MeshBasicMaterial[] = material;
    const sourceMaterials = mesh.material;
    if (Array.isArray(sourceMaterials)) {
      mesh.geometry.groups.forEach(({ start, count, materialIndex = 0 }) => {
        const groupMaterial = sourceMaterials[materialIndex];
        if (groupMaterial?.visible && groupMaterial.opacity > 0)
          geometry.addGroup(start, count, materialIndex);
      });
      proxyMaterial = sourceMaterials.map(() => material);
    }
    const proxy = new Mesh(geometry, proxyMaterial);
    proxy.matrixAutoUpdate = false;
    proxy.matrixWorld.copy(matrix);
    geometry.computeBoundingBox();
    if (geometry.boundingBox) bounds.union(geometry.boundingBox.clone().applyMatrix4(matrix));
    bodies.set(proxy, { mesh, path: pathFrom(model, mesh), normalMatrix: new Matrix3().getNormalMatrix(matrix) });
  });
  const proxies = [...bodies.keys()];
  const cast: KnownSurface["cast"] = (ray, { twoSided, path, far = 4 } = {}) => {
    if (!finite(ray.origin) || !finite(ray.direction) || Math.abs(ray.direction.lengthSq() - 1) > .001) return;
    const raycaster = new Raycaster(ray.origin, ray.direction, epsilon, far);
    for (const hit of raycaster.intersectObjects(proxies, false)) {
      if (!(hit.object instanceof Mesh) || !hit.face || hit.faceIndex == null || hit.faceIndex < 0) continue;
      const body = bodies.get(hit.object);
      if (!body || path && (path.length !== body.path.length || path.some((part, i) => part !== body.path[i]))) continue;
      const normal = hit.face.normal.clone().applyNormalMatrix(body.normalMatrix);
      if (!finite(normal) || normal.lengthSq() < .9 || !twoSided && normal.dot(ray.direction) >= -epsilon) continue;
      return { revision, point: hit.point, normal, anchor: { nodePath: body.path.slice(), nodeName: body.mesh.name, triangle: hit.faceIndex,
        point: array(hit.point), normal: array(normal), orientation: surfaceOrientation(normal).rotation.toArray() } };
    }
  };
  const physicalScale = options.generatedPreview ? undefined : scaleForRevision(options.scale, revision);
  const hole = findHole(bounds, cast, estimatedAxis);
  const dispose = () => {
    proxies.forEach(({ geometry }) => geometry.dispose());
    material.dispose();
  };
  if (options.generatedPreview && !hole) {
    dispose();
    return { status: "unavailable", reason: "UNVERIFIED_RING_BODY" };
  }
  return {
    status: "ready", revision, bounds, physicalScale, mmPerModelUnit: physicalScale?.mmPerModelUnit, hole, cast,
    previewScale: physicalScale ? undefined : estimatePreviewScale(revision, hole?.diameter, options.referenceDiameterMm),
    flushPreview: Boolean(options.sampleFlush && hole && !options.generatedPreview),
    capability: "PREVIEW_PLACEMENT",
    symmetric: !options.generatedPreview && Boolean(hole), outsideOnly: Boolean(options.generatedPreview),
    bodyPaths: [...bodies.values()].map(({ path }) => path),
    pick(worldRay) {
      frame.updateWorldMatrix(true, false);
      return cast(worldRay.clone().applyMatrix4(new Matrix4().copy(frame.matrixWorld).invert()));
    },
    protectedZones: options.protectedZones ?? [],
    prohibitedZones: options.prohibitedZones ?? [],
    dispose,
  };
}

export function stoneModelDimensions(stone: StoneAppearance, mmPerModelUnit?: number) {
  return dimensionsInModelUnits(stone.dimensions, mmPerModelUnit);
}

export const flushTableInset = (depth: number) => depth * .27;

function supportsFlushSeat(surface: KnownSurface, hit: SurfaceHit, dimensions: { width: number; length: number; depth: number }) {
  const { tangent, bitangent } = surfaceOrientation(hit.normal);
  const { width, length, depth } = dimensions;
  const radial = hit.point.clone().sub(surface.hole!.center).projectOnPlane(surface.hole!.axis).normalize();
  if (radial.dot(hit.normal) < .75) return false;
  const direction = hit.normal.clone().negate();
  const probeHeight = Math.max(width, length, depth);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const rim = hit.point.clone().addScaledVector(tangent, .62 * width * Math.cos(angle))
      .addScaledVector(bitangent, .62 * length * Math.sin(angle));
    const sample = surface.cast(new Ray(rim.addScaledVector(hit.normal, probeHeight), direction),
      { path: hit.anchor.nodePath, far: probeHeight * 2 });
    if (!sample || sample.normal.dot(hit.normal) < .9 ||
        Math.abs(sample.point.clone().sub(hit.point).dot(hit.normal)) > depth * .24) return false;
  }
  const opposite = surface.cast(new Ray(hit.point.clone().addScaledVector(direction, .002), direction),
    { twoSided: true, far: .7, path: hit.anchor.nodePath });
  return Boolean(opposite && opposite.normal.dot(hit.normal) < -.3 && opposite.point.distanceTo(hit.point) > depth * 1.4);
}

export function surfaceCandidate(surface: RingSurface, hit: SurfaceHit, radius: number, snap: boolean) {
  if (surface.status !== "ready" || !sameGeometry(surface.revision, hit.revision) || !surface.hole || !snap) return hit;
  const { axis, center } = surface.hole;
  const axial = hit.point.clone().sub(center).dot(axis);
  if (Math.abs(axial) > Math.min(.022, radius * .45)) return hit;
  const midline = hit.point.clone().addScaledVector(axis, -axial);
  const sample = surface.cast(new Ray(midline.addScaledVector(hit.normal, .035), hit.normal.clone().negate()), { far: .07, path: hit.anchor.nodePath });
  return sample && sample.point.distanceTo(hit.point) <= Math.min(.022, radius * .45) && sample.normal.dot(hit.normal) > .85 ? sample : hit;
}

export function mirrorSurfaceHit(surface: RingSurface, hit: SurfaceHit) {
  if (surface.status !== "ready" || !surface.symmetric || !sameGeometry(surface.revision, hit.revision) || !surface.hole) return;
  const { axis, center } = surface.hole;
  const axial = hit.point.clone().sub(center).dot(axis);
  if (Math.abs(axial) < .006) return;
  const reflectedPoint = hit.point.clone().addScaledVector(axis, -2 * axial);
  const reflectedNormal = hit.normal.clone().reflect(axis);
  const sample = surface.cast(new Ray(reflectedPoint.clone().addScaledVector(reflectedNormal, .055), reflectedNormal.negate()), { far: .11 });
  return sample && sample.point.distanceTo(reflectedPoint) <= .035 && sample.normal.dot(reflectedNormal.negate()) > .75 ? sample : undefined;
}

export function reanchorPlacement(surface: RingSurface, placement: Pick<SurfaceAnchorBinding, "revision" | "anchor">) {
  if (surface.status !== "ready" || !sameGeometry(surface.revision, placement.revision)) return;
  const point = new Vector3().fromArray(placement.anchor.point);
  const normal = new Vector3().fromArray(placement.anchor.normal);
  const sample = surface.cast(new Ray(point.clone().addScaledVector(normal, .002), normal.clone().negate()),
    { far: .004, path: placement.anchor.nodePath });
  if (!sample || sample.anchor.nodeName !== placement.anchor.nodeName || sample.anchor.triangle !== placement.anchor.triangle ||
      sample.point.distanceTo(point) > .001 || sample.normal.dot(normal) <= .98) return;
  const orientation = new Quaternion().fromArray(placement.anchor.orientation).normalize();
  const previousAxis = axes[1].clone().applyQuaternion(orientation);
  if (previousAxis.dot(normal) < .98) return;
  // Transport the saved tangent to the sampled surface without resetting its rotation about the normal.
  orientation.premultiply(new Quaternion().setFromUnitVectors(previousAxis, sample.normal)).normalize();
  return { ...sample, anchor: { ...sample.anchor, orientation: orientation.toArray() } };
}

export function evaluatePlacement(surface: RingSurface, hit: SurfaceHit | undefined, request: {
  id: string; revision: GeometryRevision; stone: StoneAppearance; setting: CustomPlacement["setting"]; placed: readonly CustomPlacement[];
  engravings?: readonly SurfaceEngraving[];
}): PlacementResult {
  if (surface.status !== "ready") return { status: "blocked", reason: "BODY_UNAVAILABLE" };
  if (!sameGeometry(request.revision, surface.revision)) return { status: "blocked", reason: "REVISION_MISMATCH" };
  if (request.setting === "flush" && !surface.flushPreview) return { status: "blocked", reason: "SETTING_UNAVAILABLE" };
  if (!hit) return { status: "blocked", reason: "RAY_MISS" };
  if (!sameGeometry(hit.revision, surface.revision)) return { status: "blocked", reason: "REVISION_MISMATCH" };
  if (!stoneAppearanceSchema.safeParse(request.stone).success) return { status: "blocked", reason: "INVALID_INPUT" };
  const dim = effectiveStoneDimensions(request.stone, surface.mmPerModelUnit, surface.previewScale?.mmPerModelUnit);
  if (!dim) return { status: "blocked", reason: "SCALE_UNAVAILABLE" };
  if (Math.max(dim.width, dim.length, dim.depth) > .35) return { status: "blocked", reason: "PROHIBITED_SURFACE" };
  if (request.setting === "flush" && !supportsFlushSeat(surface, hit, dim)) return { status: "blocked", reason: "SETTING_UNAVAILABLE" };
  const radius = Math.max(dim.width, dim.length, dim.depth) / 2;
  const previewCenter = hit.point.clone().addScaledVector(hit.normal, dim.depth / 2);
  if (surface.protectedZones.some((zone) => zone.distanceToPoint(hit.point) <= radius))
    return { status: "blocked", reason: "PROTECTED_ENGRAVING" };
  if (surface.prohibitedZones.some((zone) => zone.distanceToPoint(hit.point) <= radius))
    return { status: "blocked", reason: "PROHIBITED_SURFACE" };
  const overlap = request.placed.some((stone) => {
    if (stone.id === request.id || !sameGeometry(stone.revision, surface.revision)) return false;
    const existing = effectiveStoneDimensions(stone.stone, surface.mmPerModelUnit, surface.previewScale?.mmPerModelUnit);
    if (!existing) return true;
    const center = new Vector3().fromArray(stone.anchor.point).addScaledVector(new Vector3().fromArray(stone.anchor.normal), existing.depth / 2);
    return center.distanceTo(previewCenter) < radius + Math.max(existing.width, existing.length, existing.depth) / 2 - epsilon;
  });
  if (overlap) return { status: "blocked", reason: "OVERLAP" };

  const warnings: PlacementWarning[] = [];
  if (!surface.mmPerModelUnit || request.stone.dimensions.unit === "normalized") warnings.push("UNCERTAIN_SCALE");
  if (!surface.hole) warnings.push("UNCERTAIN_FIT");
  const { tangent, bitangent } = surfaceOrientation(hit.normal);
  const directions = [[tangent, dim.width], [bitangent, dim.length]] as const;
  const samples = directions.flatMap(([direction, size]) => [-1, 1].map((sign) => surface.cast(
    new Ray(hit.point.clone().addScaledVector(hit.normal, .045).addScaledVector(direction, size * .4 * sign), hit.normal.clone().negate()),
    { far: .09, path: hit.anchor.nodePath })));
  if (samples.some((sample) => !sample)) warnings.push("LIMITED_FOOTPRINT");
  if (samples.some((sample) => sample && sample.normal.dot(hit.normal) < .88)) warnings.push("CURVED_SURFACE");
  if (surface.outsideOnly && surface.hole) {
    const { center, axis } = surface.hole;
    const outer = (sample: SurfaceHit) => {
      const radial = sample.point.clone().sub(center);
      radial.addScaledVector(axis, -radial.dot(axis));
      return radial.normalize().dot(sample.normal) >= .15;
    };
    if (!outer(hit) || samples.some(sample => !sample || !outer(sample) || sample.normal.dot(hit.normal) < .7)) {
      return { status: "blocked", reason: "PROHIBITED_SURFACE" };
    }
  }
  const thickness = surface.cast(new Ray(hit.point.clone().addScaledVector(hit.normal, -.002), hit.normal.clone().negate()),
    { twoSided: true, far: .7, path: hit.anchor.nodePath });
  if (thickness && thickness.normal.dot(hit.normal) < -.3 && thickness.point.distanceTo(hit.point) < dim.depth)
    warnings.push("THIN_ESTIMATED_WALL");
  else if (!thickness || thickness.normal.dot(hit.normal) >= -.3) {
    if (!warnings.includes("UNCERTAIN_FIT")) warnings.push("UNCERTAIN_FIT");
  }
  const placement = customPlacementSchema.safeParse({ kind: "custom-surface", id: request.id, revision: surface.revision,
    anchor: hit.anchor, stone: request.stone, setting: request.setting, warnings, review: "technical-review-required" }).data;
  if (!placement) return { status: "blocked", reason: "INVALID_INPUT" };
  if (request.engravings?.length) {
    const revalidated: SurfaceEngraving[] = [];
    for (const engraving of request.engravings) {
      if (!sameGeometry(surface.revision, engraving.revision)) return { status: "blocked", reason: "REVISION_MISMATCH" };
      const anchor = reanchorPlacement(surface, engraving)?.anchor;
      if (!anchor) return { status: "blocked", reason: "PROTECTED_ENGRAVING" };
      revalidated.push({ ...engraving, anchor });
    }
    const collision = validateSurfaceFootprint(surface.revision, placement, revalidated, surface.physicalScale, surface.previewScale);
    if (collision.status === "blocked") return {
      status: "blocked", reason: collision.reason === "OVERLAP" ? "PROTECTED_ENGRAVING" : collision.reason,
    };
  }
  return { status: warnings.length ? "preview-with-concerns" : "valid-preview", placement };
}
