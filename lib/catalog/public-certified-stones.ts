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
const availability = z.object({ statusCode: z.literal(200), data: z.object({
  items: z.array(z.object({
    id, gemstoneOptionId: id, status: z.literal("AVAILABLE"),
    certificateProvider: z.string().optional(), certificateNumber: z.string().optional(),
    saleAmount: z.number().optional(), currency: z.string().optional(), priceVersionId: z.string().optional(),
  })).max(maxPageSize),
  total: z.int().nonnegative(),
}) });
export const certifiedStonePage = z.object({ items: z.array(certifiedStoneView).max(maxPageSize), nextOffset: offset.nullable() });
const queryInteger = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(offset);
export const certifiedStoneQuery = z.strictObject({
  templateId: id, variantId: id, offset: queryInteger, slotNumber: queryInteger,
});
export type CertifiedStoneView = z.infer<typeof certifiedStoneView>;

export function optionalCertifiedSlots(slots: { slotNumber: number; isRequired: boolean; gemstoneGroupId?: string }[]) {
  if (slots.some(({ isRequired }) => isRequired) || new Set(slots.map(({ slotNumber }) => slotNumber)).size !== slots.length) return [];
  return slots.filter(({ slotNumber, gemstoneGroupId }) => id.safeParse(gemstoneGroupId).success && slot.safeParse(slotNumber).success)
    .map(({ slotNumber }) => slotNumber);
}

export async function readPublicCertifiedStones(input: z.infer<typeof certifiedStoneQuery>, read: (path: string) => Promise<unknown>) {
  const { templateId, variantId, slotNumber, offset: start } = input;
  const { slots, estimateConfigurations } = await readPublicRingCatalogDetails(templateId, read);
  if (!optionalCertifiedSlots(slots).includes(slotNumber) || !estimateConfigurations.some(({ id }) => id === variantId)) return;

  const params = new URLSearchParams({ templateVariantId: variantId, slotNumber: String(slotNumber),
    limit: String(maxPageSize), offset: String(start) });
  const { data } = availability.parse(await read(`/inventory/certified-gemstones/availability?${params}`));
  const ids = new Set(data.items.map(({ id }) => id));
  if (ids.size !== data.items.length || (data.items.length && data.total < start + data.items.length)) {
    throw new Error("Inconsistent certified gemstone availability");
  }
  const items = data.items.flatMap((stone) => {
    if (stone.currency !== "VND") return [];
    const result = certifiedStoneView.safeParse({
      id: stone.id, optionId: stone.gemstoneOptionId, slotNumber, priceVersionId: stone.priceVersionId,
      certificate: stone.certificateNumber, provider: stone.certificateProvider || undefined, price: stone.saleAmount,
    });
    return result.success ? [result.data] : [];
  });
  const nextOffset = start + data.items.length;
  return { items, nextOffset: data.items.length && nextOffset < data.total ? nextOffset : null };
}
