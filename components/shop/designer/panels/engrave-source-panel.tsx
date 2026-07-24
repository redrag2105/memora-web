"use client";

import { cn } from "@/lib/utils";
import {
  BIO_OPTIONS,
  type EngravableBio,
} from "@/components/shop-3d/ring-studio-config";
import { pressable } from "../constants";

export function EngraveSourcePanel({
  engravable,
  value,
  onChange,
}: {
  engravable: EngravableBio[];
  value: EngravableBio | null;
  onChange: (source: EngravableBio) => void;
}) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-5 pt-4">
      <p className="text-center font-sans text-base font-light leading-relaxed text-shop-body md:text-lg">
        You selected both FingerPrint and SoundWave. Choose which one to
        engrave on the ring.
      </p>
      <div className="flex flex-wrap justify-center gap-2.5">
        {engravable.map((id) => {
          const selected = value === id;
          const label = BIO_OPTIONS.find((b) => b.id === id)?.label ?? id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className={cn(
                pressable,
                "rounded-full border px-6 py-3.5 font-sans text-base",
                selected
                  ? "border-ring-primary bg-ring-primary text-txt-inverse"
                  : "border-ring-accent/40 bg-white/50 text-shop-body hover:border-ring-accent/70",
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
