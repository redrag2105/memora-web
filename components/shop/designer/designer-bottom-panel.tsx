"use client";

import { useId, type ReactNode, type RefObject } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Menu } from "lucide-react";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { PANEL_CHROME, pressable } from "./constants";

type DesignerBottomPanelProps = {
  panelOpen: boolean;
  stepLabel: string;
  totalLabel: string;
  currentLabel: string;
  canGoPrev: boolean;
  canGoNext: boolean;
  panelBodyRef: RefObject<HTMLDivElement | null>;
  panelInnerRef: RefObject<HTMLDivElement | null>;
  stepContentRef: RefObject<HTMLDivElement | null>;
  chevronRef: RefObject<HTMLSpanElement | null>;
  onTogglePanel: () => void;
  onPrev: () => void;
  onNext: () => void;
  onOpenMenu: () => void;
  children: ReactNode;
};

export function DesignerBottomPanel({
  panelOpen,
  stepLabel,
  totalLabel,
  currentLabel,
  canGoPrev,
  canGoNext,
  panelBodyRef,
  panelInnerRef,
  stepContentRef,
  chevronRef,
  onTogglePanel,
  onPrev,
  onNext,
  onOpenMenu,
  children,
}: DesignerBottomPanelProps) {
  const panelId = useId();
  return (
    <div className="absolute inset-x-0 bottom-0 z-30 border-t border-ring-accent/28 bg-white/60 shadow-[0_-20px_60px_-15px_rgba(130,110,80,0.12)] backdrop-blur-2xl">
      <div
        className="relative flex shrink-0 items-center justify-between px-4 md:px-6"
        style={{ height: PANEL_CHROME }}
      >
        <button
          type="button"
          aria-label={panelOpen ? "Collapse panel" : "Expand panel"}
          aria-expanded={panelOpen}
          aria-controls={panelId}
          onClick={onTogglePanel}
          className={cn(
            pressable,
            "flex size-9 items-center justify-center rounded-full border border-ring-accent/45 text-ring-primary hover:border-ring-accent/75 hover:bg-white/50",
          )}
        >
          <span ref={chevronRef} className="inline-flex origin-center">
            <ChevronDown size={18} />
          </span>
        </button>

        <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-1 sm:gap-6 md:gap-8">
          <button
            type="button"
            aria-label="Previous component"
            onClick={onPrev}
            disabled={!canGoPrev}
            className={cn(
              pressable,
              "flex size-8 items-center justify-center rounded-full text-ring-primary hover:bg-ring-primary/5 disabled:opacity-25",
            )}
          >
            <ChevronLeft size={22} />
          </button>
          <div className="w-24 text-center sm:w-48 md:w-60">
            <p
              className={cn(
                tw.label,
                "mb-0.5 text-[10px] tracking-[0.34em] text-ring-accent/70 md:text-[11px]",
              )}
            >
              {stepLabel} / {totalLabel}
            </p>
            <p className="font-serif text-lg font-medium text-ring-primary md:text-xl">
              {currentLabel}
            </p>
          </div>
          <button
            type="button"
            aria-label="Next component"
            onClick={onNext}
            disabled={!canGoNext}
            className={cn(
              pressable,
              "flex size-8 items-center justify-center rounded-full text-ring-primary hover:bg-ring-primary/5 disabled:opacity-25",
            )}
          >
            <ChevronRight size={22} />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Studio menu"
          className={cn(
            pressable,
            "inline-flex items-center gap-2.5 rounded-full border border-ring-accent/45 bg-white/50 px-2.5 py-2.5 font-sans text-[11px] tracking-[0.3em] text-ring-primary/85 uppercase hover:border-ring-accent/75 hover:bg-white/70 sm:px-4.5 md:px-5 md:text-xs",
          )}
        >
          <Menu size={16} />
          <span className="hidden sm:inline">Menu</span>
        </button>
      </div>

      <div ref={panelBodyRef} id={panelId} inert={!panelOpen} data-lenis-prevent
        className="touch-pan-y overscroll-y-contain overflow-x-hidden overflow-y-auto" style={{ height: 0 }}>
        <div ref={panelInnerRef} className="px-5 pb-5 md:px-10">
          <div ref={stepContentRef}>{children}</div>
        </div>
      </div>
    </div>
  );
}
