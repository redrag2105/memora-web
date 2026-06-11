"use client";

import { useStatsAnimation } from "./use-about-animations";

const stats = [
  { value: 50000, suffix: "+", label: "Happy Growers" },
  { value: 40, suffix: "", label: "Countries" },
  { value: 98, suffix: "%", label: "Success Rate" },
  { value: 15, suffix: "", label: "Expert Partners" },
];

export function AboutStats() {
  const { containerRef } = useStatsAnimation();

  return (
    <section className="bg-emerald-950 py-24">
      <div ref={containerRef} className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-12 lg:grid-cols-4 lg:gap-8">
          {stats.map((stat, index) => (
            <div key={index} className="stat-item text-center lg:text-left">
              <div className="flex items-baseline justify-center gap-1 lg:justify-start">
                <span
                  className="stat-number text-5xl font-light text-white lg:text-6xl"
                  data-value={stat.value}
                >
                  0
                </span>
                <span className="text-3xl font-light text-emerald-400 lg:text-4xl">
                  {stat.suffix}
                </span>
              </div>
              <p className="mt-3 text-sm tracking-wider text-white/60 uppercase">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
