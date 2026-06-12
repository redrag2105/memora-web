"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function HeroSection() {
  return (
    <section className="bioring-hero-section relative flex h-screen flex-col items-center justify-center px-6 text-center">
      <div className="max-w-5xl space-y-8 rounded-[3rem] border border-white/20 bg-bioring-ivory/30 p-12 shadow-xl backdrop-blur-md">
        <h1 className="reveal-text text-6xl leading-[0.9] font-bold tracking-tight text-bioring-ink md:text-[8rem]">
          Your Voice. <br />
          Your Fingerprint. <br />
          <span className="font-serif text-bioring-gold italic">Your Story.</span>
        </h1>
        <div className="fade-in-up">
          <p className="mx-auto max-w-lg font-sans text-xl leading-relaxed font-medium text-bioring-muted md:text-2xl">
            Transform memories into personalized rings powered by AI and
            biometric craftsmanship.
          </p>
          <div className="flex flex-col items-center justify-center gap-4 pt-8 sm:flex-row">
            <Link
              href="/shop"
              className="group flex cursor-pointer items-center gap-2 rounded-full bg-bioring-ink px-10 py-4 text-lg font-semibold text-bioring-ivory transition-all duration-300 hover:bg-bioring-gold-deep hover:shadow-lg"
            >
              Start Designing
              <ArrowRight
                size={20}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </Link>
            <Link
              href="/shop"
              className="flex cursor-pointer items-center gap-2 rounded-full border border-bioring-ink/10 bg-white/40 px-10 py-4 text-lg font-semibold text-bioring-ink backdrop-blur-sm transition-all duration-300 hover:border-bioring-gold/30 hover:bg-white/70"
            >
              Explore Collection
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
