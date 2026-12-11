"use client";

import { ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type ReadyPanelProps = {
  complete: boolean;
  issues?: string[];
  generating?: boolean;
  onGenerate: () => void;
  onContinueToOrder: () => void;
};

export function ReadyPanel({
  complete,
  issues = [],
  generating = false,
  onGenerate,
  onContinueToOrder,
}: ReadyPanelProps) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-6 pt-3 pb-1 text-center">
      <span
        className={cn(
          "inline-flex size-14 items-center justify-center rounded-full border",
          complete
            ? "border-ring-accent/55 bg-white/70 text-ring-accent"
            : "border-ring-primary/12 bg-white/40 text-shop-muted",
        )}
        aria-hidden
      >
        <Sparkles size={24} strokeWidth={1.6} />
      </span>

      <div>
        <p
          className={cn(
            tw.label,
            "mb-4 text-[11px] tracking-[0.36em] text-ring-accent md:text-xs",
          )}
        >
          {complete ? "All set" : "Almost there"}
        </p>
        <h3 className="font-serif text-[clamp(1.75rem,3.2vw,2.35rem)] leading-[1.06] font-medium tracking-[-0.02em] text-ring-primary">
          {complete ? (
            <>
              Your ring selection is{" "}
              <em className="font-normal text-ring-primary/55 italic">
                ready for your cart
              </em>
            </>
          ) : (
            <>Complete every Ring Item to add them to your cart</>
          )}
        </h3>
        <p className="mx-auto mt-5 max-w-lg font-sans text-base leading-relaxed font-light text-shop-body md:text-lg">
          {complete
            ? "Each configured ring is added as its own cart item. No payment or real personalization input is collected yet."
            : (issues[0] ?? "Choose one package for every Ring Item.")}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button
          type="button"
          onClick={onGenerate}
          disabled={!complete}
          pending={generating}
          pendingLabel="Adding…"
          variant="customer-secondary"
          size="customer-lg"
          className="min-w-44"
        >
          Add to cart
          <ArrowUpRight size={18} strokeWidth={1.7} aria-hidden />
        </Button>
        <Button
          type="button"
          onClick={onContinueToOrder}
          disabled={!complete || generating}
          variant="customer-primary"
          size="customer-lg"
          className="min-w-44"
        >
          Continue to order
          <ArrowRight size={18} strokeWidth={1.7} aria-hidden />
        </Button>
      </div>
    </div>
  );
}
