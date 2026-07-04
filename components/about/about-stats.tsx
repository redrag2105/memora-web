"use client";

import { useStatsAnimation } from "./use-about-animations";

const stats = [
  { value: 12, suffix: "K+", label: "Designs created" },
  { value: 8, suffix: "", label: "Ateliers" },
  { value: 40, suffix: "K+", label: "Memories secured" },
  { value: 14, suffix: "", label: "Master goldsmiths" },
];

export function AboutStats() {
  const { containerRef } = useStatsAnimation();

  return (
    <section className="bioring-surface-dark relative py-24">
      <div className="bioring-luxury-grain" aria-hidden />
      <div ref={containerRef} className="bioring-container">
        <div className="grid grid-cols-2 gap-12 lg:grid-cols-4 lg:gap-8">
          {stats.map((stat, index) => (
            <div key={index} className="stat-item text-center lg:text-left">
              <div className="flex items-baseline justify-center gap-1 lg:justify-start">
                <span
                  className="stat-number font-serif text-5xl font-light text-txt-inverse lg:text-6xl"
                  data-value={stat.value}
                >
                  0
                </span>
                <span className="font-serif text-3xl font-light text-ring-accent lg:text-4xl">
                  {stat.suffix}
                </span>
              </div>
              <p className="mt-3 bioring-label text-txt-muted">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
