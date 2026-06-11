"use client";

import { Loader2 } from "lucide-react";

export function ProductGridLoading() {
  return (
    <section className="relative px-6 py-26">
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-1/4 right-0 h-125 w-125 rounded-full bg-orchid-main/3 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-100 w-100 rounded-full bg-clay/5 blur-3xl" />
      </div>

      <div className="container mx-auto max-w-7xl">
        <div className="mb-20 text-center">
          <span className="shop-fade-up mb-4 inline-block text-sm font-semibold tracking-widest text-orchid-deep uppercase">
            Cultivation Essentials
          </span>
          <h2 className="section-heading-split mb-6 font-serif text-5xl font-bold text-[#4a795f] md:text-7xl">
            Premium Orchid Kits
          </h2>
          <p className="shop-fade-up mx-auto max-w-2xl text-lg text-ink-light">
            Curated collections designed by master growers. Each kit is precision-engineered for optimal orchid health and stunning blooms.
          </p>
        </div>

        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="h-12 w-12 animate-spin text-orchid-main mb-4" />
          <p className="text-ink-light text-lg">Fetching latest inventory...</p>
        </div>
      </div>
    </section>
  );
}