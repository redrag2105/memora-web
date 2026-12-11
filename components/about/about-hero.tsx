"use client";

import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

import { useHeroAnimation } from "./use-about-animations";

export function AboutHero() {
  const { containerRef, headingRef } = useHeroAnimation();

  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ring-background pt-20">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        aria-hidden
      />

      <div className="relative z-10 mx-auto max-w-6xl px-6 py-32 lg:px-8">
        <div className="mb-8 overflow-hidden">
          <p
            className={cn(tw.label, "animate-fade-in-up text-ring-primary/50")}
          >
            Our mission
          </p>
        </div>

        <div ref={containerRef} className="relative">
          <h1
            ref={headingRef}
            className="font-serif text-[clamp(2.5rem,7vw,5.5rem)] leading-[1.08] font-medium tracking-[-0.03em] text-ring-primary"
          >
            We believe memory belongs in gold — crafted once, shared only with
            those you choose.
          </h1>
        </div>

        <div className="absolute bottom-12 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3">
          <span className={cn(tw.label, "text-ring-primary/40")}>Scroll</span>
          <div className="relative h-12 w-px overflow-hidden bg-ring-primary/15">
            <div className="animate-scroll-line absolute inset-0 bg-ring-accent" />
          </div>
        </div>
      </div>

      <div className="absolute right-0 bottom-0 left-0 h-px bg-ring-primary/10" />

      <style jsx>{`
        @keyframes fade-in-up {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .animate-fade-in-up {
          animation: fade-in-up 0.8s ease-out 0.1s both;
        }

        :global([data-route-covered]) .animate-fade-in-up {
          animation: none;
        }

        @media (prefers-reduced-motion: reduce) {
          .animate-fade-in-up {
            animation: none;
          }
        }

        @keyframes scroll-line {
          0% {
            transform: translateY(-100%);
          }
          50% {
            transform: translateY(0%);
          }
          100% {
            transform: translateY(100%);
          }
        }

        .animate-scroll-line {
          animation: scroll-line 1.5s ease-in-out infinite;
        }
      `}</style>
    </section>
  );
}
