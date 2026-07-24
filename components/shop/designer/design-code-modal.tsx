"use client";

import { Copy, X } from "lucide-react";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";
import { pressable } from "./constants";

type DesignCodeModalProps = {
  designCode: string;
  copied: boolean;
  onClose: () => void;
  onCopy: () => void;
};

export function DesignCodeModal({
  designCode,
  copied,
  onClose,
  onCopy,
}: DesignCodeModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ring-secondary/45 p-4 backdrop-blur-[3px]">
      <div className="relative w-full max-w-md rounded-[1.5rem] border border-ring-accent/20 bg-ring-background p-8 shadow-[0_24px_80px_rgba(10,21,25,0.18)]">
        <div
          className="pointer-events-none absolute inset-0 rounded-[1.5rem] bg-[radial-gradient(ellipse_70%_50%_at_80%_0%,rgba(201,173,122,0.14),transparent_60%)]"
          aria-hidden
        />
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className={cn(
            pressable,
            "absolute top-4 right-4 z-10 flex size-8 items-center justify-center rounded-full border border-ring-accent/20 text-shop-muted hover:border-ring-accent/45 hover:text-ring-primary",
          )}
        >
          <X size={16} />
        </button>
        <p className={cn(tw.label, "relative text-ring-accent")}>Design code</p>
        <h2 className="relative mt-3 font-serif text-2xl font-medium text-ring-primary md:text-3xl">
          Ready for the <span className={tw.titleAccent}>app</span>
        </h2>
        <p className="relative mt-3 font-sans text-sm leading-relaxed font-light text-shop-body">
          Paste this code in the BioRing mobile app to load your design.
        </p>
        <div className="relative mt-6 rounded-2xl border border-ring-accent/18 bg-white/60 px-4 py-4 backdrop-blur-sm">
          <code className="block break-all font-mono text-sm tracking-wide text-ring-primary">
            {designCode}
          </code>
        </div>
        <button
          type="button"
          onClick={onCopy}
          className={cn(
            tw.btnPrimary,
            pressable,
            "relative mt-5 inline-flex w-full items-center justify-center gap-2 px-6 py-3.5",
          )}
        >
          <Copy size={14} />
          {copied ? "Copied" : "Copy code"}
        </button>
      </div>
    </div>
  );
}
