import { z } from "zod";
import { gemstoneAppearanceSchema } from "./gemstone-preview.ts";

const mapping = z.object({
  templateVariantId: z.uuid(),
  slotId: z.uuid(),
  slotNumber: z.int().nonnegative(),
  gemstoneOptionIds: z.array(z.uuid()),
});
const option = gemstoneAppearanceSchema.extend({
  id: z.uuid(), name: z.string().trim().min(1), isCertified: z.boolean(), status: z.string(), inStock: z.boolean().optional(),
});
const contract = z.object({ variantSlotOptions: z.array(mapping), gemstoneOptions: z.array(option) });

export type StandardStoneOption = z.infer<typeof gemstoneAppearanceSchema> & {
  optionId: string; name: string; slotNumber: number; variantId: string; inStock?: boolean;
};
export type CompatibleGemstone = StandardStoneOption & { isCertified: boolean };

export function readGemstoneCompatibility(raw: unknown, variants: readonly { id: string }[],
  slots: readonly { id?: string; slotNumber: number }[]) {
  const fields = z.object({ variantSlotOptions: z.unknown(), gemstoneOptions: z.unknown() }).safeParse(raw).data;
  if (!fields || fields.variantSlotOptions === undefined || fields.gemstoneOptions === undefined) {
    return { state: "missing" as const };
  }
  const data = contract.safeParse(fields).data;
  if (!data) return { state: "invalid" as const };
  const options = new Map(data.gemstoneOptions.map((stone) => [stone.id, stone]));
  const pairs = new Set<string>();
  const slotNumbers = new Map(slots.map((slot) => [slot.slotNumber, slot.id]));
  const variantIds = new Set(variants.map(({ id }) => id));
  if (options.size !== data.gemstoneOptions.length || slotNumbers.size !== slots.length) return { state: "invalid" as const };

  const stones: CompatibleGemstone[] = [];
  for (const { templateVariantId: variantId, slotId, slotNumber, gemstoneOptionIds } of data.variantSlotOptions) {
    const key = `${variantId}:${slotNumber}`;
    if (pairs.has(key) || !variantIds.has(variantId) || slotNumbers.get(slotNumber) !== slotId ||
        new Set(gemstoneOptionIds).size !== gemstoneOptionIds.length) return { state: "invalid" as const };
    pairs.add(key);
    for (const optionId of gemstoneOptionIds) {
      const stone = options.get(optionId);
      if (!stone) return { state: "invalid" as const };
      const { id, status, ...details } = stone;
      if (status !== "ACTIVE" || /\b(?:auto\s*test|test payment)\b/i.test(details.name)) continue;
      stones.push({ ...details, optionId: id, variantId, slotNumber });
    }
  }
  return { state: "complete" as const, stones };
}
