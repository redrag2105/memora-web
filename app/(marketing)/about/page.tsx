"use client";

import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { Navbar } from "@/components/ui/navbar";
import { SiteFooter } from "@/components/ui/site-footer";
import {
  AboutHero,
  AboutStory,
  AboutMarquee,
  AboutTeam,
  AboutProcess,
  AboutStats,
} from "@/components/about";

gsap.registerPlugin(ScrollTrigger);

export default function AboutPage() {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenisRef.current = lenis;
    lenis.on("scroll", ScrollTrigger.update);

    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);

    return () => {
      lenis.destroy();
    };
  }, []);

  return (
    <main className="relative bg-ring-background">
      <Navbar />
      <AboutHero />
      <AboutStory />
      <AboutMarquee />
      <AboutStats />
      <AboutTeam />
      <AboutProcess />

      <section className="bioring-surface-dark relative bioring-section-padding">
        <div className="bioring-luxury-grain" aria-hidden />
        <div className="bioring-container mx-auto max-w-4xl text-center">
          <h2 className="bioring-section-title text-txt-inverse">
            Ready to design your ring?
          </h2>
          <p className="mx-auto mt-6 max-w-2xl bioring-body-lg text-txt-muted">
            Start in Ring Studio or visit an atelier for the full biometric
            experience.
          </p>
          <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
            <Link href="/shop" className="promo-btn-primary inline-flex px-10 py-4">
              Explore collection
            </Link>
            <Link href="/#atelier" className="promo-btn-outline inline-flex px-10 py-4">
              Find an atelier
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
