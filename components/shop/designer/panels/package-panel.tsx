"use client";

import { Check, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatVND } from "@/lib/formatters";
import { allowsDigitalMemory, LIFETIME_POLISHING, type RingBenefitOptions } from "@/lib/prototype/ring-benefit-options";
import {
  BIO_OPTIONS,
  type BioOption,
  type RingDesign,
} from "@/components/shop-3d/ring-studio-config";
import { BIO_ICONS, pressable } from "../constants";
import { EngravingExamples } from "../engraving-examples";

export function PackagePanel({
  design,
  onChange,
  onBenefitsChange,
}: {
  design: RingDesign;
  onChange: (id: BioOption) => void;
  onBenefitsChange: (options: RingBenefitOptions) => void;
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5 pt-2">
      <div className="flex items-start gap-3 rounded-2xl border border-ring-accent/35 bg-white/50 px-5 py-4">
        <Info size={18} className="mt-0.5 shrink-0 text-ring-accent" />
        <p className="font-sans text-base leading-relaxed font-light text-shop-body md:text-[1.05rem]">
          Keep the ring without engraving, or add a fingerprint or soundwave.
          Personalization is collected after checkout.
        </p>
      </div>

      <ul className="flex flex-col gap-2.5">
        {BIO_OPTIONS.map((bio) => {
          const Icon = BIO_ICONS[bio.id];
          const checked = design.package === bio.id;
          return (
            <li key={bio.id}>
              <button
                type="button"
                aria-pressed={checked}
                onClick={() => onChange(bio.id)}
                className={cn(
                  pressable,
                  "flex w-full items-center gap-4 rounded-2xl border px-5 py-4 text-left",
                  checked
                    ? "border-ring-accent/70 bg-white/75"
                    : "border-ring-accent/35 bg-white/40 hover:border-ring-accent/60",
                )}
              >
                <span
                  className={cn(
                    "flex size-11 items-center justify-center rounded-xl transition-colors",
                    checked
                      ? "bg-ring-primary text-txt-inverse"
                      : "bg-ring-background-warm text-ring-primary",
                  )}
                >
                  <Icon size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="font-sans text-base font-medium text-ring-primary md:text-lg">
                      {bio.label}
                    </span>
                    <span className="font-sans text-sm text-shop-muted" aria-hidden />
                  </span>
                  <span className="mt-1 block font-sans text-sm leading-snug text-shop-muted">
                    {bio.description}
                  </span>
                </span>
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full border transition-colors",
                    checked
                      ? "border-ring-accent bg-ring-accent text-ring-secondary"
                      : "border-ring-primary/35",
                  )}
                >
                  {checked && <Check size={15} strokeWidth={3} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {(design.package === "soundwave" || design.package === "fingerprint") && (
        <EngravingExamples key={design.package} kind={design.package} />
      )}
      <fieldset className="space-y-3 rounded-2xl border border-ring-accent/35 bg-white/50 px-4 py-3 sm:px-5">
        <legend className="px-1 font-medium text-ring-primary">Options for this ring</legend>
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" className="mt-1 shrink-0 accent-ring-primary" checked={design.maintenancePlan === LIFETIME_POLISHING.code}
            onChange={(event) => onBenefitsChange({ maintenancePlan: event.target.checked ? LIFETIME_POLISHING.code : undefined })} />
          <span className="min-w-0 text-sm">
            <span className="block font-medium">{LIFETIME_POLISHING.label} · {formatVND(LIFETIME_POLISHING.price)}</span>
            <span className="text-shop-muted">Two standard polishing services per 12 months, starting after handover.</span>
          </span>
        </label>
        {allowsDigitalMemory(design.package) && (
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 shrink-0 accent-ring-primary" checked={design.memoryEnabled === true}
              onChange={(event) => onBenefitsChange({ memoryEnabled: event.target.checked || undefined })} />
            <span className="min-w-0 text-sm">
              <span className="block font-medium">Digital Memory · Included</span>
              <span className="text-shop-muted">Opt in to a private digital keepsake for this ring after handover.</span>
            </span>
          </label>
        )}
      </fieldset>
    </div>
  );
}
