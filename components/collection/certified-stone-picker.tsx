"use client";

import { useState } from "react";
import { certifiedStonePage, type CertifiedStoneView } from "@/lib/catalog/public-certified-stones";
import { formatVND } from "@/lib/formatters";
import { useCatalogRequest } from "./use-catalog-request";

const actionClass = "rounded-full border border-ring-primary/25 bg-white px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring-primary disabled:opacity-60";

export function CertifiedStonePicker({ templateId, variantId, slotNumber, selected, onSelect, inline }: {
  templateId: string;
  variantId: string;
  slotNumber: number;
  selected: CertifiedStoneView | undefined;
  onSelect: (stone?: CertifiedStoneView) => void;
  inline?: boolean;
}) {
  const [offset, setOffset] = useState(0);
  const params = new URLSearchParams({ templateId, variantId, slotNumber: String(slotNumber), offset: String(offset) });
  const { data, loading: pending, error, refresh } = useCatalogRequest(`/api/catalog/certified-stones?${params}`, undefined, 0, 15_000);
  const page = certifiedStonePage.safeParse(data).data;
  const result = page && page.items.every((stone) => stone.slotNumber === slotNumber) &&
    (page.nextOffset === null || page.nextOffset > offset) ? page : undefined;
  const failure = error || (data !== undefined && !result);

  return (
    <div className="mt-4 min-w-0 space-y-3">
      <div className="flex flex-wrap gap-2">
        {failure && <button type="button" className={actionClass} onClick={refresh}>Try again</button>}
        {selected && <button type="button" className={actionClass} onClick={() => onSelect()}>Remove certified stone</button>}
      </div>
      {selected && <p role="status" className="wrap-anywhere text-sm font-semibold">
        Selected certificate {selected.provider} {selected.certificate} · {formatVND(selected.price)}
      </p>}
      {pending && <div role="status" className="grid gap-2 sm:grid-cols-2">
        <span className="sr-only">Loading certified stones…</span>
        <span aria-hidden className="h-11 rounded-lg bg-customer-disabled motion-safe:animate-pulse" />
        <span aria-hidden className="h-11 rounded-lg bg-customer-disabled motion-safe:animate-pulse" />
      </div>}
      {failure && <p role="alert" className="text-sm text-red-800">Gemstone options are temporarily unavailable.</p>}
      {result && (
        <div aria-busy={pending} className="grid min-w-0 gap-2">
          {result.items.length ? <ul className={inline ? "grid gap-2 p-1" : "grid max-h-72 gap-2 overflow-y-auto p-1 sm:grid-cols-2"}>
            {result.items.map((stone) => <li key={stone.id} className="min-w-0">
              <button type="button" aria-pressed={selected?.id === stone.id && selected.priceVersionId === stone.priceVersionId}
                disabled={pending} className={`w-full min-w-0 wrap-anywhere text-left aria-pressed:border-ring-primary ${actionClass}`}
                onClick={() => onSelect(stone)}>
                {stone.provider} {stone.certificate} · {formatVND(stone.price)}
              </button>
            </li>)}
          </ul> : <p role="status" className="text-sm">{result.withheld
            ? "Some certificates could not be verified." : result.unpriced ? "These certificates do not have a verified price yet."
              : result.total ? "No selectable certificates on this page." : "No certified gemstones available for this selection."}</p>}
          {result.nextOffset !== null && <button type="button" className={`w-fit ${actionClass}`} disabled={pending}
            onClick={() => setOffset(result.nextOffset ?? 0)}>Next stones</button>}
        </div>
      )}
    </div>
  );
}
