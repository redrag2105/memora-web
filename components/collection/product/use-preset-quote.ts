"use client";

import { useMemo, useState } from "react";
import { useCatalogEstimateFreshness, useCatalogRequest } from "@/components/collection/use-catalog-request";
import type { PublicRingPackage } from "@/lib/catalog/public-catalog";
import { canonicalCatalogEstimate, currentEstimateEvidence, verifyCatalogEstimate, type CatalogEstimateInput } from "@/lib/catalog/configuration-estimate";
import { estimatePath } from "@/lib/catalog/quote-timing";

type PresetQuoteInput = Omit<CatalogEstimateInput, "maintenancePlan">;
type Prefetch = { input: PresetQuoteInput; source: string };
type Fee = { amount: number; expires: number };
const quoteTTL = 30_000;
const currentTime = () => Date.now();

export function usePresetQuote(selection: PresetQuoteInput | undefined, packages: readonly PublicRingPackage[]) {
  const { input, key, basis } = useMemo(() => {
    const input = selection && canonicalCatalogEstimate(selection);
    return { input, key: input && JSON.stringify(input),
      basis: input && JSON.stringify([input.templateId, input.templateCode, input.variantId, input.targetSize, input.gemstones]) };
  }, [selection]);
  const request = useCatalogRequest(key ? estimatePath : undefined, key, 150, quoteTTL, undefined, true, true);
  const verified = useMemo(() => verifyCatalogEstimate(request.data, input), [request.data, input]);
  const expiry = request.expiresAt;
  const fresh = useCatalogEstimateFreshness(expiry);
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
  const alternateInput = prefetch?.input;
  const alternateQuote = useMemo(() => verifyCatalogEstimate(warm.data, alternateInput), [warm.data, alternateInput]);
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
  function engravingFee(pack: PublicRingPackage) {
    if (pack === "NONE") return 0;
    const known = updatedFees[pack];
    return known && known.expires > now ? known.amount : undefined;
  }
  return {
    key, basis, expiry, trace: request.trace, requestAttempt: request.attempt,
    // Keep the matched estimate readable. The purchase handler checks cache freshness before using it.
    verified, fresh, engravingFee,
    isFresh: (expires: number) => expires > now,
    loading: request.loading, refresh: request.refresh,
    error: request.error || (request.data !== undefined && !verified ? "The estimate could not be verified." : ""),
    async revalidate(signal: AbortSignal) {
      const result = await request.revalidate(signal);
      const matched = verifyCatalogEstimate(result.payload, input);
      if (!matched || !key || !currentEstimateEvidence(key, { key, expires: result.expires })) throw new Error("The estimate could not be verified.");
      return { ...matched, expires: result.expires };
    },
  };
}
