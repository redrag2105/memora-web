import { useEffect, useId, useRef } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowUpRight, Minus, Plus, Ruler } from "lucide-react";
import { studioSelection } from "@/components/shop/designer/editorial/studio-controls";
import { buttonVariants } from "@/components/ui/button";
import { isStudioSize, studioSizeInputPattern, studioSizeNumber, studioSizeShortcuts } from "@/lib/catalog/studio-size";
import { formatVND } from "@/lib/formatters";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";

const control = buttonVariants({ variant: "customer-secondary", size: "customer-icon" });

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
  const { minSize, maxSize } = variant;
  const size = studioSizeNumber(value);
  const valid = isStudioSize(value, variant);
  const fixed = minSize === maxSize;
  const sizes = studioSizeShortcuts(variant);
  const smaller = valid ? sizes.findLast((candidate) => candidate < size) : undefined;
  const larger = valid ? sizes.find((candidate) => candidate > size) : undefined;
  const validation = note || (valid ? undefined : fixed ? `Select size ${minSize}.` : `Enter a size from ${minSize} to ${maxSize}.`);
  const fee = !valid ? "—" : size === variant.standardSize ? "Included" : updating ? "Updating…" : resizeFee === undefined ? "Price unavailable"
    : resizeFee === 0 ? "Included" : `+${formatVND(resizeFee)}`;

  return <div className="min-w-0">
    <div className="mx-auto grid w-fit grid-cols-[auto_minmax(0,6.5rem)_auto] items-center gap-4 pt-3 sm:gap-5">
      <button type="button" aria-label="Previous suggested size" title="Previous suggested size" className={control}
        disabled={smaller === undefined} onClick={() => onChange(String(smaller))}><Minus size={18} aria-hidden /></button>
      <div className="min-w-0 text-center">
        <label htmlFor={id} className="sr-only">Memora size</label>
        <input id={id} type="text" inputMode="decimal" maxLength={32} autoComplete="off"
          value={value} onChange={(event) => {
            const raw = event.currentTarget.value;
            if (studioSizeInputPattern.test(raw)) onChange(raw);
          }} readOnly={fixed && valid}
          aria-invalid={!valid} aria-describedby={`${id}-range ${id}-validation`}
          className="w-full rounded-lg bg-transparent px-1 py-1 text-center font-sans text-[2.5rem] leading-none font-medium tracking-normal tabular-nums aria-invalid:text-red-800 focus-visible:outline-2 focus-visible:outline-ring-primary" />
        <span aria-hidden className="mt-2 block text-xs text-shop-muted">Memora size</span>
      </div>
      <button type="button" aria-label="Next suggested size" title="Next suggested size" className={control}
        disabled={larger === undefined} onClick={() => onChange(String(larger))}><Plus size={18} aria-hidden /></button>
    </div>
    {(!fixed || !valid) && <div ref={rail} role="group" aria-label="Suggested sizes" className="relative mx-auto mt-5 flex w-fit max-w-full gap-2 overflow-x-auto px-1 py-1">
      {sizes.map((candidate) => <button key={candidate} type="button" ref={valid && size === candidate ? selected : undefined}
        aria-pressed={valid && size === candidate} onClick={() => onChange(String(candidate))}
        className={`${studioSelection} min-w-11 shrink-0 tabular-nums`}>{candidate}</button>)}
    </div>}
    <p id={`${id}-range`} className="mt-3 text-center text-sm text-shop-muted">
      {fixed ? `Fixed size ${minSize}` : `Available sizes ${minSize}–${maxSize}`}
    </p>
    <p id={`${id}-validation`} className={`mt-1 min-h-6 text-center text-sm ${valid ? "text-shop-muted" : "text-red-800"}`} role="status">{validation}</p>
    <Link href="/sizing#how-to-measure" target="_blank" rel="noopener noreferrer" aria-label="Not sure about your size? Open the size guide in a new tab"
      className="mt-3 flex min-h-12 items-center gap-2.5 border-y border-ring-primary/15 px-2 py-2 text-sm font-semibold transition-colors hover:bg-ring-primary/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] motion-reduce:transition-none">
      <Ruler size={17} aria-hidden /> Not sure about your size? <ArrowUpRight size={16} className="ml-auto shrink-0" aria-hidden />
    </Link>
    <dl className="flex min-h-12 items-center justify-between gap-3 border-b border-ring-primary/15 px-2 py-2.5 text-sm">
      <dt className="text-shop-muted">Size adjustment</dt>
      <dd aria-live="polite" className="text-right font-semibold tabular-nums">{fee}</dd>
    </dl>
  </div>;
}
