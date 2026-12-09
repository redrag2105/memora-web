import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { formatVND } from "@/lib/formatters";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

const card = "grid min-w-0 grid-cols-[auto_3.5rem_minmax(0,1fr)] items-start gap-x-2 gap-y-2 rounded-[14px] border bg-customer-surface p-3 sm:grid-cols-[auto_6rem_minmax(0,1fr)] sm:gap-x-3 sm:p-4";
const image = "relative grid aspect-square place-items-center overflow-hidden rounded-lg bg-customer-disabled/75 sm:row-span-2";
const placeholder = "rounded bg-customer-border/15";

export function CartItemCard({ name, price, selected, onToggle, disableToggle, checkoutUnavailable, physical, services, actions, children }: {
  name: string; price: number | null; selected: boolean; onToggle?: () => void;
  disableToggle?: boolean; checkoutUnavailable?: boolean; physical: string[]; services: string[]; actions: ReactNode; children?: ReactNode;
}) {
  return <article className={cn(card, selected ? "border-customer-accent" : "border-customer-border/35",
    "motion-safe:transition-colors motion-safe:duration-180")}>
    <button type="button" role="checkbox" aria-checked={selected} aria-label={`Select ${name}`} disabled={!onToggle || disableToggle}
      onClick={onToggle} className={cn(customerUi.focus, "grid size-11 shrink-0 place-items-center rounded-md disabled:opacity-45")}>
      <span className={cn("grid size-5 place-items-center rounded border border-customer-border text-customer-ink motion-safe:transition-colors motion-safe:duration-150",
        selected && "border-customer-ink bg-customer-ink text-customer-surface")}>{selected && <Check size={14} aria-hidden />}</span>
    </button>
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
      <h3 className="mb-1 font-serif text-[1.4rem] leading-[1.12] font-medium wrap-anywhere sm:text-[1.625rem]">{name}</h3>
      <Metadata items={physical} label="Ring configuration" />
      {!!services.length && <Metadata items={services} label="Personalization and services" />}
      {checkoutUnavailable && <p className="mt-1 text-sm text-customer-muted">Unavailable for checkout</p>}
    </div>
    <div className="col-span-full min-w-0 border-t border-customer-border/25 pt-1 sm:col-span-1 sm:col-start-3">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-1">{actions}</div>
        <p className="ml-auto min-w-0 text-right text-sm font-semibold wrap-anywhere tabular-nums sm:text-base">{price === null ? "Estimate unavailable" : formatVND(price)}</p>
      </div>
      {children}
    </div>
  </article>;
}

function Metadata({ items, label }: { items: string[]; label: string }) {
  return <ul aria-label={label} className="flex min-w-0 flex-wrap gap-x-1.5 text-sm leading-5 text-customer-muted">
    {items.map((value, index) => <li key={index} className="min-w-0 wrap-anywhere">
      {index > 0 && <span aria-hidden className="mr-1.5">·</span>}{value}
    </li>)}
  </ul>;
}

export function CartCardSkeleton() {
  return <div aria-hidden className={cn(card, "border-customer-border/35 motion-safe:animate-[pulse_1.65s_ease-in-out_infinite]")}>
    <div className="grid size-11 place-items-center"><span className={cn(placeholder, "size-5")} /></div>
    <div className={image} />
    <div className="grid min-h-18 content-start gap-2">
      <span className={cn(placeholder, "h-5 w-32 max-w-2/3")} />
      <span className={cn(placeholder, "h-4 w-32 max-w-full")} />
      <span className={cn(placeholder, "h-3 w-20")} />
    </div>
    <div className="col-span-full flex h-12 items-center justify-between gap-2 border-t border-customer-border/25 sm:col-span-1 sm:col-start-3">
      <span className={cn(placeholder, "h-4 w-22")} />
      <span className={cn(placeholder, "h-4 w-20")} />
    </div>
  </div>;
}
