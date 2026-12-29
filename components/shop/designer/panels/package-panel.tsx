"use client";

import { Info } from "lucide-react";
import { formatVND } from "@/lib/formatters";
import { allowsDigitalMemory, LIFETIME_POLISHING, type RingBenefitOptions } from "@/lib/prototype/ring-benefit-options";
import {
  type BioOption,
  type RingDesign,
} from "@/components/shop-3d/ring-studio-config";
import { PackageChoices } from "./package-choices";

export { PackageChoices } from "./package-choices";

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
          Attach SoundWave audio in Studio. Fingerprints are captured in store after deposit.
        </p>
      </div>

      <PackageChoices value={design.package} onChange={onChange} />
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
