import { Mesh, MeshStandardMaterial, type Object3D } from "three";
import { z } from "zod";
import { studioSampleLimit, type EngravingAnchor } from "../../lib/catalog/studio-engraving.ts";
import type { EngravingExampleKind } from "../../lib/engraving-examples.ts";
import { engravingDepthUv, engravingReliefTexture, engravingTextureSize as textureSize } from "./studio-engraving-relief.ts";

const pair = z.tuple([z.number(), z.number()]);
const artworkPlacement = z.object({
  center_uv: pair.optional(), center_mm: pair.optional(), center: pair.optional(),
  size_mm: z.union([z.number().positive(), z.tuple([z.number().positive(), z.number().positive()])]), rotation_deg: z.number(),
});
const placement = z.object({
  template_id: z.string(), units: z.literal("mm"),
  engrave_surface: z.object({ node: z.string().min(1).optional(), uv: z.object({
    name: z.string(), gltf_attribute: z.literal("TEXCOORD_0"), mm_per_uv_unit: z.number().positive(), uv_origin_mm: pair.optional(),
  }) }),
  packages: z.object({ SOUNDWAVE: z.object({ fixed: artworkPlacement }).optional(),
    FINGERPRINT: z.object({ default: artworkPlacement }).optional() }),
});

export type EngravingPreviewFailure = "MISSING_ENGRAVING_ANCHOR" | "MISSING_ENGRAVING_SURFACE" | "AMBIGUOUS_SURFACE" | "UNSUPPORTED_MATERIAL" |
  "HIDDEN_SURFACE" | "INVALID_PLACEMENT_METADATA" | "TEMPLATE_MISMATCH" | "MISSING_UV" | "INVALID_UV_PLACEMENT" |
  "ARTWORK_OUT_OF_BOUNDS" | "UNSUPPORTED_SVG" | "TEXTURE_DECODE_FAILED";

export type EngravingPreviewResult = { status: "shown" } | { status: "unavailable"; reason: EngravingPreviewFailure; retained?: boolean };
type Surface = { mesh: Mesh; center: readonly [number, number]; size: readonly [number, number]; rotation: number;
  bounds: readonly [number, number, number, number]; mmPerUvUnit: number; uvOriginMm?: readonly [number, number] };

export function engravingNodeMatches(node: Object3D, nodeName: string) {
  // GLTFLoader retains the authored name separately from its unique scene name.
  return (typeof node.userData.name === "string" ? node.userData.name : node.name) === nodeName;
}

export function inspectStudioEngraving(scene: Object3D, templateCode: string, kind: EngravingExampleKind, anchor?: EngravingAnchor,
  isVisible = (node: Object3D) => node.visible):
  { surface: Surface; reason?: never } | { surface?: never; reason: EngravingPreviewFailure } {
  if (!anchor) return { reason: "MISSING_ENGRAVING_ANCHOR" };
  const candidates: Object3D[] = [];
  scene.traverse((node) => { if (engravingNodeMatches(node, anchor.nodeName)) candidates.push(node); });
  const [mesh] = candidates;
  if (!mesh) return { reason: "MISSING_ENGRAVING_SURFACE" };
  if (candidates.length !== 1) return { reason: "AMBIGUOUS_SURFACE" };
  if (!(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial)) return { reason: "UNSUPPORTED_MATERIAL" };
  if (!mesh.material.visible) return { reason: "HIDDEN_SURFACE" };
  for (let parent: Object3D | null = mesh; parent; parent = parent.parent) if (!isVisible(parent)) return { reason: "HIDDEN_SURFACE" };
  const raw: unknown = mesh.userData.memora_engrave_json;
  let asset: z.infer<typeof placement> | undefined;
  try {
    const spec = typeof raw === "string" ? (raw.length <= 65_536 ? JSON.parse(raw) : undefined) : raw;
    asset = placement.safeParse(spec).data;
  } catch { /* Invalid extras. */ }
  if (!asset || (asset.engrave_surface.node !== undefined && asset.engrave_surface.node !== anchor.nodeName) ||
    (mesh.userData.memora_uv_map !== undefined && asset.engrave_surface.uv.name !== mesh.userData.memora_uv_map)) {
    return { reason: "INVALID_PLACEMENT_METADATA" };
  }
  if (asset.template_id !== templateCode) return { reason: "TEMPLATE_MISMATCH" };
  const uv = mesh.geometry.getAttribute("uv");
  if (!uv || uv.itemSize !== 2 || uv.count < 3 || uv.count !== mesh.geometry.getAttribute("position")?.count) return { reason: "MISSING_UV" };
  const design = kind === "soundwave" ? asset.packages.SOUNDWAVE?.fixed : asset.packages.FINGERPRINT?.default;
  if (!design) return { reason: "INVALID_PLACEMENT_METADATA" };
  const { mm_per_uv_unit: unit, uv_origin_mm: origin } = asset.engrave_surface.uv;
  const mm = design.center_mm ?? design.center;
  const point = design.center_uv ?? (mm && origin ? [(mm[0] - origin[0]) / unit, (mm[1] - origin[1]) / unit] : undefined);
  if (!point) return { reason: "INVALID_PLACEMENT_METADATA" };
  const center = [point[0], 1 - point[1]] as const;
  const size = typeof design.size_mm === "number" ? [design.size_mm / unit, design.size_mm / unit] as const
    : [design.size_mm[0] / unit, design.size_mm[1] / unit] as const;
  let minU = Infinity, minV = Infinity, maxU = -Infinity, maxV = -Infinity;
  for (let i = 0; i < uv.count; i += 1) {
    const u = uv.getX(i), v = uv.getY(i);
    minU = Math.min(minU, u); maxU = Math.max(maxU, u);
    minV = Math.min(minV, v); maxV = Math.max(maxV, v);
  }
  if (!(minU >= -0.001 && minV >= -0.001 && maxU <= 1.001 && maxV <= 1.001 &&
      center[0] > minU && center[0] < maxU && center[1] > minV && center[1] < maxV && size[0] <= 1 && size[1] <= 1)) return { reason: "INVALID_UV_PLACEMENT" };
  const uvOriginMm = origin ?? (mm ? [mm[0] - point[0] * unit, mm[1] - point[1] * unit] as const : undefined);
  return { surface: { mesh, center, size, rotation: -design.rotation_deg * Math.PI / 180, bounds: [minU, minV, maxU, maxV], mmPerUvUnit: unit, uvOriginMm } };
}

export function fitEngravingFootprint({ center, size, rotation, bounds }: Omit<Surface, "mesh">, aspect: number) {
  if (!Number.isFinite(aspect) || aspect <= 0) return undefined;
  const width = Math.min(size[0], size[1] * aspect), height = width / aspect;
  const halfU = (width * Math.abs(Math.cos(rotation)) + height * Math.abs(Math.sin(rotation))) / 2;
  const halfV = (width * Math.abs(Math.sin(rotation)) + height * Math.abs(Math.cos(rotation))) / 2;
  const tolerance = 1 / 1024;
  if (center[0] - halfU < bounds[0] - tolerance || center[0] + halfU > bounds[2] + tolerance ||
      center[1] - halfV < bounds[1] - tolerance || center[1] + halfV > bounds[3] + tolerance) return undefined;
  return { width, height };
}

const svgNamespace = "http://www.w3.org/2000/svg";
const tags = new Set(["g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon"]);
const attributes = new Set(["x", "y", "x1", "x2", "y1", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "d", "points",
  "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "fill-rule", "opacity", "transform"]);

function sanitizeSample(source: string) {
  if (source.length > studioSampleLimit || /<!|&/.test(source)) throw new Error("Invalid engraving sample");
  const input = new DOMParser().parseFromString(source, "image/svg+xml");
  const root = input.documentElement;
  if (root.localName !== "svg" || root.namespaceURI !== svgNamespace || input.querySelector("parsererror")) throw new Error("Invalid SVG");
  const bounds = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (!bounds || bounds.length !== 4 || !bounds.every(Number.isFinite)) throw new Error("Missing sample viewBox");
  const [x, y, width, height] = bounds;
  const aspect = width / height;
  if (width <= 0 || height <= 0 || aspect < 1 / 20 || aspect > 20) throw new Error("Invalid sample dimensions");
  const output = document.implementation.createDocument(svgNamespace, "svg");
  let nodes = 0;
  let marks = 0;
  function copy(source: Element, target: Element, depth: number) {
    if (++nodes > 2048 || depth > 12 || source.namespaceURI !== svgNamespace) throw new Error("Invalid sample structure");
    for (const { name, value } of Array.from(source.attributes)) {
      if (name === "xmlns" || name === "viewBox" || name.startsWith("data-")) continue;
      if (!attributes.has(name) || /url\s*\(|[<>]/i.test(value)) throw new Error("Unsupported sample attribute");
      target.setAttribute(name, value);
    }
    for (const child of Array.from(source.children)) {
      if (child.localName === "title" || child.localName === "desc") continue;
      if (!tags.has(child.localName)) throw new Error("Unsupported sample element");
      if (child.localName === "rect" && Number(child.getAttribute("x") ?? 0) === x && Number(child.getAttribute("y") ?? 0) === y &&
          [String(width), "100%"].includes(child.getAttribute("width") ?? "") && [String(height), "100%"].includes(child.getAttribute("height") ?? "")) continue;
      const element = output.createElementNS(svgNamespace, child.localName);
      if (child.localName !== "g") marks += 1;
      copy(child, element, depth + 1);
      target.appendChild(element);
    }
  }
  const target = output.documentElement;
  copy(root, target, 0);
  if (!marks) throw new Error("Empty engraving sample");
  target.setAttribute("viewBox", bounds.join(" "));
  target.setAttribute("width", "800");
  target.setAttribute("height", String(800 / aspect));
  return { svg: new XMLSerializer().serializeToString(target), aspect };
}

async function decode(svg: string, signal: AbortSignal) {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const image = new Image();
  const abort = () => { image.src = ""; };
  signal.addEventListener("abort", abort, { once: true });
  try {
    signal.throwIfAborted();
    image.src = url;
    await image.decode();
    signal.throwIfAborted();
    return image;
  } finally {
    signal.removeEventListener("abort", abort);
    URL.revokeObjectURL(url);
  }
}

// Rasterize the actual UV triangles, including holes and non-rectangular boundaries.
const islandMasks = new WeakMap<Surface["mesh"]["geometry"], Uint8ClampedArray>();
function coversArtwork(artwork: Uint8ClampedArray, mesh: Mesh) {
  const geo = mesh.geometry;
  let mask = islandMasks.get(geo);
  if (!mask) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = textureSize;
    const painter = canvas.getContext("2d");
    if (!painter) return false;
    const uv = geo.getAttribute("uv"), index = geo.index;
    const path = new Path2D();
    for (let i = 0; i + 2 < (index?.count ?? uv.count); i += 3) {
      const [a, b, c] = index ? [index.getX(i), index.getX(i + 1), index.getX(i + 2)] : [i, i + 1, i + 2];
      const ax = uv.getX(a), ay = uv.getY(a), bx = uv.getX(b), by = uv.getY(b), cx = uv.getX(c), cy = uv.getY(c);
      path.moveTo(ax * textureSize, ay * textureSize);
      if ((bx - ax) * (cy - ay) < (by - ay) * (cx - ax)) {
        path.lineTo(cx * textureSize, cy * textureSize); path.lineTo(bx * textureSize, by * textureSize);
      } else {
        path.lineTo(bx * textureSize, by * textureSize); path.lineTo(cx * textureSize, cy * textureSize);
      }
      path.closePath();
    }
    painter.fill(path);
    mask = painter.getImageData(0, 0, textureSize, textureSize).data;
    islandMasks.set(geo, mask);
  }
  let ink = 0, clipped = 0;
  for (let i = 3; i < artwork.length; i += 4) {
    ink += artwork[i];
    clipped += artwork[i] * (1 - mask[i] / 255);
  }
  return ink > 0 && clipped / ink <= 0.02;
}

export async function makeStudioEngraving(svg: string, surface: Surface, signal: AbortSignal) {
  let sample;
  try { sample = sanitizeSample(svg); } catch { return { reason: "UNSUPPORTED_SVG" as const }; }
  const fit = fitEngravingFootprint(surface, sample.aspect);
  if (!fit) return { reason: "ARTWORK_OUT_OF_BOUNDS" as const };
  let image;
  try { image = await decode(sample.svg, signal); } catch { return { reason: "TEXTURE_DECODE_FAILED" as const }; }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = textureSize;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { reason: "TEXTURE_DECODE_FAILED" as const };
  const width = fit.width * textureSize, height = fit.height * textureSize;
  ctx.translate(surface.center[0] * canvas.width, surface.center[1] * canvas.height);
  ctx.rotate(surface.rotation);
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  const pixels = ctx.getImageData(0, 0, textureSize, textureSize).data;
  canvas.width = canvas.height = 0;
  if (!coversArtwork(pixels, surface.mesh)) return { reason: "ARTWORK_OUT_OF_BOUNDS" as const };
  signal.throwIfAborted();
  const texture = engravingReliefTexture(pixels, textureSize, textureSize);
  const depthUv = engravingDepthUv(surface.mmPerUvUnit, Math.min(fit.width, fit.height) * surface.mmPerUvUnit);
  return { reason: undefined, texture, depthUv, footprint: fit, dispose: () => texture.dispose() };
}
