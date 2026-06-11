"use client";

import { useMarqueeAnimation } from "./use-about-animations";

const brandValues = [
  "Sustainable",
  "Organic",
  "Precision",
  "Elegance",
  "Innovation",
  "Patience",
  "Harmony",
  "Growth",
];

export function AboutMarquee() {
  const { containerRef, trackRef } = useMarqueeAnimation();

  // Double the items for seamless loop
  const items = [...brandValues, ...brandValues];

  return (
    <section
      ref={containerRef}
      className="relative overflow-hidden bg-stone-900 py-16"
    >
      {/* Top border accent */}
      <div className="absolute top-0 right-0 left-0 h-px bg-linear-to-r from-transparent via-emerald-500/50 to-transparent" />

      {/* Marquee track */}
      <div
        ref={trackRef}
        className="flex items-center whitespace-nowrap"
        style={{ width: "200%" }}
      >
        {items.map((value, index) => (
          <div key={index} className="flex items-center px-8 lg:px-12">
            <span className="text-2xl font-light tracking-wide text-white/90 lg:text-4xl">
              {value}
            </span>
            <span className="ml-8 text-xl text-emerald-500 lg:ml-12">•</span>
          </div>
        ))}
      </div>

      {/* Gradient fade edges */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-linear-to-r from-stone-900 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-linear-to-l from-stone-900 to-transparent" />

      {/* Bottom border accent */}
      <div className="absolute right-0 bottom-0 left-0 h-px bg-linear-to-r from-transparent via-emerald-500/50 to-transparent" />
    </section>
  );
}
