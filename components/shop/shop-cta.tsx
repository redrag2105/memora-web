"use client";

import Link from "next/link";
import { MagneticButton } from "./magnetic-button";
import { ArrowRight } from "lucide-react";
import { scrollToElement } from "@/components/landing/lenis-scroll-bridge";

export function ShopCTA() {
  const scrollToProducts = () => {
    scrollToElement("#shop-collection", 88);
  };

  return (
    <section className="shop-cta bioring-surface-dark relative overflow-hidden bioring-section-padding px-6">
      <div className="bioring-luxury-grain" aria-hidden />
      <div className="cta-bg-element pointer-events-none absolute inset-0 -z-10">
        <div className="absolute top-1/2 left-1/2 h-[700px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ring-accent/12 blur-3xl" />
      </div>

      <div className="relative z-10 bioring-container mx-auto max-w-4xl text-center">
        <div className="shop-fade-up mb-8 inline-flex items-center gap-2 rounded-full border border-ring-accent/25 bg-ring-accent/12 px-5 py-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-ring-accent" />
          <span className="bioring-label text-ring-accent">Begin your design</span>
        </div>

        <h2 className="section-heading-split bioring-section-title mb-8 text-txt-inverse">
          Ready to craft
          <br />
          <span className="bioring-title-accent italic">something eternal?</span>
        </h2>

        <p className="shop-fade-up mx-auto mb-12 max-w-2xl bioring-body-lg text-shop-on-dark-body">
          Start in Ring Studio, visit an atelier for biometrics, and receive a
          ring with a private memory card.
        </p>

        <div className="shop-fade-up flex flex-col items-center justify-center gap-4 sm:flex-row">
          <MagneticButton variant="primary" size="lg" onClick={scrollToProducts}>
            Shop collection
          </MagneticButton>
          <Link href="/#atelier">
            <MagneticButton variant="outline" size="lg" showIcon={false}>
              <span className="flex items-center gap-2">
                Find an atelier
                <ArrowRight size={18} />
              </span>
            </MagneticButton>
          </Link>
        </div>

        <p className="shop-fade-up mt-12 bioring-label text-shop-on-dark-muted">
          Complimentary sizing consult · Insured shipping · 30-day returns on
          unworn pieces
        </p>
      </div>
    </section>
  );
}
