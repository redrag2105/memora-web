import type { AccountCartAddSelection } from "../../lib/catalog/account-cart.ts";
import { estimatePublicRing, PublicRingEstimateError } from "../../lib/catalog/public-ring-estimate.ts";

export class CartPriceChanged extends Error {}

export async function quotedRingCartBody(
  input: AccountCartAddSelection,
  read: Parameters<typeof estimatePublicRing>[1],
  calculate: Parameters<typeof estimatePublicRing>[2],
  standardStoneEnabled: boolean,
) {
  const { estimatedPrice, memoryEnabled, gemstone, carePlan, ...selection } = input;
  const estimate = await estimatePublicRing({
    ...selection,
    ...(gemstone?.certifiedGemstoneId
      ? { certifiedStone: { id: gemstone.certifiedGemstoneId, optionId: gemstone.optionId,
          slotNumber: gemstone.slotNumber, priceVersionId: gemstone.priceVersionId } }
      : gemstone && { gemstoneOptionId: gemstone.optionId }),
    ...(carePlan && { maintenancePlan: carePlan.code }),
  }, read, calculate, standardStoneEnabled);
  const quotedStone = estimate.gemstone;
  if ((selection.personalizationPackage === "NONE" && estimate.breakdown.personalizationFee !== 0) ||
      quotedStone?.optionId !== gemstone?.optionId || quotedStone?.slotNumber !== gemstone?.slotNumber ||
      quotedStone?.certifiedGemstoneId !== gemstone?.certifiedGemstoneId || quotedStone?.priceVersionId !== gemstone?.priceVersionId) {
    throw new PublicRingEstimateError(422, "This configuration is no longer available.");
  }
  if (estimate.estimatedTotal !== estimatedPrice || quotedStone?.price !== gemstone?.price || estimate.carePlan?.fee !== carePlan?.fee) {
    throw new CartPriceChanged("The estimate changed. Check the latest estimate before adding the ring.");
  }
  return {
    templateVariantId: selection.variantId, targetSize: selection.targetSize,
    personalizationPackage: selection.personalizationPackage, memoryEnabled, maintenancePlan: carePlan?.code ?? "NONE",
    gemstoneSelections: quotedStone ? [{
      slotNumber: quotedStone.slotNumber, gemstoneOptionId: quotedStone.optionId,
      ...(quotedStone.certifiedGemstoneId && { certifiedGemstoneId: quotedStone.certifiedGemstoneId }),
    }] : [],
  };
}
