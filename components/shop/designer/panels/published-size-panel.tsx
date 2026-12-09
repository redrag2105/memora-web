import { useEffect, useId, useRef } from "react";
import Link from "next/link";
import { ChevronRight, Minus, Plus, Ruler } from "lucide-react";
import { isStudioSize, studioSizeShortcuts } from "@/lib/catalog/studio-size";
import { formatVND } from "@/lib/formatters";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";

const control = "grid size-11 place-items-center border border-ring-primary/25 enabled:hover:bg-ring-primary/5 disabled:opacity-35";

export function PublishedSizePanel({ value, onChange, variant, resizeFee, updating, note }: {
  value: string;
  onChange: (value: string) => void;
  variant?: { minSize: number; maxSize: number; standardSize: number };
  resizeFee?: number;
  updating: boolean;
  note?: string;
}) {
  const id = useId();
  const rail = useRef<HTMLDivElement>(null);
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const row = rail.current;
    const chip = selected.current;
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return;
    if (chip.offsetLeft >= row.scrollLeft && chip.offsetLeft + chip.offsetWidth <= row.scrollLeft + row.clientWidth) return;
    row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2,
      behavior: prefersReducedMotion() ? "instant" : "smooth" });
  }, [value, variant]);

  if (!variant) return <p className="text-sm text-shop-muted">Choose a material to see its available sizes.</p>;
  const { minSize, maxSize, standardSize } = variant;
  const size = Number(value);
  const valid = isStudioSize(value, variant);
  const fixed = minSize === maxSize;
  const sizes = studioSizeShortcuts(variant);
  const smaller = valid ? sizes.findLast((candidate) => candidate < size) : undefined;
  const larger = valid ? sizes.find((candidate) => candidate > size) : undefined;

  return <div className="min-w-0">
    <div className="mx-auto grid w-fit grid-cols-[auto_minmax(0,7.5rem)_auto] items-center gap-3 pt-1">
      <button type="button" aria-label="Previous suggested size" title="Previous suggested size" className={control}
        disabled={smaller === undefined} onClick={() => onChange(String(smaller))}><Minus size={18} aria-hidden /></button>
      <div className="min-w-0 text-center">
        <label htmlFor={id} className="sr-only">Memora size</label>
        <input id={id} type="number" inputMode="decimal" step="any" min={minSize} max={maxSize}
          value={value} onChange={(event) => onChange(event.currentTarget.value)} readOnly={fixed && valid}
          aria-invalid={!valid} aria-describedby={`${id}-range`}
          className="w-full appearance-none border-b border-ring-primary/25 bg-transparent px-1 py-1 text-center font-serif text-4xl tabular-nums invalid:border-red-700 focus-visible:outline-2 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
        <span aria-hidden className="mt-1 block text-xs text-shop-muted">Memora size</span>
      </div>
      <button type="button" aria-label="Next suggested size" title="Next suggested size" className={control}
        disabled={larger === undefined} onClick={() => onChange(String(larger))}><Plus size={18} aria-hidden /></button>
    </div>
    {(!fixed || !valid) && <div ref={rail} role="group" aria-label="Suggested sizes" className="relative mt-5 flex gap-2 overflow-x-auto px-1 py-1">
      {sizes.map((candidate) => <button key={candidate} type="button" ref={valid && size === candidate ? selected : undefined}
        aria-pressed={valid && size === candidate} onClick={() => onChange(String(candidate))}
        className="h-11 min-w-11 shrink-0 border border-ring-primary/20 px-2 text-sm tabular-nums hover:border-ring-primary aria-pressed:border-ring-primary aria-pressed:bg-ring-primary aria-pressed:font-semibold aria-pressed:text-ring-background">{candidate}</button>)}
    </div>}
    <p id={`${id}-range`} className="mt-3 text-sm text-shop-muted">
      {fixed ? `Fixed size ${minSize}` : `Available sizes ${minSize}–${maxSize}`}
    </p>
    {!valid && <p className="mt-1 text-sm text-red-800">{fixed ? `Select size ${minSize}.` : `Enter a size from ${minSize} to ${maxSize}.`}</p>}
    {note && <p role="status" className="mt-2 text-sm">{note}</p>}
    {valid && size !== standardSize && <p role="status" className="mt-2 text-sm text-shop-muted">
      {updating ? "Updating size adjustment…" : resizeFee === 0 ? "No extra charge for this size"
        : resizeFee !== undefined ? `Size adjustment +${formatVND(resizeFee)}` : "Size adjustment price unavailable"}
    </p>}
    <Link href="/sizing#how-to-measure" target="_blank" rel="noopener noreferrer" aria-label="Not sure about your size? Open the size guide in a new tab"
      className="mt-6 flex min-h-11 items-center gap-2 border-y border-ring-primary/15 py-2 text-sm font-semibold hover:bg-ring-primary/5">
      <Ruler size={17} aria-hidden /> Not sure about your size? <ChevronRight size={17} className="ml-auto" aria-hidden />
    </Link>
  </div>;
}
