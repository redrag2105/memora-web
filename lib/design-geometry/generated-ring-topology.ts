import { Matrix3, Vector3, type BufferGeometry } from "three";

/** Audit a single unmodified mesh in the Studio's normalized frame. Weld seams for inspection only. */
export function inspectClosedRingBody(geometry: BufferGeometry) {
  const positions = geometry.getAttribute("position");
  if (!positions || positions.count > 120_000) return;
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  const span = bounds?.getSize(new Vector3()).length() ?? 0;
  if (!Number.isFinite(span) || span <= 0) return;
  const cells = new Map<string, number>();
  const welded: number[] = [];
  const parents: number[] = [];
  const tolerance = span * 1e-6;
  for (let i = 0; i < positions.count; i++) {
    const cell = [positions.getX(i), positions.getY(i), positions.getZ(i)]
      .map(value => Math.round(value / tolerance)).join(",");
    let vertex = cells.get(cell);
    if (vertex === undefined) {
      vertex = parents.length;
      cells.set(cell, vertex);
      parents.push(vertex);
    }
    welded.push(vertex);
  }
  function root(vertex: number) {
    while (parents[vertex] !== vertex) {
      parents[vertex] = parents[parents[vertex]];
      vertex = parents[vertex];
    }
    return vertex;
  }
  const index = geometry.index;
  const count = index?.count ?? positions.count;
  if (count > 360_000 || count < 12 || count % 3) return;
  const edges = new Map<number, { count: number; winding: number }>();
  const used = new Set<number>();
  for (let i = 0; i < count; i += 3) {
    const a = welded[index?.getX(i) ?? i], b = welded[index?.getX(i + 1) ?? i + 1], c = welded[index?.getX(i + 2) ?? i + 2];
    if (a === b || b === c || a === c) return;
    used.add(a); used.add(b); used.add(c);
    const start = root(a);
    parents[root(b)] = start;
    parents[root(c)] = start;
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      const key = Math.min(from, to) * parents.length + Math.max(from, to);
      const edge = edges.get(key) ?? { count: 0, winding: 0 };
      edge.count++;
      edge.winding += from < to ? 1 : -1;
      edges.set(key, edge);
    }
  }
  const component = root(welded[index?.getX(0) ?? 0]);
  if ([...used].some(vertex => root(vertex) !== component) ||
    [...edges.values()].some(({ count, winding }) => count !== 2 || winding !== 0)) return;
  // A continuous ring body is genus one. Closed blobs, double loops, and disconnected details
  // remain viewable but do not get placement authority from this preview audit.
  if (used.size - edges.size + count / 3 !== 0) return;
  return { positions, span };
}

/** Estimate a least-variance direction. RingSurface independently checks that it is a through-hole. */
export function estimateRingAxis(points: readonly Vector3[]) {
  if (!points.length) return;
  const mean = new Vector3();
  for (const point of points) mean.add(point);
  mean.divideScalar(points.length);
  let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
  for (const point of points) {
    const x = point.x - mean.x, y = point.y - mean.y, z = point.z - mean.z;
    xx += x * x; yy += y * y; zz += z * z; xy += x * y; xz += x * z; yz += y * z;
  }
  const inverse = new Matrix3().set(xx, xy, xz, xy, yy, yz, xz, yz, zz).invert();
  const axis = new Vector3(1, .71, .47).normalize();
  for (let i = 0; i < 16; i++) axis.applyMatrix3(inverse).normalize();
  return axis.lengthSq() > .99 ? axis : undefined;
}
