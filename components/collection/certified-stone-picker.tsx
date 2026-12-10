"use client";

import { useState } from "react";
import { StudioOption } from "@/components/shop/designer/editorial/studio-controls";
import { buttonVariants } from "@/components/ui/button";
import { certifiedStonePage, type CertifiedStoneView } from "@/lib/catalog/public-certified-stones";
import type { StudioGemstonePosition } from "@/lib/catalog/studio-gemstones";
import { formatVND } from "@/lib/formatters";
import { useCatalogRequest } from "./use-catalog-request";

const action = buttonVariants({ variant: "customer-secondary", size: "customer" });

export function CertifiedStonePicker({ templateId, variantId, slotNumber, options, selected, usedCertificates, onSelect }: {
  templateId: string;
  variantId: string;
  slotNumber: number;
  options: StudioGemstonePosition["certified"];
  selected: Pick<CertifiedStoneView, "id" | "slotNumber" | "priceVersionId"> | undefined;
  usedCertificates: readonly string[];
  onSelect: (stone: CertifiedStoneView) => void;
}) {
  const [offset, setOffset] = useState(0);
  const params = new URLSearchParams({ templateId, variantId, slotNumber: String(slotNumber), offset: String(offset) });
  const { data, loading: pending, error, refresh } = useCatalogRequest(`/api/catalog/certified-stones?${params}`, undefined, 0, 15_000);
  const page = certifiedStonePage.safeParse(data).data;
  const result = page && page.items.every((stone) => stone.slotNumber === slotNumber) &&
    (page.nextOffset === null || page.nextOffset > offset) ? page : undefined;
  const failure = error || (data !== undefined && !result);

  if (pending) return <div role="status" className="space-y-2 py-2">
    <span className="sr-only">Loading certified stones…</span>
    <div aria-hidden className="h-13 bg-ring-primary/8 motion-safe:animate-pulse" />
    <div aria-hidden className="h-13 bg-ring-primary/8 motion-safe:animate-pulse" />
  </div>;
  if (failure) return <div className="space-y-2 py-2">
    <p role="alert" className="text-sm text-red-800">Certified gemstones are temporarily unavailable.</p>
    <button type="button" className={action} onClick={refresh}>Try again</button>
  </div>;
  if (!result) return null;

  return <div className="min-w-0 space-y-3">
    {result.items.length ? <ul>
      {result.items.map((stone) => {
        const option = options.find(({ optionId }) => optionId === stone.optionId);
        const active = selected?.id === stone.id && selected.slotNumber === stone.slotNumber &&
          selected.priceVersionId === stone.priceVersionId;
        const alreadyUsed = usedCertificates.includes(stone.id);
        return <li key={stone.id}>
          <StudioOption selected={active} disabled={alreadyUsed} onSelect={() => onSelect(stone)}>
            <span className="min-w-0 flex-1 wrap-anywhere font-medium">
              {option?.name ?? "Certified gemstone"}
              <span className="mt-1 block text-xs font-normal text-shop-muted">
                {[stone.provider, stone.certificate].filter(Boolean).join(" ")}
              </span>
              {option?.shape && <span className="mt-0.5 block text-xs font-normal text-shop-muted capitalize">
                {option.shape.replaceAll("_", " ").toLowerCase()}
              </span>}
            </span>
            <span className="shrink-0 text-right text-xs tabular-nums text-ring-primary">
              <span className="block font-semibold">{formatVND(stone.price)}</span>
              <span className="text-shop-muted">{alreadyUsed ? "Used in another position" : "Available"}</span>
            </span>
          </StudioOption>
        </li>;
      })}
    </ul> : <p role="status" className="py-3 text-sm text-shop-muted">{result.withheld
      ? "Some certificates could not be verified." : result.unpriced ? "These certificates do not have a verified price yet."
        : result.total ? "No selectable certificates on this page." : "No certified gemstones available at this position."}</p>}
    {result.nextOffset !== null && <button type="button" className={action}
      onClick={() => setOffset(result.nextOffset ?? 0)}>Next stones</button>}
  </div>;
}
