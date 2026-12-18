"use client";

import { useEffect, useState } from "react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { gemstoneChoices, sameGemstoneChoice, type GemstoneChoice } from "@/lib/catalog/gemstone-selection";
import type { PublicRingPackage } from "@/lib/catalog/public-catalog";
import { studioEstimateSchema } from "@/lib/catalog/studio-retail";
import { estimatePath } from "@/lib/catalog/quote-timing";

type PresetQuoteInput = {
  templateId: string; templateCode: string; variantId: string; targetSize: number;
  personalizationPackage: PublicRingPackage; gemstones?: GemstoneChoice[];
};
type Prefetch = { input: PresetQuoteInput; source: string };
type Fee = { amount: number; expires: number };
const quoteTTL = 30_000;
const currentTime = () => Date.now();

function verifyQuote(data: unknown, input?: PresetQuoteInput) {
  if (!input) return;
  const quote = studioEstimateSchema.safeParse(data).data;
  if (!quote || quote.carePlan || (input.personalizationPackage === "NONE" && quote.breakdown.personalizationFee !== 0)) return;
  const selections = input.gemstones ?? [];
  const priced = gemstoneChoices(quote);
  if (selections.length !== priced.length || !selections.every((stone) => priced.some((line) => sameGemstoneChoice(stone, line)))) return;
  const { baseBlankPrice, resizeFee, personalizationFee } = quote.breakdown;
  if (quote.estimatedTotal !== baseBlankPrice + resizeFee + personalizationFee + priced.reduce((sum, line) => sum + line.price, 0)) return;
  return { quote, priced };
}

function canonicalQuoteInput({ templateId, templateCode, variantId, targetSize, personalizationPackage, gemstones }: PresetQuoteInput): PresetQuoteInput {
  const stones = gemstones?.map(({ slotNumber, optionId, certifiedGemstoneId, priceVersionId }) =>
    ({ slotNumber, optionId, certifiedGemstoneId, priceVersionId })).sort((a, b) => a.slotNumber - b.slotNumber);
  return { templateId, templateCode, variantId, targetSize, personalizationPackage, ...(stones?.length && { gemstones: stones }) };
}

export function usePresetQuote(selection: PresetQuoteInput | undefined, packages: readonly PublicRingPackage[]) {
  const input = selection && canonicalQuoteInput(selection);
  const key = input && JSON.stringify(input);
  const basis = input && JSON.stringify([input.templateId, input.templateCode, input.variantId, input.targetSize, input.gemstones]);
  const request = useCatalogRequest(key ? estimatePath : undefined, key, 150, quoteTTL, undefined, true, true);
  const verified = verifyQuote(request.data, input);
  const [expiredAt, setExpiredAt] = useState<number>();
  const expiry = request.expiresAt;
  useEffect(() => {
    if (!expiry || expiry <= Date.now()) return;
    const timer = window.setTimeout(() => setExpiredAt(expiry), expiry - Date.now() + 1);
    return () => window.clearTimeout(timer);
  }, [expiry]);
  const [prefetch, setPrefetch] = useState<Prefetch>();
  const [prefetchDone, setPrefetchDone] = useState(false);
  const [feeHistory, setFeeHistory] = useState<{ basis: string; values: Partial<Record<PublicRingPackage, Fee>> }>();

  if (!prefetch && key && input && verified && !input.gemstones?.length) {
    const alternate = packages.find((pack) => pack !== input.personalizationPackage);
    if (alternate) setPrefetch({ input: { ...input, personalizationPackage: alternate }, source: key });
  }
  const warmKey = prefetch && JSON.stringify(prefetch.input);
  const canPrefetch = Boolean(key && prefetch && (key === prefetch.source || key === warmKey));
  // At most one quiet prefetch, while the originating or exact prefetched configuration is still selected.
  const warm = useCatalogRequest(!prefetchDone && canPrefetch ? estimatePath : undefined,
    warmKey, 750, quoteTTL, undefined, true);
  if (!prefetchDone && prefetch && (!canPrefetch || warm.data !== undefined || warm.error)) setPrefetchDone(true);
  const alternateQuote = verifyQuote(warm.data, prefetch?.input);
  const pickedPackage = input?.personalizationPackage;
  const alternatePackage = prefetch?.input.personalizationPackage;
  const currentFee = verified?.quote.breakdown.personalizationFee;
  const alternateFee = canPrefetch ? alternateQuote?.quote.breakdown.personalizationFee : undefined;
  const fees = feeHistory?.basis === basis ? feeHistory?.values ?? {} : {};
  const updatedFees = { ...fees };
  if (pickedPackage && currentFee !== undefined && request.expiresAt &&
      (fees[pickedPackage]?.expires ?? 0) < request.expiresAt) {
    updatedFees[pickedPackage] = { amount: currentFee, expires: request.expiresAt };
  }
  if (alternatePackage && alternateFee !== undefined && warm.expiresAt &&
      (updatedFees[alternatePackage]?.expires ?? 0) < warm.expiresAt) {
    updatedFees[alternatePackage] = { amount: alternateFee, expires: warm.expiresAt };
  }
  if (basis && (updatedFees.FINGERPRINT !== fees.FINGERPRINT || updatedFees.SOUNDWAVE !== fees.SOUNDWAVE || updatedFees.NONE !== fees.NONE)) {
    setFeeHistory({ basis, values: updatedFees });
  }

  const now = currentTime();
  const expired = Boolean(verified && expiry && (expiry === expiredAt || expiry <= now));
  function engravingFee(pack: PublicRingPackage) {
    if (pack === "NONE") return 0;
    const known = updatedFees[pack];
    return known && known.expires > now ? known.amount : undefined;
  }
  return {
    key, basis, expiry, trace: request.trace, requestAttempt: request.attempt,
    verified: expired ? undefined : verified, engravingFee,
    isFresh: (expires: number) => expires > now,
    loading: request.loading, refresh: request.refresh,
    error: request.error || (request.data !== undefined && !verified ? "The estimate could not be verified." : ""),
    expired,
    async revalidate(signal: AbortSignal) {
      const result = await request.revalidate(signal);
      const matched = verifyQuote(result.payload, input);
      if (!matched || result.expires <= Date.now()) throw new Error("The estimate could not be verified.");
      return { ...matched, expires: result.expires };
    },
  };
}
