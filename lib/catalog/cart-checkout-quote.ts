import { z } from "zod";
import { orderSelectionLimit } from "./order-selection.ts";

const amount = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const ringComponent = z.enum(["RING_BLANK", "GEMSTONE", "RESIZE", "PERSONALIZATION", "MAINTENANCE_PLAN"]);
const upstreamLine = z.object({
  draftId: z.union([z.uuid(), z.literal("")]).optional(),
  componentType: z.enum([...ringComponent.options, "DELIVERY_FEE"]),
  quantity: z.literal(1),
  unitAmount: amount.default(0),
  lineAmount: amount.default(0),
});
const upstreamPrice = z.object({ data: z.object({
  priceLines: z.array(upstreamLine).min(2),
  deliveryAmount: z.literal(0).default(0),
  finalTotal: amount.positive(),
  autoFinalQuoteEligible: z.boolean().default(false),
}) });

const priceLine = z.object({ componentType: ringComponent, amount });
export const cartCheckoutQuote = z.object({
  rings: z.array(z.object({ draftId: z.uuid(), lines: z.array(priceLine).min(1) })).min(1).max(orderSelectionLimit)
    .refine((rings) => new Set(rings.map(({ draftId }) => draftId.toLowerCase())).size === rings.length),
  deliveryAmount: z.literal(0),
  finalTotal: amount.positive(),
  autoFinalQuoteEligible: z.boolean(),
});
export type CartCheckoutQuote = z.infer<typeof cartCheckoutQuote>;

export function checkoutRingAmount(ring: CartCheckoutQuote["rings"][number]) {
  return ring.lines.reduce((total, { amount }) => total + amount, 0);
}

// Current Ordering P1 uses the merchandise portion of the issued quote.
export function estimateFirstDeposit({ finalTotal, deliveryAmount = 0 }: Pick<CartCheckoutQuote, "finalTotal"> & { deliveryAmount?: number }) {
  return Math.round((finalTotal - deliveryAmount) * 0.3);
}

export function checkoutDepositEstimate(quote: CartCheckoutQuote | undefined) {
  if (!quote?.autoFinalQuoteEligible) return;
  const amount = estimateFirstDeposit(quote);
  return { amount, remaining: quote.finalTotal - amount };
}

type Selection = { draftId: string; estimatedPrice: number; maintenancePlan?: string };

export function readCartCheckoutQuote(input: unknown, selected: Selection[], allNone: boolean,
  changedDrafts: ReadonlySet<string> = new Set()): CartCheckoutQuote | undefined {
  const price = upstreamPrice.safeParse(input).data?.data;
  if (!price || price.autoFinalQuoteEligible !== (allNone && !changedDrafts.size)) return;

  const byDraft = new Map<string, z.infer<typeof priceLine>[]>(selected.map(({ draftId }) => [draftId, []]));
  if (byDraft.size !== selected.length) return;
  let deliveryLines = 0;
  for (const { componentType, draftId, unitAmount, lineAmount } of price.priceLines) {
    if (unitAmount !== lineAmount) return;
    if (componentType === "DELIVERY_FEE") {
      if (draftId || lineAmount !== price.deliveryAmount) return;
      deliveryLines++;
    } else {
      const lines = draftId && byDraft.get(draftId);
      if (!lines) return;
      lines.push({ componentType, amount: lineAmount });
    }
  }

  const rings = selected.map(({ draftId }) => ({ draftId, lines: byDraft.get(draftId) ?? [] }));
  const pricesMatch = rings.every(({ draftId, lines }, index) => {
    const { estimatedPrice, maintenancePlan } = selected[index];
    const hasPlan = Boolean(maintenancePlan && maintenancePlan !== "NONE");
    const careLines = lines.filter(({ componentType }) => componentType === "MAINTENANCE_PLAN");
    return careLines.length === Number(hasPlan) && careLines.every(({ amount }) => amount > 0) &&
      lines.filter(({ componentType }) => componentType === "RING_BLANK").length === 1 &&
      (lines.reduce((sum, line) => sum + line.amount, 0) !== estimatedPrice) === changedDrafts.has(draftId);
  });
  const expectedTotal = rings.reduce<number>((sum, ring) => sum + ring.lines.reduce((subtotal, line) => subtotal + line.amount, 0), price.deliveryAmount);
  if (deliveryLines !== 1 || !pricesMatch || price.finalTotal !== expectedTotal) return;

  return { rings, deliveryAmount: price.deliveryAmount, finalTotal: price.finalTotal, autoFinalQuoteEligible: price.autoFinalQuoteEligible };
}
