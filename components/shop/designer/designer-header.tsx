"use client";

import Link from "next/link";
import type { RefObject } from "react";
import type { CatalogPriceBreakdown } from "@/lib/catalog/studio-options";
import { formatVND } from "@/lib/formatters";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";
import { pressable } from "./constants";

type DesignerHeaderProps = {
  productName: string;
  priceLabel: string;
  priceBreakdown?: CatalogPriceBreakdown;
  complete: boolean;
  generating?: boolean;
  ctaRef: RefObject<HTMLButtonElement | null>;
  headerRef: RefObject<HTMLElement | null>;
  onGenerate: () => void;
};

function formatSignedVnd(amount: number): string {
  if (amount > 0) return `+${formatVND(amount)}`;
  if (amount < 0) return `−${formatVND(Math.abs(amount))}`;
  return formatVND(0);
}

export function DesignerHeader({
  productName,
  priceLabel,
  priceBreakdown,
  complete,
  generating = false,
  ctaRef,
  headerRef,
  onGenerate,
}: DesignerHeaderProps) {
  const addonLines =
    priceBreakdown?.lines.filter((line) => line.key !== "base") ?? [];

  return (
    <header
      ref={headerRef}
      className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between px-5 pt-5 md:px-8 md:pt-7"
    >
      <div
        data-header-reveal
        className="pointer-events-auto max-w-[min(100%,28rem)]"
      >
        <Link
          href="/collection"
          className={cn(pressable, "mb-5 inline-flex hover:opacity-80")}
        >
          <span
            className={cn(
              tw.label,
              "text-[11px] tracking-[0.34em] text-shop-muted md:text-xs",
            )}
          >
            Collection
          </span>
        </Link>
        <p
          className={cn(
            tw.label,
            "mb-2.5 text-[11px] tracking-[0.36em] text-ring-accent md:text-xs",
          )}
        >
          Ring Studio
        </p>
        <h1 className="font-serif text-[clamp(1.7rem,3vw,2.35rem)] leading-[1.04] font-medium tracking-[-0.02em] text-ring-primary">
          {productName}
        </h1>
        <p className="mt-2 font-serif text-2xl text-shop-body italic md:text-3xl">
          {priceLabel}
        </p>
        {priceBreakdown ? (
          <ul className="mt-3 space-y-1 border-t border-ring-primary/10 pt-3">
            {addonLines.map((line) => (
              <li
                key={line.key}
                className="flex items-baseline justify-between gap-6 font-sans text-[11px] tracking-[0.04em] text-shop-muted"
              >
                <span>{line.label}</span>
                <span className="tabular-nums text-ring-primary/75">
                  {formatSignedVnd(line.amount)}
                </span>
              </li>
            ))}
            <li className="flex items-baseline justify-between gap-6 pt-0.5 font-sans text-[10px] tracking-[0.16em] text-shop-muted/70 uppercase">
              <span>Size</span>
              <span>Not priced</span>
            </li>
          </ul>
        ) : null}
        <div className={cn(tw.headLine, "mt-5 w-20")} />
      </div>

      <div data-header-reveal className="pointer-events-auto relative">
        {complete ? (
          <span
            data-cta-aura
            className="pointer-events-none absolute top-1/2 left-1/2 z-0 size-22 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ring-accent/25 blur-md"
            aria-hidden
          />
        ) : null}
        <button
          ref={ctaRef}
          data-generate-cta
          type="button"
          onClick={onGenerate}
          disabled={!complete || generating}
          className={cn(
            "relative z-10 overflow-hidden px-7 py-3.5 md:px-8 md:py-4",
            pressable,
            complete && !generating
              ? cn(
                  tw.btnPrimary,
                  "text-[11px] tracking-[0.34em] shadow-[0_10px_28px_rgba(201,173,122,0.28),inset_0_1px_0_rgba(255,255,255,0.86)] md:text-xs",
                )
              : "cursor-not-allowed rounded-full border border-ring-primary/12 bg-white/40 font-sans text-[11px] font-medium tracking-[0.32em] text-shop-muted/60 uppercase backdrop-blur-md active:scale-100 md:text-xs",
          )}
        >
          {complete && !generating ? (
            <span
              data-cta-shine
              className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-linear-to-r from-transparent via-white/55 to-transparent opacity-0"
              aria-hidden
            />
          ) : null}
          <span className="relative z-10">
            {generating ? "Generating…" : "Generate Code"}
          </span>
        </button>
      </div>
    </header>
  );
}
