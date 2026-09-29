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
  headerRef: RefObject<HTMLElement | null>;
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
  headerRef,
}: DesignerHeaderProps) {
  const addonLines =
    priceBreakdown?.lines.filter((line) => line.key !== "base") ?? [];

  return (
    <header
      ref={headerRef}
      className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start px-5 pt-5 md:px-8 md:pt-7"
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
                <span className="text-ring-primary/75 tabular-nums">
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
    </header>
  );
}
