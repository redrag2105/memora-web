"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import type { ReactNode, RefObject } from "react";
import { ArrowLeft } from "lucide-react";
import { CollectionLinkProgress } from "@/components/collection/collection-link-progress";
import type { CatalogPriceBreakdown } from "@/lib/catalog/studio-options";
import { formatVND } from "@/lib/formatters";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { pressable } from "./constants";

type DesignerHeaderProps = {
  productName: string;
  priceLabel: string;
  priceBreakdown?: CatalogPriceBreakdown;
  headerRef: RefObject<HTMLElement | null>;
  collectionHref?: string;
  ringSelection?: ReactNode;
  pricePending?: boolean;
  cart?: ReactNode;
  backLabel?: string;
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
  collectionHref = "/collection",
  ringSelection,
  pricePending,
  cart,
  backLabel = "Back to collection",
}: DesignerHeaderProps) {
  const addonLines =
    priceBreakdown?.lines.filter((line) => line.key !== "base") ?? [];

  return (
    <header
      ref={headerRef}
      className={cn("pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start px-5 pt-5 md:px-8 md:pt-7",
        ringSelection && "z-30 flex-col gap-3 lg:flex-row lg:justify-between")}
    >
      <div
        data-header-reveal
        className={cn("pointer-events-auto min-w-0 max-w-[min(100%,28rem)]",
          ringSelection && "lg:max-w-[min(46%,28rem)]")}
      >
        <Link
          href={collectionHref}
          className={cn(pressable, "mb-5 inline-flex min-h-9 items-center gap-1.5 hover:opacity-80")}
        >
          <CollectionLinkProgress><ArrowLeft className="size-4" /></CollectionLinkProgress>
          <span
            className={cn(
              tw.label,
              "text-[11px] tracking-[0.34em] text-shop-muted md:text-xs",
            )}
          >
            {backLabel}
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
        {(priceLabel || pricePending) && <p role="status" className="mt-2 font-serif text-2xl text-shop-body italic md:text-3xl">
          {priceLabel || "Estimating…"}
          {priceLabel && pricePending && <span className="ml-2 whitespace-nowrap font-sans text-xs not-italic text-shop-muted">Updating…</span>}
        </p>}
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
        <div className={cn(tw.headLine, "mt-5 w-20", ringSelection && "hidden lg:block")} />
      </div>
      {ringSelection}
      {cart}
    </header>
  );
}
