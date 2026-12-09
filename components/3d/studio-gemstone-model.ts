import { Mesh, MeshPhysicalMaterial, MeshStandardMaterial, type Object3D } from "three";
import { fitGemstonePreview, type GemstoneAnchor, type GemstonePreview, type GemstonePreviewStatus } from "../../lib/catalog/gemstone-preview.ts";

export const isGemstoneSetting = (name: string) => /^GEM_SETTING(?:_|$)/i.test(name);
const isStoneMesh = (name: string) => /^GEMSTONE(?:_|$)/i.test(name);

export function bindStudioGemstoneSlots(model: Object3D, anchors: readonly GemstoneAnchor[]) {
  const slots = new Map<number, { anchor: Object3D; stone: Mesh; settings: Mesh[] }>();
  const nodes = new Map<string, Object3D | null>();
  const names = new Set(anchors.map(({ nodeName }) => nodeName));
  model.traverse((node) => {
    if (names.has(node.name)) nodes.set(node.name, nodes.has(node.name) ? null : node);
  });
  for (const { nodeName, slotNumber } of anchors) {
    const anchor = nodes.get(nodeName);
    if (!anchor || anchor.userData.memora_role !== "gem_slot" || anchor.userData.memora_gem !== "round_brilliant") continue;
    const stones = anchor.children.filter((child): child is Mesh => child instanceof Mesh && isStoneMesh(child.name));
    const settings = anchor.children.filter((child): child is Mesh => child instanceof Mesh && isGemstoneSetting(child.name));
    if (stones.length === 1 && settings.length > 0) slots.set(slotNumber, { anchor, stone: stones[0], settings });
  }
  return slots;
}

export function showStudioGemstone(slots: ReturnType<typeof bindStudioGemstoneSlots>, selection: GemstonePreview, keepDefaultFootprint = false):
  { status: GemstonePreviewStatus; clear?: () => void } {
  const slot = slots.get(selection.slotNumber);
  if (!slot) return { status: "unavailable" };
  const { anchor, stone, settings } = slot;
  const originalMaterial = stone.material;
  const fit = fitGemstonePreview(selection, anchor.userData.memora_base_diameter_mm, anchor.userData.memora_allowed_diameters_mm, keepDefaultFootprint);
  if (!fit || !(originalMaterial instanceof MeshStandardMaterial)) return { status: "unavailable" };

  const material = originalMaterial.clone();
  material.color.set(fit.color);
  material.roughness = Math.min(material.roughness, 0.16);
  material.envMapIntensity = Math.max(material.envMapIntensity, 1.6);
  if (material instanceof MeshPhysicalMaterial) material.transmission = Math.min(material.transmission, 0.5);

  const originalScale = anchor.scale.clone();
  // This GLB convention uses Y up, with the stone's footprint in the local XZ plane.
  anchor.scale.set(originalScale.x * fit.scale, originalScale.y * fit.scale, originalScale.z * fit.scale * fit.widthScale);
  stone.material = material;
  stone.visible = true;
  settings.forEach((setting) => { setting.visible = true; });
  return {
    status: fit.status,
    clear() {
      anchor.scale.copy(originalScale);
      stone.material = originalMaterial;
      stone.visible = false;
      settings.forEach((setting) => { setting.visible = false; });
      material.dispose();
    },
  };
}
