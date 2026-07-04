"use client";

import Image from "next/image";
import Link from "next/link";
import { MagneticButton } from "./magnetic-button";
import { Sparkles } from "lucide-react";
import { scrollToElement } from "@/components/landing/lenis-scroll-bridge";

export function ShopHero() {
  const scrollToProducts = () => {
    scrollToElement("#shop-collection", 88);
  };

  return (
    <section className="shop-hero relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 pt-20">
      <div className="hero-bg-image absolute inset-0 -z-20 will-change-transform">
        <Image
          src="/image/Gold_ring_fingerprint_engraving_202606231943.jpeg"
          alt="BioRing gold fingerprint ring"
          fill
          className="object-cover opacity-[0.22] saturate-[0.85]"
          priority
        />
        <div className="shop-hero-overlay absolute inset-0" />
      </div>

      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 -right-40 h-175 w-175 rounded-full bg-ring-accent/10 blur-3xl" />
        <div className="absolute -bottom-60 -left-40 h-150 w-150 rounded-full bg-ring-primary/6 blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl text-center">
        <div className="hero-subtitle mb-8 inline-flex items-center gap-3 rounded-full border border-ring-accent/25 bg-white/90 px-6 py-3 shadow-sm backdrop-blur-md">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ring-accent opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-ring-accent" />
          </span>
          <span className="bioring-label shop-section-label text-shop-body">
            Personalized rings · O2O atelier
          </span>
        </div>

        <h1
          className="hero-title-split mb-8 font-serif text-6xl leading-[0.95] font-medium tracking-[-0.03em] text-ring-primary md:text-8xl lg:text-[5.5rem] xl:text-8xl"
          style={{ visibility: "hidden" }}
        >
          Wear your
          <br />
          <span className="bioring-title-accent italic">story.</span>
        </h1>

        <p className="hero-subtitle mx-auto mb-12 max-w-2xl text-lg leading-relaxed text-shop-body md:text-xl">
          Design online, complete biometrics at the atelier, and receive a ring
          engraved with voice, heartbeat, and fingerprint — plus a private memory
          card.
        </p>

        <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
          <MagneticButton
            variant="primary"
            size="lg"
            className="hero-cta"
            style={{ visibility: "hidden" }}
            onClick={scrollToProducts}
          >
            Explore collection
          </MagneticButton>
          <Link href="/shop/immersive">
            <MagneticButton
              variant="outline"
              size="lg"
              showIcon={false}
              className="hero-cta group"
              style={{ visibility: "hidden" }}
            >
              <Sparkles className="mr-2 h-4 w-4 transition-transform duration-300 group-hover:rotate-12" />
              Immersive gallery
            </MagneticButton>
          </Link>
        </div>
      </div>

      <div className="hero-subtitle absolute bottom-10 left-1/2 -translate-x-1/2">
        <div className="flex flex-col items-center gap-3">
          <span className="bioring-label shop-section-label">Scroll to discover</span>
          <div className="relative h-12 w-6 rounded-full border-2 border-ring-primary/12">
            <div className="absolute top-2 left-1/2 h-2 w-1 -translate-x-1/2 animate-bounce rounded-full bg-ring-accent" />
          </div>
        </div>
      </div>
    </section>
  );
}
