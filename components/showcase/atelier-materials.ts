import { showroomCampaign } from "@/lib/catalog/showroom-campaign";
import type { StudioRing } from "@/lib/catalog/studio-retail";

export const atelierRing = showroomCampaign[0];

export const atelierFinishes = [
  { key: "yellow", name: "Yellow Gold 18K", color: "#dfb778", roughness: .22, reflection: "#fff0d8" },
  { key: "white", name: "White Gold 18K", color: "#cbd5de", roughness: .19, reflection: "#dcf0ff" },
  { key: "rose", name: "Rose Gold 18K", color: "#d9a18b", roughness: .24, reflection: "#ffe1d8" },
] as const;

export type AtelierFinish = typeof atelierFinishes[number];

export function atelierOptions(ring: StudioRing) {
  if (ring.templateId !== atelierRing.templateId || ring.templateCode !== atelierRing.templateCode) return [];
  return atelierFinishes.flatMap((finish) => {
    const variant = ring.variants.find(({ materialName, inStock }) => materialName === finish.name && inStock === true);
    return variant ? [{ ...finish, variantId: variant.id }] : [];
  });
}

export function atelierPoster(finish: AtelierFinish) {
  return `/showcase/atelier/${finish.key}-signet.webp`;
}
