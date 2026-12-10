import { Mesh, MeshPhysicalMaterial, MeshStandardMaterial, type Object3D } from "three";
import {
  fitGemstonePreview, type GemstoneAnchorMetadata, type GemstonePreview, type GemstonePreviewFailure, type GemstonePreviewOutcome,
} from "../../lib/catalog/gemstone-preview.ts";

export const isGemstoneSetting = (name: string) => /^GEM_SETTING(?:_|$)/i.test(name);
const isStoneMesh = (name: string) => /^GEMSTONE(?:_|$)/i.test(name);

export function bindStudioGemstoneSlots(model: Object3D, metadata?: GemstoneAnchorMetadata) {
  const slots = new Map<number, { anchor: Object3D; stone: Mesh; settings: Mesh[] }>();
  const failures = new Map<number, GemstonePreviewFailure>(metadata?.issues.map(({ slotNumber, reason }) => [slotNumber, reason]));
  const anchors = metadata?.anchors ?? [];
  const nodes = new Map<string, Object3D | null>();
  const names = new Set(anchors.map(({ nodeName }) => nodeName));
  model.traverse((node) => {
    if (names.has(node.name)) nodes.set(node.name, nodes.has(node.name) ? null : node);
  });
  for (const { nodeName, slotNumber } of anchors) {
    const anchor = nodes.get(nodeName);
    if (anchor === null) { failures.set(slotNumber, "AMBIGUOUS_ANCHOR"); continue; }
    if (!anchor) { failures.set(slotNumber, "MISSING_ANCHOR"); continue; }
    if (anchor.userData.memora_role !== "gem_slot" || anchor.userData.memora_gem !== "round_brilliant") {
      failures.set(slotNumber, "INVALID_ANCHOR_METADATA");
      continue;
    }
    const stones = anchor.children.filter((child): child is Mesh => child instanceof Mesh && isStoneMesh(child.name));
    const settings = anchor.children.filter((child): child is Mesh => child instanceof Mesh && isGemstoneSetting(child.name));
    if (!stones.length) failures.set(slotNumber, "MISSING_STONE_MESH");
    else if (stones.length > 1) failures.set(slotNumber, "AMBIGUOUS_STONE_MESH");
    else if (!settings.length) failures.set(slotNumber, "MISSING_SETTING_MESH");
    else slots.set(slotNumber, { anchor, stone: stones[0], settings });
  }
  return { slots, failures, invalidMetadata: metadata?.state === "invalid" };
}

export function showStudioGemstone({ slots, failures, invalidMetadata }: ReturnType<typeof bindStudioGemstoneSlots>,
  selection: GemstonePreview, keepDefaultFootprint = false): GemstonePreviewOutcome & { clear?: () => void } {
  const slot = slots.get(selection.slotNumber);
  if (!slot) return { status: "unavailable", reason: failures.get(selection.slotNumber) ?? (invalidMetadata ? "INVALID_ANCHOR_METADATA" : "MISSING_ANCHOR") };
  const { anchor, stone, settings } = slot;
  for (let parent: Object3D | null = anchor; parent; parent = parent.parent) {
    if (!parent.visible) return { status: "unavailable", reason: "HIDDEN_PARENT" };
  }
  const originalMaterial = stone.material;
  const fit = fitGemstonePreview(selection, anchor.userData, keepDefaultFootprint);
  if (typeof fit === "string") return { status: "unavailable", reason: fit };
  if (!(originalMaterial instanceof MeshStandardMaterial) || !originalMaterial.visible) {
    return { status: "unavailable", reason: "UNSUPPORTED_MATERIAL" };
  }

  const material = originalMaterial.clone();
  material.color.set(fit.color);
  material.roughness = Math.min(material.roughness, 0.16);
  material.envMapIntensity = Math.max(material.envMapIntensity, 1.6);
  if (material instanceof MeshPhysicalMaterial) material.transmission = Math.min(material.transmission, 0.5);

  const originalScale = anchor.scale.clone();
  const visibility = [stone, ...settings].map((mesh) => ({ mesh, visible: mesh.visible }));
  let cleared = false;
  // This GLB convention uses Y up, with the stone's footprint in the local XZ plane.
  anchor.scale.set(originalScale.x * fit.scale, originalScale.y * fit.scale, originalScale.z * fit.scale * fit.widthScale);
  stone.material = material;
  stone.visible = true;
  settings.forEach((setting) => { setting.visible = true; });
  return {
    status: fit.status,
    clear() {
      if (cleared) return;
      cleared = true;
      anchor.scale.copy(originalScale);
      stone.material = originalMaterial;
      visibility.forEach(({ mesh, visible }) => { mesh.visible = visible; });
      material.dispose();
    },
  };
}
