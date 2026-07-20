"use client";

import Image from "next/image";
import { BIOMETRIC_TOUCH } from "../promo-content";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

const luxuryFrame =
  "rounded-[20px] border border-ring-accent/28 shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-ring-accent)_8%,transparent)_inset,0_28px_72px_color-mix(in_srgb,var(--color-ring-secondary)_42%,transparent)]";

export function BiometricTouchPanel() {
  return (
    <div
      className="biometric-touch-panel group relative mb-14 overflow-hidden rounded-[20px] border border-ring-accent/22 bg-[linear-gradient(145deg,color-mix(in_srgb,var(--color-ring-primary)_55%,var(--color-ring-secondary)),color-mix(in_srgb,var(--color-ring-secondary)_92%,black))] shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-ring-accent)_10%,transparent)_inset,0_24px_64px_color-mix(in_srgb,black_35%,transparent)] md:mb-20"
      aria-label={BIOMETRIC_TOUCH.label}
    >
      <div
        className="pointer-events-none absolute -right-8 -top-12 font-serif text-[8rem] font-light leading-none text-ring-accent/5 md:text-[11rem]"
        aria-hidden
      >
        02
      </div>

      <div className="relative grid items-center gap-10 p-8 md:grid-cols-12 md:gap-12 md:p-12 lg:p-14">
        <div className="biometric-touch-copy md:col-span-5">
          <p className={cn("biometric-touch-label mb-3", tw.label)}>
            {BIOMETRIC_TOUCH.label}
          </p>
          <h3 className="font-serif text-[clamp(1.85rem,3.2vw,2.65rem)] font-medium leading-[1.12] tracking-[-0.02em] text-txt-inverse transition-colors duration-500">
            {BIOMETRIC_TOUCH.title}
          </h3>
          <p className="mt-3 font-sans text-base font-light leading-[1.75] tracking-[0.01em] text-txt-muted">
            {BIOMETRIC_TOUCH.body}
          </p>

          <ul className="biometric-touch-list mt-8 space-y-3.5 border-t border-ring-accent/12 pt-7">
            {BIOMETRIC_TOUCH.touches.map((touch) => (
              <li
                key={touch.id}
                className="biometric-touch-item flex items-start gap-3 will-change-[transform,opacity]"
              >
                <span
                  className="biometric-touch-dot mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ring-accent/70"
                  aria-hidden
                />
                <div>
                  <p className={cn(tw.label, "text-ring-accent/50")}>
                    {touch.label}
                  </p>
                  <p className={cn("mt-1 text-txt-muted", tw.bodySm)}>
                    {touch.detail}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="biometric-touch-visual-desktop pointer-events-none max-md:hidden md:col-span-7">
          <div className={cn("relative overflow-hidden", luxuryFrame)}>
            <div
              className="pointer-events-none absolute inset-0 z-10 bg-[linear-gradient(165deg,color-mix(in_srgb,var(--color-ring-secondary)_35%,transparent)_0%,transparent_42%,color-mix(in_srgb,var(--color-ring-secondary)_25%,transparent)_100%)]"
              aria-hidden
            />
            <div className="relative aspect-[5/4] lg:aspect-[16/11]">
              <div className="absolute inset-[-10%]">
                <Image
                  src={BIOMETRIC_TOUCH.image}
                  alt={BIOMETRIC_TOUCH.imageAlt}
                  fill
                  className="object-cover"
                  sizes="50vw"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="biometric-touch-visual relative md:hidden md:col-span-7">
          <div
            className={cn(
              "biometric-touch-frame relative overflow-hidden will-change-[clip-path,transform]",
              luxuryFrame,
            )}
          >
            <div className="relative aspect-[5/4]">
              <div className="biometric-touch-img-inner absolute inset-[-10%] will-change-transform">
                <Image
                  src={BIOMETRIC_TOUCH.image}
                  alt={BIOMETRIC_TOUCH.imageAlt}
                  fill
                  className="object-cover"
                  sizes="100vw"
                />
              </div>
              <div
                className="biometric-touch-scan pointer-events-none absolute top-0 right-0 left-0 h-px bg-ring-accent/50 will-change-transform"
                aria-hidden
              />
              <div
                className="biometric-touch-ring pointer-events-none absolute top-1/2 left-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ring-accent/30 will-change-[transform,opacity]"
                aria-hidden
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
