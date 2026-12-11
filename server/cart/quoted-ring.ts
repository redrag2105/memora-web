import type { AccountCartAddSelection } from "../../lib/catalog/account-cart.ts";
import { estimatePublicRing, PublicRingEstimateError } from "../../lib/catalog/public-ring-estimate.ts";
import { gemstoneChoices, sameGemstoneChoice } from "../../lib/catalog/gemstone-selection.ts";

export class CartPriceChanged extends Error {}

export async function quotedRingCartBody(
  input: AccountCartAddSelection,
  read: Parameters<typeof estimatePublicRing>[1],
  calculate: Parameters<typeof estimatePublicRing>[2],
) {
  const { estimatedPrice, memoryEnabled, gemstone, gemstones, carePlan, ...selection } = input;
  const stones = gemstoneChoices({ gemstone, gemstones });
  const estimate = await estimatePublicRing({
    ...selection,
    ...(stones.length && { gemstones: stones.map(({ price, ...stone }) => { void price; return stone; }) }),
    ...(carePlan && { maintenancePlan: carePlan.code }),
  }, read, calculate);
  const quotedStones = gemstoneChoices(estimate);
  const matches = stones.map((stone) => quotedStones.find((quoted) => sameGemstoneChoice(stone, quoted)));
  if ((selection.personalizationPackage === "NONE" && estimate.breakdown.personalizationFee !== 0) ||
      quotedStones.length !== stones.length || matches.some((stone) => !stone)) {
    throw new PublicRingEstimateError(422, "This configuration is no longer available.");
  }
  if (estimate.estimatedTotal !== estimatedPrice || matches.some((stone, index) => stone?.price !== stones[index].price) ||
      estimate.carePlan?.fee !== carePlan?.fee) {
    throw new CartPriceChanged("The estimate changed. Check the latest estimate before adding the ring.");
  }
  return {
    templateVariantId: selection.variantId, targetSize: selection.targetSize,
    personalizationPackage: selection.personalizationPackage, memoryEnabled, maintenancePlan: carePlan?.code ?? "NONE",
    gemstoneSelections: quotedStones.map(({ slotNumber, optionId, certifiedGemstoneId }) => ({
      slotNumber, gemstoneOptionId: optionId, ...(certifiedGemstoneId && { certifiedGemstoneId }),
    })),
  };
}
