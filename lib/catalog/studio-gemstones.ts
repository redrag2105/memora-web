import type { StandardStoneOption } from "./gemstone-compatibility.ts";
import type { StudioRing } from "./studio-retail.ts";

type CertifiedOption = NonNullable<StudioRing["certifiedOptions"]>[number];
type StudioGemstoneCatalog = Pick<StudioRing, "standardStones" | "certifiedSlots" | "certifiedOptions" | "requiredSlots">;

export type StudioGemstonePosition = {
  slotNumber: number;
  required: boolean;
  standard: StandardStoneOption[];
  certified: CertifiedOption[];
};

export function studioGemstonePositions(catalog: StudioGemstoneCatalog, variantId: string) {
  const positions = new Map<number, StudioGemstonePosition>();
  function position(slotNumber: number) {
    const entry = positions.get(slotNumber) ?? { slotNumber, required: catalog.requiredSlots?.includes(slotNumber) ?? false,
      standard: [], certified: [] };
    positions.set(slotNumber, entry);
    return entry;
  }
  catalog.requiredSlots?.forEach(position);
  for (const option of catalog.standardStones ?? []) {
    if (option.variantId === variantId) position(option.slotNumber).standard.push(option);
  }
  const certifiedSlots = new Set(catalog.certifiedSlots);
  for (const option of catalog.certifiedOptions ?? []) {
    if (option.variantId === variantId && certifiedSlots.has(option.slotNumber)) position(option.slotNumber).certified.push(option);
  }
  return [...positions.values()].sort((a, b) => a.slotNumber - b.slotNumber);
}
