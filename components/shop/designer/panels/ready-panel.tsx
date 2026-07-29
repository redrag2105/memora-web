"use client";

import { ArrowUpRight, Sparkles } from "lucide-react";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";
import { pressable } from "../constants";

type ReadyPanelProps = {
  complete: boolean;
  generating?: boolean;
  onGenerate: () => void;
};

export function ReadyPanel({
  complete,
  generating = false,
  onGenerate,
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
              Your ring is ready for{" "}
              <em className="font-normal text-ring-primary/55 italic">
                the BioRing app
              </em>
            </>
          ) : (
            <>Finish the steps above to unlock your design code</>
          )}
        </h3>
        <p className="mx-auto mt-5 max-w-lg font-sans text-base leading-relaxed font-light text-shop-body md:text-lg">
          {complete
            ? "Generate a design code below, then open it in the BioRing mobile app to continue deposit, biometrics, and atelier handoff."
            : "Choose your biometrics package (and engraving source if needed). Once everything is set, Generate Code will light up."}
        </p>
      </div>

      <button
        type="button"
        onClick={onGenerate}
        disabled={!complete || generating}
        className={cn(
          pressable,
          "inline-flex items-center justify-center gap-2.5 px-9 py-4",
          complete && !generating
            ? cn(tw.btnPrimary, "text-[11px] tracking-[0.34em] md:text-xs")
            : "cursor-not-allowed rounded-full border border-ring-primary/12 bg-white/40 font-sans text-[11px] font-medium tracking-[0.32em] text-shop-muted/60 uppercase backdrop-blur-md active:scale-100 md:text-xs",
        )}
      >
        {generating ? "Generating…" : "Generate Code"}
        <ArrowUpRight size={18} strokeWidth={1.7} aria-hidden />
      </button>

      {complete ? (
        <p
          className={cn(
            tw.label,
            "text-[10px] tracking-[0.32em] text-ring-primary/40 md:text-[11px]",
          )}
        >
          Or use Generate Code in the top right
        </p>
      ) : null}
    </div>
  );
}
