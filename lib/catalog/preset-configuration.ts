import type { PublicCatalogMaterial, PublicRingPackage } from "./public-catalog.ts";
import type { StudioRing } from "./studio-retail.ts";
import { isStudioSize, studioSizeNumber } from "./studio-size.ts";
import { studioGemstonePositions, type StudioGemstonePosition } from "./studio-gemstones.ts";
import { distinctGemstoneChoices, gemstoneChoiceSchema, certifiedPricePair, gemstoneLimit, type GemstoneChoice } from "./gemstone-selection.ts";

export type PresetMaterial = { id: string; name: string; materialCode?: PublicCatalogMaterial["materialCode"] };
export type PresetVariant = StudioRing["variants"][number] & { materialId: string };
export type PresetCatalog = Pick<StudioRing, "templateCode" | "templateId" | "standardStones" | "requiredSlots" |
  "certifiedSlots" | "certifiedOptions"> & { variants: PresetVariant[]; materials: PresetMaterial[]; packages: PublicRingPackage[];
    slotTypes?: Record<number, string> };

export function presetVariant(variants: PresetVariant[], size: string, previous?: string) {
  const candidates = variants.filter(({ inStock }) => inStock !== false);
  const current = candidates.find(({ id }) => id === previous);
  if (!size) return current ?? candidates[0];
  return candidates.find(({ standardSize }) => standardSize === studioSizeNumber(size)) ??
    (current && isStudioSize(size, current) ? current : candidates.find((candidate) => isStudioSize(size, candidate)));
}

export function compatiblePresetStone(positions: StudioGemstonePosition[], stone: GemstoneChoice) {
  const position = positions.find(({ slotNumber }) => slotNumber === stone.slotNumber);
  return stone.certifiedGemstoneId
    ? position?.certified.find(({ optionId }) => optionId === stone.optionId)
    : position?.standard.find(({ optionId, inStock }) => optionId === stone.optionId && inStock !== false);
}

export function presetStonesForVariant(catalog: PresetCatalog, variant: PresetVariant, stones: GemstoneChoice[], variantChanged: boolean) {
  const positions = studioGemstonePositions(catalog, variant.id);
  // The availability of an exact certified unit was read for its original variant.
  return stones.filter((stone) => (!variantChanged || !stone.certifiedGemstoneId) && compatiblePresetStone(positions, stone));
}

export function encodePresetStones(stones: GemstoneChoice[]) {
  return stones.map(({ slotNumber, optionId, certifiedGemstoneId, priceVersionId }) =>
    certifiedGemstoneId ? [slotNumber, optionId, certifiedGemstoneId, priceVersionId].join(":") : `${slotNumber}:${optionId}`).join(",");
}

export function decodePresetStones(input: unknown): GemstoneChoice[] | undefined {
  if (typeof input !== "string" || input.length > gemstoneLimit * 128) return;
  const parts = input.split(",");
  if (parts.length > gemstoneLimit) return;
  const stones: GemstoneChoice[] = [];
  for (const part of parts) {
    const [slot, optionId, certifiedGemstoneId, priceVersionId, extra] = part.split(":");
    if (extra !== undefined || !/^\d{1,8}$/.test(slot)) return;
    const stone = gemstoneChoiceSchema.refine(certifiedPricePair).safeParse({
      slotNumber: Number(slot), optionId, certifiedGemstoneId, priceVersionId,
    }).data;
    if (!stone) return;
    stones.push(stone);
  }
  return distinctGemstoneChoices(stones) ? stones : undefined;
}
