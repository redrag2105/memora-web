"use client";

import { Check, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BIO_OPTIONS,
  type BioOption,
  type RingDesign,
} from "@/components/shop-3d/ring-studio-config";
import { BIO_ICONS, pressable } from "../constants";

export function PackagePanel({
  design,
  onToggle,
}: {
  design: RingDesign;
  onToggle: (id: BioOption) => void;
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5 pt-2">
      <div className="flex items-start gap-3 rounded-2xl border border-ring-accent/35 bg-white/50 px-5 py-4">
        <Info size={18} className="mt-0.5 shrink-0 text-ring-accent" />
        <p className="font-sans text-base leading-relaxed font-light text-shop-body md:text-[1.05rem]">
          Select one or more biometrics. Fingerprint and SoundWave can be
          engraved on the ring — if both are selected, choose which one to
          engrave next. Heartbeat is for your memory experience only.
        </p>
      </div>

      <ul className="flex flex-col gap-2.5">
        {BIO_OPTIONS.map((bio) => {
          const Icon = BIO_ICONS[bio.id];
          const checked = design.package.includes(bio.id);
          return (
            <li key={bio.id}>
              <button
                type="button"
                onClick={() => onToggle(bio.id)}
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
                    "flex size-7 shrink-0 items-center justify-center rounded-md border transition-colors",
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
    </div>
  );
}
