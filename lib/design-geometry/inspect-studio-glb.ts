import { generatedGlbByteLimit } from "../catalog/shape-generation.ts";
import { z } from "zod";

const index = z.number().int().nonnegative();
const manifest = z.object({
  asset: z.object({ version: z.literal("2.0") }),
  extensionsRequired: z.array(z.string()).max(0).optional(),
  scenes: z.array(z.object({ nodes: z.array(index).min(1).max(2048) })).min(1).max(32),
  scene: index.default(0),
  nodes: z.array(z.object({ mesh: index.optional(), children: z.array(index).optional() })).min(1).max(2048),
  meshes: z.array(z.object({ primitives: z.array(z.object({
    attributes: z.object({ POSITION: index }), indices: index.optional(), mode: z.literal(4).optional(),
  })).min(1).max(64) })).min(1).max(128),
  accessors: z.array(z.object({
    count: z.number().int().positive().max(2_000_000), type: z.string(), componentType: index,
    bufferView: index.optional(), byteOffset: index.default(0),
  })).min(1).max(2048),
  buffers: z.array(z.object({ byteLength: index, uri: z.never().optional() })).length(1),
  bufferViews: z.array(z.object({
    buffer: z.literal(0), byteOffset: index.default(0), byteLength: index, byteStride: z.number().int().min(4).max(252).optional(),
  })).max(2048),
  images: z.array(z.object({ bufferView: index, uri: z.never().optional() })).max(32).optional(),
});

/** Accept only self-contained, renderer-compatible triangle GLBs. This does not certify ring fit or placement. */
export function inspectStudioGlb(bytes: Uint8Array) {
  if (bytes.length < 32 || bytes.length > generatedGlbByteLimit) throw new Error("Model file size is unsupported.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== bytes.length) {
    throw new Error("Invalid GLB header.");
  }
  const jsonLength = view.getUint32(12, true);
  const binary = 20 + jsonLength;
  if (jsonLength > 2 * 1024 * 1024 || jsonLength % 4 || binary + 8 >= bytes.length ||
    view.getUint32(16, true) !== 0x4e4f534a || view.getUint32(binary + 4, true) !== 0x004e4942 ||
    view.getUint32(binary, true) + binary + 8 !== bytes.length) throw new Error("Invalid GLB chunks.");
  const data = manifest.parse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(20, binary))));
  const { byteLength } = data.buffers[0];
  if (byteLength > view.getUint32(binary, true) || data.bufferViews.some(({ byteOffset, byteLength: size }) => byteOffset + size > byteLength) ||
    data.images?.some(({ bufferView }) => !data.bufferViews[bufferView]) ||
    data.accessors.some(({ bufferView }) => bufferView !== undefined && !data.bufferViews[bufferView]) || !data.scenes[data.scene]) {
    throw new Error("Invalid GLB buffers.");
  }
  const seen = new Set<number>();
  const meshes = new Set<number>();
  function inBuffer(accessor: typeof data.accessors[number], elementSize: number) {
    const buffer = accessor.bufferView === undefined ? undefined : data.bufferViews[accessor.bufferView];
    if (!buffer) return false;
    const stride = buffer.byteStride ?? elementSize;
    return stride >= elementSize && accessor.byteOffset + stride * (accessor.count - 1) + elementSize <= buffer.byteLength;
  }
  let triangles = 0;
  function visit(id: number) {
    if (!data.nodes[id] || seen.has(id)) throw new Error("Invalid GLB node hierarchy.");
    seen.add(id);
    const { mesh, children } = data.nodes[id];
    if (mesh !== undefined) {
      if (!data.meshes[mesh]) throw new Error("Invalid GLB mesh.");
      meshes.add(mesh);
      for (const primitive of data.meshes[mesh].primitives) {
        const position = data.accessors[primitive.attributes.POSITION];
        const elements = primitive.indices === undefined ? position : data.accessors[primitive.indices];
        if (!position || position.type !== "VEC3" || position.componentType !== 5126 || !inBuffer(position, 12) ||
          !elements || elements.count % 3) {
          throw new Error("Unsupported GLB geometry.");
        }
        if (primitive.indices !== undefined) {
          const elementSize = elements.componentType === 5121 ? 1 : elements.componentType === 5123 ? 2 : elements.componentType === 5125 ? 4 : 0;
          if (!elementSize || elements.type !== "SCALAR" || !inBuffer(elements, elementSize)) throw new Error("Invalid GLB triangle indexes.");
        }
        triangles += elements.count / 3;
        if (triangles > 400_000) throw new Error("Model exceeds the Studio geometry budget.");
      }
    }
    children?.forEach(visit);
  }
  data.scenes[data.scene].nodes.forEach(visit);
  if (!triangles) throw new Error("Model has no visible triangle geometry.");
  return { meshCount: meshes.size, triangles };
}
