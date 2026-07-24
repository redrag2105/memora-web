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
        className="pointer-events-auto max-w-[min(100%,24rem)]"
      >
        <Link
          href="/collection"
          className={cn(
            pressable,
            "mb-4 inline-flex items-center gap-2 hover:opacity-80",
          )}
        >
          <BioringLogo size="sm" showWordmark={false} />
          <span className={cn(tw.label, "text-shop-muted")}>Collection</span>
        </Link>
        <p className={cn(tw.label, "mb-2 text-ring-accent")}>Ring Studio</p>
        <h1 className="font-serif text-[clamp(1.35rem,2.4vw,1.85rem)] leading-[1.05] font-medium tracking-[-0.02em] text-ring-primary">
          {productName}
        </h1>
        <p className="mt-1.5 font-serif text-xl text-shop-body italic md:text-2xl">
          {priceLabel}
        </p>
        <div className={cn(tw.headLine, "mt-4")} />
      </div>

      <button
        ref={ctaRef}
        data-header-reveal
        type="button"
        onClick={onGenerate}
        disabled={!complete}
        className={cn(
          "pointer-events-auto px-6 py-3",
          pressable,
          complete
            ? tw.btnPrimary
            : "cursor-not-allowed rounded-full border border-ring-primary/12 bg-white/40 font-sans text-[10px] font-medium tracking-[0.32em] text-shop-muted/60 uppercase backdrop-blur-md active:scale-100",
        )}
      >
        Generate Code
      </button>
    </header>
  );
}
