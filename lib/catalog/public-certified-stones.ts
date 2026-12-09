import { z } from "zod";
import { readPublicRingCatalogDetails } from "./public-catalog.ts";

const maxPageSize = 20;
const id = z.uuid();
const slot = z.int().min(0).max(2147483647);
const offset = z.int().min(0).max(2147483647);
const label = z.string().trim().min(1).max(150);
export const certifiedStoneSelection = z.strictObject({
  id, optionId: id, slotNumber: slot, priceVersionId: id,
});
export const certifiedStoneView = certifiedStoneSelection.extend({
  certificate: label, provider: label.optional(), price: z.int().positive(),
});
const inventoryIdentity = z.object({ id, gemstoneOptionId: id, status: z.string() });
const inventoryStone = inventoryIdentity.extend({
  status: z.literal("AVAILABLE"), certificateProvider: z.string().optional(), certificateNumber: label,
  saleAmount: z.int().positive(), currency: z.literal("VND"), priceVersionId: id,
});
const availability = z.object({ statusCode: z.literal(200), data: z.object({
  items: z.array(z.unknown()).max(maxPageSize),
  total: z.int().nonnegative(),
}) });
export const certifiedStonePage = z.object({
  items: z.array(certifiedStoneView).max(maxPageSize), nextOffset: offset.nullable(),
  total: offset, unpriced: offset, withheld: offset,
});
const queryInteger = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(offset);
export const certifiedStoneQuery = z.strictObject({
  templateId: id, variantId: id, offset: queryInteger, slotNumber: queryInteger,
});
export type CertifiedStoneView = z.infer<typeof certifiedStoneView>;

export function optionalCertifiedSlots(slots: { slotNumber: number; isRequired: boolean; gemstoneGroupId?: string }[],
  options?: { includeRequired?: boolean }) {
  if ((!options?.includeRequired && slots.some(({ isRequired }) => isRequired)) ||
      new Set(slots.map(({ slotNumber }) => slotNumber)).size !== slots.length) return [];
  return slots.filter(({ slotNumber, gemstoneGroupId }) => id.safeParse(gemstoneGroupId).success && slot.safeParse(slotNumber).success)
    .map(({ slotNumber }) => slotNumber);
}

export async function readPublicCertifiedStones(input: z.infer<typeof certifiedStoneQuery>, read: (path: string) => Promise<unknown>) {
  const { templateId, variantId, slotNumber, offset: start } = input;
  const { slots, estimateConfigurations, gemstoneCompatibility } = await readPublicRingCatalogDetails(
    templateId, read, undefined, { includeRequiredGemstones: true },
  );
  if (!optionalCertifiedSlots(slots, { includeRequired: true }).includes(slotNumber) ||
      !estimateConfigurations.some(({ id }) => id === variantId)) return;
  if (gemstoneCompatibility.state !== "complete") throw new Error("Gemstone compatibility is incomplete");
  const options = new Set(gemstoneCompatibility.stones.filter((stone) =>
    stone.variantId === variantId && stone.slotNumber === slotNumber && stone.isCertified && stone.inStock !== false)
    .map(({ optionId }) => optionId));
  if (!options.size) return { items: [], nextOffset: null, total: 0, unpriced: 0, withheld: 0 };

  const params = new URLSearchParams({ templateVariantId: variantId, slotNumber: String(slotNumber),
    limit: String(maxPageSize), offset: String(start) });
  const { data } = availability.parse(await read(`/inventory/certified-gemstones/availability?${params}`));
  if ((data.items.length && data.total < start + data.items.length) || (!data.items.length && start < data.total)) {
    throw new Error("Inconsistent certified gemstone availability");
  }
  const ids = new Set<string>();
  let unpriced = 0;
  let withheld = 0;
  const items = data.items.flatMap((raw) => {
    const identity = inventoryIdentity.safeParse(raw).data;
    if (identity && ids.has(identity.id)) throw new Error("Inconsistent certified gemstone availability");
    if (identity) ids.add(identity.id);
    if (!identity || !options.has(identity.gemstoneOptionId)) { withheld++; return []; }
    if (identity.status !== "AVAILABLE") return [];
    const stone = inventoryStone.safeParse(raw);
    if (!stone.success) {
      if (stone.error.issues.every(({ path }) => ["saleAmount", "priceVersionId", "currency"].includes(String(path[0]))) &&
          z.object({ currency: z.literal("VND").optional() }).safeParse(raw).success) unpriced++;
      else withheld++;
      return [];
    }
    return [{ id: stone.data.id, optionId: stone.data.gemstoneOptionId, slotNumber, priceVersionId: stone.data.priceVersionId,
      certificate: stone.data.certificateNumber, provider: label.safeParse(stone.data.certificateProvider).data, price: stone.data.saleAmount }];
  });
  const nextOffset = start + data.items.length;
  return { items, nextOffset: nextOffset < data.total ? nextOffset : null, total: data.total, unpriced, withheld };
}
