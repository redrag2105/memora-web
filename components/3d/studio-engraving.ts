import { CanvasTexture, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D } from "three";
import { z } from "zod";
import { studioSampleLimit } from "../../lib/catalog/studio-engraving.ts";
import type { EngravingExampleKind } from "../../lib/engraving-examples.ts";

const pair = z.tuple([z.number(), z.number()]);
const artworkPlacement = z.object({
  center_uv: pair.optional(), center_mm: pair.optional(), center: pair.optional(),
  size_mm: z.union([z.number().positive(), z.tuple([z.number().positive(), z.number().positive()])]), rotation_deg: z.number(),
});
const placement = z.object({
  template_id: z.string(), units: z.literal("mm"),
  engrave_surface: z.object({ node: z.string(), uv: z.object({
    name: z.string(), gltf_attribute: z.literal("TEXCOORD_0"), mm_per_uv_unit: z.number().positive(), uv_origin_mm: pair.optional(),
  }) }),
  packages: z.object({ SOUNDWAVE: z.object({ fixed: artworkPlacement }).optional(),
    FINGERPRINT: z.object({ default: artworkPlacement }).optional() }),
});

export function bindStudioEngraving(scene: Object3D, templateCode: string, kind: EngravingExampleKind) {
  const candidates: Object3D[] = [];
  scene.traverse((node) => { if (node.userData.memora_role === "engrave_surface") candidates.push(node); });
  const [mesh] = candidates;
  if (candidates.length !== 1 || !(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial) || !mesh.material.visible) return undefined;
  for (let parent: Object3D | null = mesh; parent; parent = parent.parent) if (!parent.visible) return undefined;
  const raw: unknown = mesh.userData.memora_engrave_json;
  let asset: z.infer<typeof placement> | undefined;
  try { if (typeof raw === "string" && raw.length <= 65_536) asset = placement.safeParse(JSON.parse(raw)).data; } catch { return undefined; }
  if (!asset || asset.template_id !== templateCode || asset.engrave_surface.node !== mesh.name ||
      asset.engrave_surface.uv.name !== mesh.userData.memora_uv_map) return undefined;
  let matchingNames = 0;
  scene.traverse((node) => { if (node.name === mesh.name) matchingNames += 1; });
  const uv = mesh.geometry.getAttribute("uv");
  if (matchingNames !== 1 || !uv || uv.itemSize !== 2 || uv.count !== mesh.geometry.getAttribute("position")?.count) return undefined;
  const design = kind === "soundwave" ? asset.packages.SOUNDWAVE?.fixed : asset.packages.FINGERPRINT?.default;
  if (!design) return undefined;
  const { mm_per_uv_unit: unit, uv_origin_mm: origin } = asset.engrave_surface.uv;
  const mm = design.center_mm ?? design.center;
  const point = design.center_uv ?? (mm && origin ? [(mm[0] - origin[0]) / unit, (mm[1] - origin[1]) / unit] : undefined);
  if (!point) return undefined;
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
      center[0] > minU && center[0] < maxU && center[1] > minV && center[1] < maxV && size[0] <= 1 && size[1] <= 1)) return undefined;
  // The GLB's V axis runs opposite to the published authoring coordinates.
  return { mesh, center, size, rotation: -design.rotation_deg * Math.PI / 180 };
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

export async function makeStudioEngraving(svg: string, surface: NonNullable<ReturnType<typeof bindStudioEngraving>>, signal: AbortSignal) {
  const sample = sanitizeSample(svg);
  const image = await decode(sample.svg, signal);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Texture canvas unavailable");
  const width = Math.min(surface.size[0], surface.size[1] * sample.aspect) * canvas.width;
  const height = width / sample.aspect;
  ctx.translate(surface.center[0] * canvas.width, surface.center[1] * canvas.height);
  ctx.rotate(surface.rotation);
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  ctx.globalCompositeOperation = "source-in";
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  const material = new MeshBasicMaterial({ map: texture, color: "#433933", transparent: true, opacity: 0.83, alphaTest: 0.03,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
  const overlay = new Mesh(surface.mesh.geometry, material);
  return {
    apply: () => surface.mesh.add(overlay),
    dispose() { overlay.removeFromParent(); material.dispose(); texture.dispose(); },
  };
}
