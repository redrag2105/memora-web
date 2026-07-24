"use client";

import Link from "next/link";
import type { RefObject } from "react";
import { BioringLogo } from "@/components/ui/bioring-logo";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";
import { pressable } from "./constants";

type DesignerHeaderProps = {
  productName: string;
  priceLabel: string;
  complete: boolean;
  ctaRef: RefObject<HTMLButtonElement | null>;
  headerRef: RefObject<HTMLElement | null>;
  onGenerate: () => void;
};

export function DesignerHeader({
  productName,
  priceLabel,
  complete,
  ctaRef,
  headerRef,
  onGenerate,
}: DesignerHeaderProps) {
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
          className={cn(
            pressable,
            "mb-5 inline-flex items-center gap-2.5 hover:opacity-80",
          )}
        >
          <BioringLogo size="sm" showWordmark={false} />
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
          disabled={!complete}
          className={cn(
            "relative z-10 overflow-hidden px-7 py-3.5 md:px-8 md:py-4",
            pressable,
            complete
              ? cn(
                  tw.btnPrimary,
                  "text-[11px] tracking-[0.34em] shadow-[0_10px_28px_rgba(201,173,122,0.28),inset_0_1px_0_rgba(255,255,255,0.86)] md:text-xs",
                )
              : "cursor-not-allowed rounded-full border border-ring-primary/12 bg-white/40 font-sans text-[11px] font-medium tracking-[0.32em] text-shop-muted/60 uppercase backdrop-blur-md active:scale-100 md:text-xs",
          )}
        >
          {complete ? (
            <span
              data-cta-shine
              className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-linear-to-r from-transparent via-white/55 to-transparent opacity-0"
              aria-hidden
            />
          ) : null}
          <span className="relative z-10">Generate Code</span>
        </button>
      </div>
    </header>
  );
}
