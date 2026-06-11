"use client";

import Image from "next/image";
import Link from "next/link";
import { MagneticButton } from "./magnetic-button";
import { Sparkles } from "lucide-react";

export function ShopHero() {
  const scrollToProducts = () => {
    const productsSection = document.querySelector(".product-card");
    if (productsSection) {
      productsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 pt-8 pb-12">
      {/* Background Image with Scale Animation */}
      <div className="hero-bg-image absolute inset-0 -z-20">
        <Image
          src="https://images.unsplash.com/photo-1585664811087-47f65abbad64?w=1920"
          alt="Orchid Background"
          fill
          className="object-cover opacity-15"
          priority
        />
        <div className="absolute inset-0 bg-linear-to-b from-paper via-paper/80 to-paper" />
      </div>

      {/* Decorative Elements */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 -right-40 h-175 w-175 rounded-full bg-orchid-main/5 blur-3xl" />
        <div className="absolute -bottom-60 -left-40 h-150 w-150 rounded-full bg-clay/10 blur-3xl" />
        <div className="absolute top-1/3 left-1/4 h-3 w-3 animate-pulse rounded-full bg-orchid-main/60" />
        <div
          className="absolute top-1/4 right-1/3 h-2 w-2 animate-pulse rounded-full bg-clay/80"
          style={{ animationDelay: "1s" }}
        />
        <div
          className="absolute right-1/4 bottom-1/3 h-4 w-4 animate-pulse rounded-full bg-orchid-deep/40"
          style={{ animationDelay: "0.5s" }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10 mx-auto max-w-6xl text-center">
        {/* Badge */}
        <div className="hero-subtitle mb-8 inline-flex items-center gap-3 rounded-full border border-orchid-main/20 bg-white/80 px-6 py-3 shadow-lg backdrop-blur-sm">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orchid-main opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-orchid-main" />
          </span>
          <span className="text-sm font-semibold tracking-wider text-orchid-deep">
            PREMIUM ORCHID CULTIVATION SYSTEMS
          </span>
        </div>

        {/* Main Title with SplitText Animation */}
        <h1
          className="hero-title-split mb-8 font-serif text-6xl leading-[0.95] font-bold tracking-tight text-[#4a795f] md:text-8xl lg:text-9xl"
          style={{ visibility: "hidden" }}
        >
          Cultivate
          <br />
          <span className="text-orchid-main italic">Excellence.</span>
        </h1>

        {/* Subtitle */}
        <p className="hero-subtitle mx-auto mb-12 max-w-2xl text-xl leading-relaxed font-medium text-ink-light md:text-2xl">
          Professional-grade cultivation kits engineered for the modern orchid
          enthusiast. Where technology meets nature.
        </p>

        {/* CTA Buttons - hidden initially, animated by GSAP */}
        <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
          <MagneticButton
            variant="primary"
            size="lg"
            className="hero-cta"
            style={{ visibility: "hidden" }}
            onClick={scrollToProducts}
          >
            Explore Kits
          </MagneticButton>
          <Link href="/shop/immersive">
            <MagneticButton
              variant="outline"
              size="lg"
              showIcon={false}
              className="hero-cta group"
              style={{ visibility: "hidden" }}
            >
              <Sparkles className="mr-2 h-4 w-4 transition-transform group-hover:rotate-12" />
              3D Experience
            </MagneticButton>
          </Link>
        </div>
      </div>

      {/* Scroll Indicator */}
      <div className="hero-subtitle absolute bottom-10 left-1/2 -translate-x-1/2">
        <div className="flex flex-col items-center gap-3">
          <span className="text-xs font-medium tracking-widest text-ink-light uppercase">
            Scroll to Discover
          </span>
          <div className="relative h-12 w-6 rounded-full border-2 border-ink/20">
            <div className="absolute top-2 left-1/2 h-2 w-1 -translate-x-1/2 animate-bounce rounded-full bg-orchid-main" />
          </div>
        </div>
      </div>
    </section>
  );
}
