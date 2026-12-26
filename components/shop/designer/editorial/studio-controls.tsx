import { Check, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const studioSelection = "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-(--radius-action) border border-ring-primary/25 bg-white/35 px-3 text-sm transition-colors duration-150 enabled:hover:border-ring-primary/50 enabled:hover:bg-white/70 enabled:active:bg-customer-disabled focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary disabled:cursor-default disabled:opacity-60 aria-pressed:border-ring-primary aria-pressed:bg-ring-primary aria-pressed:text-ring-background aria-pressed:enabled:hover:bg-ring-secondary motion-reduce:transition-none";
export const studioPanelTitle = "wrap-anywhere font-serif text-[clamp(1.875rem,2.2vw,2.375rem)] leading-[1.12] font-medium italic";

export function StudioOption({ selected, disabled, onSelect, children, className }: {
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
  className?: string;
}) {
  return <button type="button" data-studio-option="" aria-pressed={selected} disabled={disabled} onClick={onSelect}
    className={cn("flex min-h-13 w-full items-center gap-3 rounded-(--radius-action) border-b border-ring-primary/15 px-2 py-2.5 text-left text-sm transition-colors duration-150 enabled:hover:bg-ring-primary/5 enabled:active:bg-ring-primary/10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring-primary aria-pressed:bg-ring-primary/5 aria-pressed:font-semibold disabled:opacity-60 motion-reduce:transition-none", className)}>
    <span className="flex min-w-0 flex-1 items-center gap-3">{children}</span>
    <span aria-hidden className="size-4 shrink-0">{selected && <Check size={16} />}</span>
  </button>;
}

export function StudioSummaryChoice({ label, children, onEdit, editLabel, disabled }: {
  label: string; children: ReactNode; onEdit?: () => void; editLabel?: string; disabled?: boolean;
}) {
  return <div className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-0.5 border-b border-ring-primary/12 py-1.5 text-sm @min-[21rem]:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)_auto]">
    <dt className="col-start-1 wrap-anywhere text-shop-muted">{label}</dt>
    <dd className="col-start-1 min-w-0 wrap-anywhere font-medium text-ring-primary @min-[21rem]:col-start-2">{children}</dd>
    {onEdit && <dd className="col-start-2 row-span-2 row-start-1 self-center @min-[21rem]:col-start-3 @min-[21rem]:row-span-1 @min-[21rem]:self-auto">
      <button type="button" data-studio-ledger-edit="" disabled={disabled} onClick={onEdit} aria-label={editLabel ?? `Edit ${label.toLowerCase()}`}
        className="inline-flex min-h-11 items-center gap-1.5 rounded px-1.5 text-xs font-semibold text-ring-primary underline underline-offset-4 hover:text-ring-secondary focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-55"><Pencil size={12} aria-hidden />Edit</button>
    </dd>}
  </div>;
}
