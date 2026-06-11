"use client";

import { useEffect, useRef } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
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
    // Initialize Lenis smooth scroll
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 2,
    });

    lenisRef.current = lenis;

    // Connect Lenis to GSAP ScrollTrigger
    lenis.on("scroll", ScrollTrigger.update);

    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });

    gsap.ticker.lagSmoothing(0);

    // Cleanup
    return () => {
      lenis.destroy();
      gsap.ticker.remove((time) => {
        lenis.raf(time * 1000);
      });
    };
  }, []);

  return (
    <main className="relative bg-white">
      {/* Hero - Typography-focused mission statement */}
      <AboutHero />

      {/* Story - Side-by-side with pinned image */}
      <AboutStory />

      {/* Marquee - Brand values infinite scroll */}
      <AboutMarquee />

      {/* Stats - Animated counters */}
      <AboutStats />

      {/* Team - Parallax image reveals */}
      <AboutTeam />

      {/* Process - Step-by-step reveal */}
      <AboutProcess />

      {/* CTA Section */}
      <section className="bg-stone-50 py-32">
        <div className="mx-auto max-w-4xl px-6 text-center lg:px-8">
          <h2 className="text-4xl leading-tight font-light text-stone-900 lg:text-5xl">
            Ready to start your
            <br />
            orchid journey?
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-stone-600">
            Join thousands of growers who have discovered the joy of cultivating
            beautiful orchids with precision technology.
          </p>
          <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
            <a
              href="/shop"
              className="inline-flex items-center justify-center rounded-full bg-emerald-600 px-8 py-4 font-medium text-white transition-colors duration-300 hover:bg-emerald-700"
            >
              Explore Our Kits
            </a>
            <a
              href="/experts"
              className="inline-flex items-center justify-center rounded-full border border-stone-300 bg-white px-8 py-4 font-medium text-stone-900 transition-colors duration-300 hover:border-stone-400"
            >
              Meet Our Experts
            </a>
          </div>
        </div>
      </section>

      {/* Footer spacer */}
      <div className="h-px bg-stone-200" />
    </main>
  );
}
