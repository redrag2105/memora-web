"use client";

import { useEffect, useMemo, useState } from "react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { StudioProductStage } from "@/components/shop/designer/editorial/studio-product-stage";
import { Button } from "@/components/ui/button";
import { accountClient } from "@/lib/account-client";
import { fingerprintStudioRing } from "@/lib/account-fingerprint-ring";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import type { z } from "zod";
import type { StudioEngravingPreview } from "@/lib/catalog/studio-engraving";

type Ring = z.output<typeof fingerprintStudioRing>;

function useOrderRing(orderId: string, ringId: string, version: string, attempt: number) {
  const query = new URLSearchParams({ order: orderId, ring: ringId, version }).toString();
  const key = `${query}/${attempt}`;
  const [result, setResult] = useState<{ key: string; ring?: Ring; unavailable?: boolean }>();
  const current = result?.key === key ? result : undefined;
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(22_000)]);
    const read = () => fetch(`/api/account/orders/fingerprint-ring?${query}`, {
      credentials: "same-origin", cache: "no-store", redirect: "error", signal,
    });
    void (async () => {
      try {
        let response = await read();
        if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await read();
        if (!response.ok) {
          if (!controller.signal.aborted) setResult({ key, unavailable: response.status === 404 });
          return;
        }
        const ring = fingerprintStudioRing.parse(await response.json());
        if (version && ring.versionId !== version) throw new Error("Different ring version");
        if (!controller.signal.aborted) setResult({ key, ring });
      } catch { if (!controller.signal.aborted) setResult({ key }); }
    })();
    return () => controller.abort();
  }, [key, query, version]);
  return { ring: current?.ring, loading: !current, canRetry: Boolean(current && !current.ring && !current.unavailable) };
}

export function PersonalizationRingStage({ orderId, ringId, version, expectedVersion, revision, engraving, engravingLabel }: {
  orderId: string; ringId: string; version: string; expectedVersion?: string; revision: number;
  engraving?: StudioEngravingPreview; engravingLabel?: string;
}) {
  const [retryRing, setRetryRing] = useState(0);
  const orderRing = useOrderRing(orderId, ringId, version, revision + retryRing);
  const mismatch = orderRing.ring && expectedVersion && orderRing.ring.versionId !== expectedVersion;
  const selection = mismatch ? undefined : orderRing.ring;
  const catalog = useCatalogRequest(selection && `/api/catalog/studio?ring=${selection.templateId}`);
  const model = useMemo(() => {
    const ring = studioRingSchema.safeParse(catalog.data).data;
    return selection && ring?.templateId === selection.templateId && ring.templateCode === selection.templateCode ? ring : undefined;
  }, [catalog.data, selection]);
  const gemstones = useMemo(() => model && selection?.gemstones.map((stone) => {
    const options = stone.certified ? model.certifiedOptions : model.standardStones;
    const appearance = options?.find(({ variantId, optionId, slotNumber }) => variantId === selection.variantId &&
      optionId === stone.optionId && slotNumber === stone.slotNumber);
    const { shape, color, dimensionLengthMm, dimensionWidthMm } = appearance ?? {};
    return { name: stone.name, slotNumber: stone.slotNumber, shape, color, dimensionLengthMm, dimensionWidthMm };
  }), [model, selection]);
  const title = selection?.name ?? "Your ring";
  const loading = orderRing.loading || catalog.loading;
  return <div className="relative flex min-h-0 min-w-0 flex-col [&>figure]:flex-1">
    <StudioProductStage ringId={ringId} ring={model} name={title} material={selection?.material} saved={Boolean(selection)}
      gemstones={gemstones} engraving={engraving} engravingLabel={engravingLabel} loading={loading} clearMissingArtwork />
    {!loading && !model && (mismatch || orderRing.canRetry || catalog.error) && <div className="absolute inset-x-0 top-1/3 flex justify-center">
      <Button type="button" variant="customer-secondary" size="customer"
        onClick={() => mismatch || orderRing.canRetry ? setRetryRing((value) => value + 1) : catalog.refresh()}>Retry ring preview</Button>
    </div>}
  </div>;
}
