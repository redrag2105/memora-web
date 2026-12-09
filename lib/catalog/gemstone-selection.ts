import { z } from "zod";

export const gemstoneChoiceSchema = z.strictObject({
  optionId: z.uuid(), slotNumber: z.int().nonnegative(),
  certifiedGemstoneId: z.uuid().optional(), priceVersionId: z.uuid().optional(),
});
export type GemstoneChoice = z.infer<typeof gemstoneChoiceSchema>;
export const certifiedPricePair = ({ certifiedGemstoneId, priceVersionId }: GemstoneChoice) =>
  Boolean(certifiedGemstoneId) === Boolean(priceVersionId);
export const gemstoneLimit = 64;

export function distinctGemstoneChoices(stones: readonly GemstoneChoice[]) {
  const certificates = stones.flatMap(({ certifiedGemstoneId }) => certifiedGemstoneId ? [certifiedGemstoneId.toLowerCase()] : []);
  return new Set(stones.map(({ slotNumber }) => slotNumber)).size === stones.length &&
    new Set(certificates).size === certificates.length;
}

export function sameGemstoneChoice(a: GemstoneChoice, b: GemstoneChoice) {
  return a.slotNumber === b.slotNumber && a.optionId === b.optionId &&
    a.certifiedGemstoneId === b.certifiedGemstoneId && a.priceVersionId === b.priceVersionId;
}

export function gemstoneChoices<T extends GemstoneChoice>({ gemstones, gemstone }: { gemstones?: T[]; gemstone?: T }): T[] {
  return gemstones ?? (gemstone ? [gemstone] : []);
}
