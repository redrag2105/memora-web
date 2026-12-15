import {
  Box3, Color, Group, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Triangle, Vector3, DoubleSide,
  type BufferGeometry, type Material, type Object3D,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { normalizeRingObject } from "@/components/3d/prepare-ring-model";
import { inspectStudioEngraving, makeStudioEngraving } from "@/components/3d/studio-engraving";
import { bindStudioRelief } from "@/components/3d/studio-engraving-relief";
import { bindStudioGemstoneSlots, showStudioGemstone } from "@/components/3d/studio-gemstone-model";
import { publicRingAssetKey } from "@/lib/catalog/public-catalog";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { studioAssetSchema, studioRingSchema } from "@/lib/catalog/studio-retail";

const pieces = {
  fingerprint: { id: "9898929b-c9aa-4136-aecb-345098ee3d7c", code: "SIGNET_001_FP", package: "FINGERPRINT", sample: "NATURAL" },
  soundwave: { id: "044cd74f-3d57-46d6-8d6e-08ab9d674b0e", code: "BAR_001_SW", package: "SOUNDWAVE", sample: "CLASSIC" },
} as const;
type Trace = keyof typeof pieces;
type Surface = NonNullable<ReturnType<typeof inspectStudioEngraving>["surface"]>;
type Engraving = Extract<Awaited<ReturnType<typeof makeStudioEngraving>>, { reason: undefined }>;

async function read(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal, redirect: "error" });
  if (!response.ok) throw new Error("Published showcase resource unavailable");
  return response;
}

async function readPiece(trace: Trace, signal: AbortSignal) {
  const piece = pieces[trace];
  const endpoint = "/api/catalog/studio?ring=" + piece.id;
  const ring = studioRingSchema.parse(await read(endpoint, signal).then((r) => r.json()));
  if (ring.templateCode !== piece.code || ring.templateId !== piece.id || !ring.packages.includes(piece.package)) {
    throw new Error("Showcase template mismatch");
  }
  const asset = studioAssetSchema.parse(ring.modelUrl ? ring : await read(endpoint + "&part=model&fresh=1", signal).then((r) => r.json()));
  const url = new URL(asset.modelUrl);
  if (url.origin !== "https://cdn.memora.style" || url.username || url.password || !publicRingAssetKey(url.pathname, piece.id)) {
    throw new Error("Unexpected showcase asset origin");
  }
  const finish = ring.variants.find((variant) => variant.materialName === "Yellow Gold 18K" && variant.inStock !== false);
  if (!finish) throw new Error("Showcase finish unavailable");
  return { ...ring, ...asset, finish };
}

function disposeModel(scene: Object3D) {
  const geometries = new Set<BufferGeometry>(), materials = new Set<Material>();
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    geometries.add(node.geometry);
    for (const material of [node.material].flat()) materials.add(material);
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}

function silhouettePoints(scene: Object3D) {
  const directions = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new Vector3(x, y, z))))
    .filter((direction) => direction.lengthSq());
  const points = directions.map(() => new Vector3());
  const furthest = directions.map(() => -Infinity);
  const vertex = new Vector3();
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    if (!(node instanceof Mesh) || !node.visible) return;
    const position = node.geometry.getAttribute("position");
    for (let i = 0; i < position.count; i += Math.max(1, Math.floor(position.count / 3500))) {
      vertex.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld);
      directions.forEach((direction, index) => {
        const distance = vertex.dot(direction);
        if (distance <= furthest[index]) return;
        furthest[index] = distance;
        points[index].copy(vertex);
      });
    }
  });
  return points;
}

function readUvPoint(surface: Surface, u: number, v: number) {
  const { geometry } = surface.mesh;
  const uv = geometry.getAttribute("uv"), xyz = geometry.getAttribute("position"), index = geometry.index;
  const sample = new Vector3(u, v, 0), bary = new Vector3();
  const a = new Vector3(), b = a.clone(), c = a.clone();
  for (let i = 0; i < (index?.count ?? uv.count); i += 3) {
    const i0 = index?.getX(i) ?? i, i1 = index?.getX(i + 1) ?? i + 1, i2 = index?.getX(i + 2) ?? i + 2;
    a.set(uv.getX(i0), uv.getY(i0), 0);
    b.set(uv.getX(i1), uv.getY(i1), 0);
    c.set(uv.getX(i2), uv.getY(i2), 0);
    if (!Triangle.getBarycoord(sample, a, b, c, bary) || Math.min(bary.x, bary.y, bary.z) < -.0001) continue;
    const local = a.fromBufferAttribute(xyz, i0).multiplyScalar(bary.x)
      .addScaledVector(b.fromBufferAttribute(xyz, i1), bary.y)
      .addScaledVector(c.fromBufferAttribute(xyz, i2), bary.z);
    return surface.mesh.localToWorld(local);
  }
  throw new Error("Artwork center misses the published UV surface");
}

function makeSourceArt(surface: Surface, { texture, footprint: { width, height } }: Engraving) {
  const [u, v] = surface.center;
  const center = readUvPoint(surface, u, v);
  const right = readUvPoint(surface, u + .012, v).sub(center).divideScalar(.012);
  const down = readUvPoint(surface, u, v + .012).sub(center).divideScalar(.012);
  const normal = new Vector3().crossVectors(down, right).normalize();
  if (normal.y < 0) normal.negate();
  const geometry = new PlaneGeometry(1, 1);
  const position = geometry.getAttribute("position"), uv = geometry.getAttribute("uv");
  const corner = new Vector3();
  const cos = Math.cos(surface.rotation), sin = Math.sin(surface.rotation);
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index) * width, y = -position.getY(index) * height;
    const du = x * cos - y * sin, dv = x * sin + y * cos;
    corner.copy(right).multiplyScalar(du).addScaledVector(down, dv);
    position.setXYZ(index, corner.x, corner.y, corner.z);
    uv.setXY(index, u + du, v + dv);
  }
  const material = new ShaderMaterial({
    uniforms: { groove: { value: texture }, edge: { value: 0 }, strength: { value: 1 } },
    vertexShader: "varying vec2 surfaceUv; void main(){surfaceUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader: "uniform sampler2D groove;uniform float edge;uniform float strength;varying vec2 surfaceUv;void main(){float a=texture2D(groove,surfaceUv).b*(1.0-smoothstep(edge-.025,edge,surfaceUv.x))*strength;if(a<.015)discard;gl_FragColor=vec4(.095,.135,.23,a);}",
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = "Showcase trace source";
  mesh.visible = false;
  return { mesh, center, normal, left: u - width * .65, right: u + width * .65 };
}

async function prepareRing(trace: Trace, signal: AbortSignal) {
  const [ring, sample] = await Promise.all([
    readPiece(trace, signal),
    read("/api/engraving-examples/" + trace + "?sample=" + pieces[trace].sample, signal).then((r) => r.json()),
  ]);
  if (typeof sample.sampleSvg !== "string") throw new Error("Showcase sample unavailable");
  const bytes = await read(ring.modelUrl, signal).then((response) => response.arrayBuffer());
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, new DataView(bytes).getUint32(12, true))));
  if (json.buffers?.some((item: { uri?: string }) => item.uri) || json.images?.length) {
    throw new Error("Showcase expects a self-contained untextured catalog GLB");
  }
  // This loader owns its parsed GLB. Studio and Collection have independent caches.
  const { scene } = await new GLTFLoader().parseAsync(bytes, "");
  let clearStone: (() => void) | undefined;
  let cleanupEngraving: (() => void) | undefined;
  const dispose = () => { cleanupEngraving?.(); clearStone?.(); disposeModel(scene); };
  try {
    signal.throwIfAborted();
    normalizeRingObject(scene, 2.25);
    scene.updateMatrixWorld(true);
    const binding = bindStudioGemstoneSlots(scene, ring.gemstoneAnchorMetadata);
    const selected = trace === "fingerprint" ? binding.slots.get(1) : undefined;
    for (const [number, slot] of binding.slots) {
      slot.stone.visible = false;
      slot.settings.forEach((setting) => { setting.visible = trace === "fingerprint" && number === 1; });
    }
    scene.traverse((node) => {
      if (!(node instanceof Mesh) || /^GEMSTONE/i.test(node.name)) return;
      for (const material of [node.material].flat()) {
        if (!(material instanceof MeshStandardMaterial)) continue;
        material.color.set(metalPreviewColor(ring.finish.materialName, "YG18K")).lerp(new Color("#ead5ae"), .48);
        material.roughness = Math.max(material.roughness * .9, /face|engrave/i.test(node.name) ? .175 : .195);
        material.metalness = .97;
        material.envMapIntensity = 1.12;
      }
    });
    if (trace === "fingerprint") {
      const sapphire = ring.standardStones?.find((option) => option.variantId === ring.finish.id &&
        option.slotNumber === 1 && option.color === "ROYAL_BLUE" && option.inStock !== false);
      if (!selected || !sapphire) throw new Error("Published sapphire seating unavailable");
      const result = showStudioGemstone(binding, sapphire, true);
      if (result.status === "unavailable") throw new Error(result.reason);
      clearStone = result.clear;
    }
    const inspected = inspectStudioEngraving(scene, ring.templateCode, trace, ring.engravingAnchor ?? undefined);
    if (!inspected.surface) throw new Error(inspected.reason);
    const engraving = await makeStudioEngraving(sample.sampleSvg, inspected.surface, signal);
    if (engraving.reason !== undefined) throw new Error(engraving.reason);
    cleanupEngraving = engraving.dispose;
    const relief = bindStudioRelief(inspected.surface.mesh);
    if (!relief) throw new Error("Published engraving material unavailable");
    relief.apply(engraving.texture, engraving.depthUv);
    cleanupEngraving = () => { relief.dispose(); engraving.dispose(); };
    const source = makeSourceArt(inspected.surface, engraving);
    cleanupEngraving = () => { source.mesh.geometry.dispose(); source.mesh.material.dispose(); relief.dispose(); engraving.dispose(); };
    const bounds = new Box3().setFromObject(scene);
    const silhouette = silhouettePoints(scene);
    const stone = selected && { ...selected, seat: selected.stone.position.clone(), scale: selected.anchor.getWorldScale(new Vector3()).y };
    const group = new Group();
    group.name = ring.templateCode;
    group.add(scene, source.mesh);
    return { group, source, relief, stone, bounds, silhouette, sample: sample.sampleSvg as string, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}

export async function prepareAssembly(signal: AbortSignal) {
  const all = await Promise.allSettled([prepareRing("fingerprint", signal), prepareRing("soundwave", signal)]);
  const [signet, bar] = all;
  if (signet.status === "fulfilled" && bar.status === "fulfilled" && !signal.aborted) {
    return { signet: signet.value, bar: bar.value, dispose() { signet.value.dispose(); bar.value.dispose(); } };
  }
  all.forEach((result) => { if (result.status === "fulfilled") result.value.dispose(); });
  throw (signet.status === "rejected" ? signet.reason : bar.status === "rejected" ? bar.reason : signal.reason);
}

export type AssemblyModels = Awaited<ReturnType<typeof prepareAssembly>>;
