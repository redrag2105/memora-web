"use client";

import { useEffect, useRef, useState } from "react";
import { certifiedStonePage, type CertifiedStoneView } from "@/lib/catalog/public-certified-stones";
import { formatVND } from "@/lib/formatters";

const actionClass = "rounded-full border border-ring-primary/25 bg-white px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring-primary disabled:opacity-60";

export function CertifiedStonePicker({ templateId, variantId, slotNumber, selected, onSelect }: {
  templateId: string;
  variantId: string;
  slotNumber: number;
  selected: CertifiedStoneView | undefined;
  onSelect: (stone?: CertifiedStoneView) => void;
}) {
  const request = useRef<AbortController | null>(null);
  const [result, setResult] = useState<{ items: CertifiedStoneView[]; nextOffset: number | null }>();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState(false);
  const [offset, setOffset] = useState(0);
  useEffect(() => () => request.current?.abort(), []);

  async function load(next: number) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setFailure(false);
    try {
      const params = new URLSearchParams({ templateId, variantId, slotNumber: String(slotNumber), offset: String(next) });
      const response = await fetch(`/api/catalog/certified-stones?${params}`, {
        cache: "no-store", credentials: "omit", signal: controller.signal,
      });
      if (!response.ok) throw new Error("Availability request failed");
      const page = certifiedStonePage.parse(await response.json());
      if (page.items.some((stone) => stone.slotNumber !== slotNumber) || (page.nextOffset !== null && page.nextOffset <= next)) {
        throw new Error("Availability does not match the selected ring");
      }
      if (controller.signal.aborted) return;
      setResult(page);
      setOffset(next);
    } catch {
      if (!controller.signal.aborted) setFailure(true);
    } finally {
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <div className="mt-4 min-w-0 space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={actionClass} disabled={pending} onClick={() => void load(0)}>
          {pending ? "Checking availability…" : result ? "Refresh certified stones" : "Check available certified stones"}
        </button>
        {selected && <button type="button" className={actionClass} onClick={() => onSelect()}>Remove certified stone</button>}
      </div>
      {selected && <p role="status" className="wrap-anywhere text-sm font-semibold">
        Selected certificate {selected.provider} {selected.certificate} · {formatVND(selected.price)}
      </p>}
      {failure && <p role="alert" className="text-sm text-red-800">Certified stone availability could not be checked. Try again.</p>}
      {result && (
        <div aria-busy={pending} className="grid min-w-0 gap-2">
          {result.items.length ? <ul className="grid max-h-72 gap-2 overflow-y-auto p-1 sm:grid-cols-2">
            {result.items.map((stone) => <li key={stone.id} className="min-w-0">
              <button type="button" aria-pressed={selected?.id === stone.id && selected.priceVersionId === stone.priceVersionId}
                disabled={pending} className={`w-full min-w-0 wrap-anywhere text-left aria-pressed:border-ring-primary ${actionClass}`}
                onClick={() => onSelect(stone)}>
                {stone.provider} {stone.certificate} · {formatVND(stone.price)}
              </button>
            </li>)}
          </ul> : <p role="status" className="text-sm">{offset || result.nextOffset
            ? "No priced certificates on this page." : "No priced certified stones are available for this ring."}</p>}
          {result.nextOffset !== null && <button type="button" className={`w-fit ${actionClass}`} disabled={pending}
            onClick={() => void load(result.nextOffset ?? 0)}>Next stones</button>}
        </div>
      )}
    </div>
  );
}
