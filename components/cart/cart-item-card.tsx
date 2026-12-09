import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { formatVND } from "@/lib/formatters";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

const card = "grid min-w-0 grid-cols-[4.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 rounded-[14px] border bg-customer-surface p-3 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-x-4 sm:p-4";
const image = "relative grid aspect-square place-items-center overflow-hidden rounded-lg bg-customer-disabled/75 sm:row-span-2";
const placeholder = "rounded bg-customer-border/15";

export function CartItemCard({ name, price, packageName, selected, onToggle, disableToggle, details, children }: {
  name: string; price: number | null; packageName?: string; selected: boolean; onToggle?: () => void;
  disableToggle?: boolean; details: ReactNode; children: ReactNode;
}) {
  return <article className={cn(card, selected ? "border-customer-accent" : "border-customer-border/35",
    "motion-safe:transition-colors motion-safe:duration-180")}>
    <div className={image} role="img" aria-label="Decorative ring illustration">
      <svg viewBox="0 0 100 100" fill="none" aria-hidden className="size-full text-customer-accent">
        <circle cx="50" cy="50" r="34" stroke="currentColor" opacity=".28" />
        <g stroke="currentColor" strokeWidth="1.15" transform="rotate(-20 50 50)">
          <ellipse cx="50" cy="48" rx="28" ry="16" />
          <ellipse cx="50" cy="48" rx="24" ry="12" />
          <path d="M22 48v4c0 9 13 16 28 16s28-7 28-16v-4" />
        </g>
      </svg>
    </div>
    <div className="min-w-0">
      <div className="flex min-h-11 items-start justify-between gap-2">
        <h3 className="min-w-0 pt-1 font-serif text-[1.65rem] leading-none wrap-anywhere sm:text-3xl">{name}</h3>
        <button type="button" role="checkbox" aria-checked={selected} aria-label={`Select ${name}`} disabled={!onToggle || disableToggle}
          onClick={onToggle} className={cn(customerUi.focus, "grid size-11 shrink-0 place-items-center rounded-md disabled:opacity-45")}>
          <span className={cn("grid size-5 place-items-center rounded border border-customer-border text-customer-ink", selected &&
            "border-customer-ink bg-customer-ink text-customer-surface")}>{selected && <Check size={14} aria-hidden />}</span>
        </button>
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-customer-muted">
        {details}
        {packageName && <li className="wrap-anywhere">{packageName}</li>}
      </ul>
      {!onToggle && <p className="mt-1 text-sm text-customer-muted">Unavailable for checkout</p>}
    </div>
    <div className="col-span-2 min-w-0 border-t border-customer-border/25 pt-2 sm:col-start-2">
      <p className="min-w-0 text-sm font-semibold wrap-anywhere tabular-nums sm:text-base">{price === null ? "Estimate unavailable" : formatVND(price)}</p>
      {children}
    </div>
  </article>;
}

export function CartCardSkeleton() {
  return <div aria-hidden className={cn(card, "border-customer-border/35 motion-safe:animate-[pulse_1.65s_ease-in-out_infinite]")}>
    <div className={image} />
    <div className="grid gap-2">
      <div className="flex h-11 items-center justify-between gap-3"><span className={cn(placeholder, "h-5 w-32 max-w-2/3")} /><span className={cn(placeholder, "size-5 shrink-0")} /></div>
      <span className={cn(placeholder, "h-4 w-32 max-w-full")} />
      <span className={cn(placeholder, "h-3 w-20")} />
    </div>
    <div className="col-span-2 grid h-17 gap-3 border-t border-customer-border/25 pt-3 sm:col-start-2">
      <span className={cn(placeholder, "h-4 w-24")} />
      <span className={cn(placeholder, "h-3 w-32")} />
    </div>
  </div>;
}
