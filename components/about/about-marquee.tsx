"use client";

import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

import { useMarqueeAnimation } from "./use-about-animations";

const brandValues = [
  "Craft",
  "Memory",
  "Biometrics",
  "Elegance",
  "Privacy",
  "Gold",
  "Atelier",
  "Forever",
];

export function AboutMarquee() {
  const { containerRef, trackRef } = useMarqueeAnimation();

  const items = [...brandValues, ...brandValues];

  return (
    <section
      ref={containerRef}
      className={cn(tw.surfaceDark, "relative overflow-hidden py-16")}
    >
      <div className="absolute top-0 right-0 left-0 h-px bg-gradient-to-r from-transparent via-ring-accent/50 to-transparent" />

      <div
        ref={trackRef}
        className="flex items-center whitespace-nowrap"
        style={{ width: "200%" }}
      >
        {items.map((value, index) => (
          <div key={index} className="flex items-center px-8 lg:px-12">
            <span className="font-serif text-2xl font-light tracking-wide text-txt-inverse/90 lg:text-4xl">
              {value}
            </span>
            <span className="ml-8 text-xl text-ring-accent lg:ml-12">·</span>
          </div>
        ))}
      </div>

      <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-ring-secondary to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-ring-secondary to-transparent" />

      <div className="absolute right-0 bottom-0 left-0 h-px bg-gradient-to-r from-transparent via-ring-accent/50 to-transparent" />
    </section>
  );
}
