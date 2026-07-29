"use client";

import { Check, Copy, X } from "lucide-react";
import type { RingDesign } from "@/components/shop-3d/ring-studio-config";
import {
  buildComponentGroups,
  flattenComponents,
  summaryFor,
  type ComponentId,
} from "@/components/shop/atelier/designer-types";
import type {
  StudioGemstoneOption,
  StudioMaterialOption,
} from "@/lib/catalog/studio-options";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";
import { pressable } from "./constants";

const SUMMARY_IDS: ComponentId[] = [
  "material",
  "gemstone",
  "size",
  "package",
  "engrave-source",
  "placement",
  "adjust",
];

type DesignCodeModalProps = {
  designCode: string | null;
  design: RingDesign;
  productName: string;
  priceLabel: string;
  materials: StudioMaterialOption[];
  gemstones: StudioGemstoneOption[];
  confirming: boolean;
  error: string | null;
  copied: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onCopy: () => void;
};

export function DesignCodeModal({
  designCode,
  design,
  productName,
  priceLabel,
  materials,
  gemstones,
  confirming,
  error,
  copied,
  onClose,
  onConfirm,
  onCopy,
}: DesignCodeModalProps) {
  const components = flattenComponents(
    buildComponentGroups(design, { includeGemstone: true }),
  ).filter((c) => SUMMARY_IDS.includes(c.id));

  const ready = Boolean(designCode);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ring-secondary/45 p-4 backdrop-blur-[3px]">
      <div className="relative max-h-[min(92dvh,40rem)] w-full max-w-md overflow-y-auto rounded-[1.5rem] border border-ring-accent/20 bg-ring-background p-8 shadow-[0_24px_80px_rgba(10,21,25,0.18)]">
        <div
          className="pointer-events-none absolute inset-0 rounded-[1.5rem] bg-[radial-gradient(ellipse_70%_50%_at_80%_0%,rgba(201,173,122,0.14),transparent_60%)]"
          aria-hidden
        />
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          disabled={confirming}
          className={cn(
            pressable,
            "absolute top-4 right-4 z-10 flex size-8 items-center justify-center rounded-full border border-ring-accent/20 text-shop-muted hover:border-ring-accent/45 hover:text-ring-primary disabled:cursor-not-allowed disabled:opacity-50",
          )}
        >
          <X size={16} />
        </button>

        {ready ? (
          <>
            <p className={cn(tw.label, "relative text-ring-accent")}>
              Design code
            </p>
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
          </>
        ) : (
          <>
            <p className={cn(tw.label, "relative text-ring-accent")}>
              Review design
            </p>
            <h2 className="relative mt-3 font-serif text-2xl font-medium text-ring-primary md:text-3xl">
              Confirm your <span className={tw.titleAccent}>selection</span>
            </h2>
            <p className="relative mt-3 font-sans text-sm leading-relaxed font-light text-shop-body">
              Check the details below, then confirm to generate your design
              code.
            </p>
          </>
        )}

        <div className="relative mt-6">
          <p className={cn(tw.label, "text-ring-accent")}>Your selection</p>
          <p className="mt-2 font-serif text-lg text-ring-primary">
            {productName}
          </p>
          <dl className="mt-4 space-y-0 divide-y divide-ring-accent/12 border-y border-ring-accent/12">
            {components.map((comp) => {
              const value = summaryFor(
                design,
                comp.id,
                materials,
                gemstones,
              );
              if (!value) return null;
              return (
                <div
                  key={comp.id}
                  className="flex items-baseline justify-between gap-4 py-3"
                >
                  <dt className="shrink-0 font-sans text-[11px] tracking-[0.18em] text-shop-muted uppercase">
                    {comp.label}
                  </dt>
                  <dd className="text-right font-sans text-sm text-ring-primary">
                    {value}
                  </dd>
                </div>
              );
            })}
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="shrink-0 font-sans text-[11px] tracking-[0.18em] text-shop-muted uppercase">
                Estimate
              </dt>
              <dd className="text-right font-sans text-sm text-ring-primary">
                {priceLabel}
              </dd>
            </div>
          </dl>
        </div>

        {!ready ? (
          <>
            {error ? (
              <p
                role="alert"
                className="relative mt-4 font-sans text-sm text-red-700"
              >
                {error}
              </p>
            ) : null}
            <button
              type="button"
              onClick={onConfirm}
              disabled={confirming}
              className={cn(
                tw.btnPrimary,
                pressable,
                "relative mt-5 inline-flex w-full items-center justify-center gap-2 px-6 py-3.5 disabled:cursor-not-allowed disabled:opacity-60",
              )}
            >
              <Check size={14} />
              {confirming ? "Generating…" : "Confirm"}
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
