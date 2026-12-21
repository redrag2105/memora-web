import { TorusGeometry } from "three";

export const geometryFixtures = {
  band: { label: "Classic band", revisionId: "classic-band-v1", assetId: "memora-procedural-band-v1" },
  sculptural: { label: "Sculptural band", revisionId: "sculptural-band-v1", assetId: "memora-procedural-sculptural-v1" },
} as const;
export type GeometryFixture = keyof typeof geometryFixtures;
export const fixtureBodyName = "MEMORA_RING_BODY";

export function fixtureGeometry(shape: GeometryFixture) {
  const geometry = new TorusGeometry(.37, .105, 30, 72);
  if (shape === "band") return geometry;
  const positions = geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const angle = Math.atan2(y, x);
    const crown = ((1 + Math.sin(angle)) / 2) ** 4;
    const radius = Math.hypot(x, y);
    const rise = (radius - .37) * crown * .35 + crown * .022;
    positions.setXYZ(i, x + Math.cos(angle) * rise + crown * .028, y + Math.sin(angle) * rise,
      z * (.85 + crown * 1.2) + .017 * Math.cos(angle * 2));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Self-authored, geometry-only GLB fixture. Views use the renderer's ordinary GLTFLoader. */
export function fixtureGlb(shape: GeometryFixture): ArrayBuffer {
  const geometry = fixtureGeometry(shape);
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const indices = geometry.index!;
  const buffers = [positions.array, normals.array, indices.array].map((view) =>
    new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
  const aligned = (size: number) => Math.ceil(size / 4) * 4;
  const offsets = [0, aligned(buffers[0].length), aligned(buffers[0].length) + aligned(buffers[1].length)];
  const binarySize = offsets[2] + aligned(buffers[2].length);
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox!;
  const json = new TextEncoder().encode(JSON.stringify({
    asset: { version: "2.0", generator: "MEMORA M4A.1 procedural fixture" },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: fixtureBodyName, mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [.7, .58, .38, 1], metallicFactor: .85, roughnessFactor: .25 } }],
    buffers: [{ byteLength: binarySize }],
    bufferViews: buffers.map(({ length }, i) => ({ buffer: 0, byteOffset: offsets[i], byteLength: length })),
    accessors: [
      { bufferView: 0, componentType: 5126, count: positions.count, type: "VEC3", min: bounds.min.toArray(), max: bounds.max.toArray() },
      { bufferView: 1, componentType: 5126, count: normals.count, type: "VEC3" },
      { bufferView: 2, componentType: 5123, count: indices.count, type: "SCALAR" },
    ],
  }));
  const jsonSize = aligned(json.length);
  const bytes = new ArrayBuffer(28 + jsonSize + binarySize);
  const header = new DataView(bytes);
  [0x46546c67, 2, bytes.byteLength, jsonSize, 0x4e4f534a].forEach((value, index) => header.setUint32(index * 4, value, true));
  new Uint8Array(bytes, 20, jsonSize).fill(32);
  new Uint8Array(bytes, 20, json.length).set(json);
  header.setUint32(20 + jsonSize, binarySize, true);
  header.setUint32(24 + jsonSize, 0x004e4942, true);
  buffers.forEach((buffer, index) => new Uint8Array(bytes, 28 + jsonSize + offsets[index], buffer.length).set(buffer));
  geometry.dispose();
  return bytes;
}
