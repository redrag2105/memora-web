import { distinctGemstoneChoices, gemstoneChoiceSchema, gemstoneChoices, sameGemstoneChoice, type GemstoneChoice } from "./gemstone-selection.ts";
import type { PublicRingPackage } from "./public-catalog.ts";
import { studioEstimateSchema } from "./studio-retail.ts";
import type { retailCarePlanCode } from "./retail-care-plan.ts";

export type CatalogEstimateInput = {
  templateId: string; templateCode: string; variantId: string; targetSize: number;
  personalizationPackage: PublicRingPackage; gemstones?: GemstoneChoice[]; maintenancePlan?: typeof retailCarePlanCode;
};

export function canonicalCatalogEstimate({ templateId, templateCode, variantId, targetSize, personalizationPackage,
  gemstones, maintenancePlan }: CatalogEstimateInput): CatalogEstimateInput {
  const stones = gemstones?.map(({ slotNumber, optionId, certifiedGemstoneId, priceVersionId }) =>
    ({ slotNumber, optionId, certifiedGemstoneId, priceVersionId })).sort((a, b) => a.slotNumber - b.slotNumber);
  return { templateId, templateCode, variantId, targetSize, personalizationPackage,
    ...(stones?.length && { gemstones: stones }), ...(maintenancePlan && { maintenancePlan }) };
}

export function currentEstimateEvidence(key: string | undefined, evidence?: { key: string; expires: number }, now = Date.now()) {
  return key !== undefined && evidence?.key === key && evidence.expires > now;
}

export function verifyCatalogEstimate(data: unknown, input?: Pick<CatalogEstimateInput, "personalizationPackage" | "gemstones" | "maintenancePlan">) {
  if (!input) return;
  const quote = studioEstimateSchema.safeParse(data).data;
  if (!quote || quote.carePlan?.code !== input.maintenancePlan ||
      (input.personalizationPackage === "NONE" && quote.breakdown.personalizationFee !== 0)) return;
  const selections = input.gemstones ?? [];
  const priced = gemstoneChoices(quote);
  if (!distinctGemstoneChoices(selections) || !distinctGemstoneChoices(priced) || priced.length !== selections.length ||
      !selections.every((stone) => gemstoneChoiceSchema.safeParse(stone).success &&
        priced.some((line) => sameGemstoneChoice(stone, line)))) return;
  const { baseBlankPrice, resizeFee, personalizationFee } = quote.breakdown;
  const total = baseBlankPrice + resizeFee + personalizationFee + (quote.carePlan?.fee ?? 0) +
    priced.reduce((sum, line) => sum + line.price, 0);
  if (!Number.isSafeInteger(total) || total !== quote.estimatedTotal) return;
  return { quote, priced };
}

export function catalogEstimateMoney({ quote, priced }: NonNullable<ReturnType<typeof verifyCatalogEstimate>>) {
  return JSON.stringify([quote.estimatedTotal, quote.breakdown.baseBlankPrice, quote.breakdown.resizeFee,
    quote.breakdown.personalizationFee, quote.carePlan?.fee,
    [...priced].sort((a, b) => a.slotNumber - b.slotNumber).map(({ slotNumber, price }) => [slotNumber, price])]);
}
