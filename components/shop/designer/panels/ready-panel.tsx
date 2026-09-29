"use client";

import { ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";
import { pressable } from "../constants";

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
        <button
          type="button"
          onClick={onGenerate}
          disabled={!complete || generating}
          className={cn(
            pressable,
            "inline-flex min-w-44 items-center justify-center gap-2.5 px-8 py-4",
            complete && !generating
              ? cn(tw.btnPrimary, "text-[11px] tracking-[0.3em] md:text-xs")
              : "cursor-not-allowed rounded-full border border-ring-primary/12 bg-white/40 font-sans text-[11px] font-medium tracking-[0.28em] text-shop-muted/60 uppercase backdrop-blur-md active:scale-100 md:text-xs",
          )}
        >
          {generating ? "Adding…" : "Add to cart"}
          <ArrowUpRight size={18} strokeWidth={1.7} aria-hidden />
        </button>
        <button
          type="button"
          onClick={onContinueToOrder}
          disabled={!complete || generating}
          className={cn(
            pressable,
            "inline-flex min-w-44 items-center justify-center gap-2.5 rounded-full border px-8 py-4 font-sans text-[11px] font-medium tracking-[0.28em] uppercase backdrop-blur-md md:text-xs",
            complete && !generating
              ? "border-ring-accent/45 bg-white/55 text-ring-primary hover:border-ring-accent/75 hover:bg-white/80"
              : "cursor-not-allowed border-ring-primary/12 bg-white/40 text-shop-muted/60 active:scale-100",
          )}
        >
          Continue to order
          <ArrowRight size={18} strokeWidth={1.7} aria-hidden />
        </button>
      </div>
    </div>
  );
}
