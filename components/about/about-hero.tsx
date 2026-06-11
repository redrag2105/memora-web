"use client";

import { useHeroAnimation } from "./use-about-animations";

export function AboutHero() {
  const { containerRef, headingRef } = useHeroAnimation();

  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-stone-50">
      {/* Subtle grain texture overlay */}
      <div className="pointer-events-none absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48ZmlsdGVyIGlkPSJhIiB4PSIwIiB5PSIwIj48ZmVUdXJidWxlbmNlIGJhc2VGcmVxdWVuY3k9Ii43NSIgc3RpdGNoVGlsZXM9InN0aXRjaCIgdHlwZT0iZnJhY3RhbE5vaXNlIi8+PC9maWx0ZXI+PHJlY3QgZmlsdGVyPSJ1cmwoI2EpIiBoZWlnaHQ9IjEwMCUiIHdpZHRoPSIxMDAlIi8+PC9zdmc+')] opacity-[0.03]" />

      {/* Main content */}
      <div className="relative z-10 mx-auto max-w-6xl px-6 py-32 lg:px-8">
        {/* Eyebrow */}
        <div className="mb-8 overflow-hidden">
          <p className="animate-fade-in-up text-sm font-medium tracking-[0.3em] text-stone-500 uppercase">
            Our Mission
          </p>
        </div>

        {/* Main heading with mask animation */}
        <div ref={containerRef} className="relative">
          <h1
            ref={headingRef}
            className="text-[clamp(2.5rem,8vw,6rem)] leading-[1.1] font-light tracking-[-0.02em] text-stone-900"
          >
            We believe in the quiet beauty of growing orchids—cultivating
            patience, precision, and wonder in every home.
          </h1>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-12 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3">
          <span className="text-xs tracking-[0.2em] text-stone-400 uppercase">
            Scroll
          </span>
          <div className="relative h-12 w-px overflow-hidden bg-stone-300">
            <div className="animate-scroll-line absolute inset-0 bg-stone-900" />
          </div>
        </div>
      </div>

      {/* Decorative line */}
      <div className="absolute right-0 bottom-0 left-0 h-px bg-stone-200" />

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
          animation: fade-in-up 0.8s ease-out 0.1s forwards;
          opacity: 0;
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
