"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { AlertCircle, RefreshCw } from "lucide-react";

export function ProductGridError() {
  const router = useRouter();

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

        <div className="flex flex-col items-center justify-center py-16 bg-white/50 rounded-3xl border border-rose-200 shadow-sm max-w-2xl mx-auto">
          <AlertCircle className="h-12 w-12 text-rose-500 mb-4" />
          <h3 className="text-xl font-bold text-ink-dark mb-2">Notice: System Diagnostics</h3>
          <p className="text-ink-light text-center px-8 mb-6">
            We are currently running maintenance on our inventory system to serve you better.
            The product list is temporarily unavailable.
          </p>
          <Button 
            className="bg-orchid-main hover:bg-orchid-deep text-white"
            onClick={() => router.refresh()}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try again
          </Button>
        </div>
      </div>
    </section>
  );
}