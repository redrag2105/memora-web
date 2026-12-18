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

// Pack large handoffs without paying the URL cost of three text UUIDs per certificate.
const packedPrefix = "v1.";
const maxSlot = 99_999_999;
export function encodeHandoffStones(stones: GemstoneChoice[]) {
  const plain = encodePresetStones(stones);
  if (plain.length <= 1000 || stones.some(({ slotNumber }) => slotNumber > maxSlot)) return plain;
  const bytes = new Uint8Array(stones.reduce((sum, stone) => sum + (stone.certifiedGemstoneId ? 52 : 20), 0));
  const view = new DataView(bytes.buffer);
  let offset = 0;
  for (const { slotNumber, optionId, certifiedGemstoneId, priceVersionId } of stones) {
    view.setUint32(offset, slotNumber + (certifiedGemstoneId ? 0x80000000 : 0));
    offset += 4;
    for (const uuid of [optionId, certifiedGemstoneId, priceVersionId]) {
      if (!uuid) continue;
      const hex = uuid.replaceAll("-", "");
      for (let i = 0; i < 32; i += 2) bytes[offset++] = Number.parseInt(hex.slice(i, i + 2), 16);
    }
  }
  return packedPrefix + btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function decodeHandoffStones(input: string): GemstoneChoice[] | undefined {
  if (!/^[\w-]{27,4438}$/.test(input)) return;
  const raw = atob(input.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = Uint8Array.from(raw, (character) => character.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const choices: GemstoneChoice[] = [];
  let offset = 0;
  const uuid = () => {
    const hex = Array.from(bytes.subarray(offset, offset + 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
    offset += 16;
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
  };
  while (offset < bytes.length && choices.length < gemstoneLimit) {
    if (offset + 20 > bytes.length) return;
    const header = view.getUint32(offset);
    const certified = header >= 0x80000000;
    const slotNumber = header & 0x7fffffff;
    if (slotNumber > maxSlot || (certified && offset + 52 > bytes.length)) return;
    offset += 4;
    const optionId = uuid();
    const stone = gemstoneChoiceSchema.safeParse({ slotNumber, optionId,
      ...(certified && { certifiedGemstoneId: uuid(), priceVersionId: uuid() }) }).data;
    if (!stone) return;
    choices.push(stone);
  }
  return offset === bytes.length && distinctGemstoneChoices(choices) ? choices : undefined;
}

export function decodePresetStones(input: unknown): GemstoneChoice[] | undefined {
  if (typeof input !== "string" || input.length > gemstoneLimit * 128) return;
  if (input.startsWith(packedPrefix)) {
    try { return decodeHandoffStones(input.slice(packedPrefix.length)); } catch { return; }
  }
  const parts = input.split(",");
  if (parts.length > gemstoneLimit) return;
  const stones: GemstoneChoice[] = [];
  for (const part of parts) {
    const [slot, optionId, certifiedGemstoneId, priceVersionId, extra] = part.split(":");
    if (extra !== undefined || !/^\d{1,8}$/.test(slot)) return;
    const stone = gemstoneChoiceSchema.refine(certifiedPricePair).safeParse({
      slotNumber: Number(slot), optionId,
      ...(certifiedGemstoneId !== undefined || priceVersionId !== undefined ? { certifiedGemstoneId, priceVersionId } : {}),
    }).data;
    if (!stone) return;
    stones.push(stone);
  }
  return distinctGemstoneChoices(stones) ? stones : undefined;
}
