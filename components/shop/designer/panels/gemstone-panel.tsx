"use client";

import { cn } from "@/lib/utils";
import { formatCatalogPrice, type StudioGemstoneOption } from "@/lib/catalog/studio-options";
import { pressable } from "../constants";

export function GemstonePanel({
  value,
  options,
  unavailable,
  usedByOtherRing,
  onChange,
}: {
  value: string;
  options: StudioGemstoneOption[];
  unavailable: ReadonlySet<string>;
  usedByOtherRing: ReadonlySet<string>;
  onChange: (gemstoneId: string) => void;
}) {
  const standard = options.filter((gem) => !gem.certificate);
  const certified = options.filter((gem) => gem.certificate);
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 pt-4">
      <div className="flex flex-wrap justify-center gap-2.5 md:gap-3">
        {standard.map((gem) => {
          const selected = value === gem.id;
          return (
            <button
              key={gem.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(gem.id)}
              className={cn(
                pressable,
                "inline-flex max-w-full items-center gap-3 rounded-full border px-6 py-3.5 font-sans text-base md:text-lg",
                selected
                  ? "border-ring-primary bg-ring-primary text-txt-inverse"
                  : "border-ring-accent/40 bg-white/50 text-shop-body hover:border-ring-accent/70",
              )}
            >
              <span
                className="size-5 shrink-0 rounded-full border border-ring-primary/20"
                style={{ backgroundColor: gem.swatch }}
              />
              <span className="text-left wrap-anywhere">{gem.label}</span>
            </button>
          );
        })}
      </div>
      {certified.length > 0 && <fieldset className="min-w-0 space-y-2 border-t border-ring-primary/10 pt-4">
        <legend className="px-2 text-sm font-medium text-ring-primary">Certified gemstones</legend>
        <div className="grid gap-2 min-[600px]:grid-cols-3">
          {certified.map((gem) => {
            const selected = value === gem.id;
            const status = unavailable.has(gem.id) ? "Unavailable" : usedByOtherRing.has(gem.id) ? "Selected for the other ring" : undefined;
            return (
              <button key={gem.id} type="button" aria-pressed={selected} disabled={!!status} onClick={() => onChange(gem.id)}
                className={cn(pressable, "min-w-0 rounded-2xl border bg-white/65 p-3.5 text-left text-sm wrap-anywhere disabled:cursor-not-allowed",
                  selected ? "border-ring-accent ring-1 ring-ring-accent" : "border-ring-primary/15 hover:border-ring-accent",
                  status && "bg-ring-background/60")}>
                <span className="flex items-center gap-2 font-medium text-ring-primary">
                  <span className="size-3.5 shrink-0 rounded-full border border-ring-primary/20" style={{ backgroundColor: gem.swatch }} />
                  {gem.label}
                </span>
                <span className="mt-1 block text-xs text-shop-muted">{gem.cut} · {gem.clarity}</span>
                <span className="mt-2 block text-xs text-shop-muted">{gem.certificate}</span>
                <span className="mt-1 block text-sm text-ring-primary">{status ?? formatCatalogPrice(gem.price)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>}
    </div>
  );
}
