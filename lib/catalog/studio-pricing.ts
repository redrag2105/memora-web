import type { z } from "zod";
import { gemstoneChoices } from "./gemstone-selection.ts";
import type { studioEstimateSchema } from "./studio-retail.ts";

export type StudioQuote = z.infer<typeof studioEstimateSchema>;
export type PriceLine = { label: string; amount?: number; detail?: string; additional?: boolean };

export function studioPriceBreakdown(quote: StudioQuote, packageLabel: string, memory?: string): PriceLine[] {
  return [
    { label: "Base ring", amount: quote.breakdown.baseBlankPrice },
    { label: "Size adjustment", amount: quote.breakdown.resizeFee, additional: true },
    ...gemstoneChoices(quote).map(({ slotNumber, price, name }) => ({ label: `Gemstone · Position ${slotNumber}`, amount: price, detail: name })),
    { label: packageLabel, amount: quote.breakdown.personalizationFee, additional: true },
    ...(memory ? [{ label: "Digital Memory", detail: memory }] : []),
    ...(quote.carePlan ? [{ label: "Polishing plan", amount: quote.carePlan.fee, additional: true }] : []),
  ];
}
