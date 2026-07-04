"use client";

import { useRef } from "react";
import { HeroBackgroundVideo } from "./HeroBackgroundVideo";
import { useBioringScrollLock } from "../hooks/use-bioring-scroll-lock";
import { useOccupiedHeroMotion } from "../hooks/use-occupied-hero-motion";
import { HERO_TAGLINE, HERO_TITLE } from "../hero-config";

export function OccupiedHero() {
  const containerRef = useRef<HTMLElement>(null);
  const backgroundRef = useRef<HTMLDivElement>(null);
  const titleWrapRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const taglineRef = useRef<HTMLParagraphElement>(null);

  useBioringScrollLock();

  useOccupiedHeroMotion({
    containerRef,
    backgroundRef,
    titleWrapRef,
    titleRef,
    taglineRef,
  });

  return (
    <section
      ref={containerRef}
      id="section-1"
      className="relative z-20 h-screen w-full overflow-visible bg-ring-secondary text-txt-inverse"
    >
      <div
        ref={backgroundRef}
        className="absolute inset-0 z-0 overflow-hidden will-change-transform"
      >
        <HeroBackgroundVideo />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,#0C1F27_100%)] opacity-35" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-ring-secondary/70 to-transparent" />
      </div>

      <div
        className="pointer-events-none absolute inset-0 z-10 opacity-[0.03]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")",
        }}
        aria-hidden
      />

      <div className="absolute inset-0 z-20 grid grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className={`occupied-grid-line h-full ${index > 0 ? "border-l border-ring-accent/12" : ""}`}
          />
        ))}
      </div>

      <div
        ref={titleWrapRef}
        className="absolute z-50 flex flex-col items-center opacity-0 will-change-transform"
      >
        <h1
          ref={titleRef}
          id="bioring-title"
          className="bioring-hero-title flex items-center justify-center whitespace-nowrap text-txt-inverse will-change-transform"
        >
          {HERO_TITLE.split("").map((char, index) => (
            <span
              key={`${char}-${index}`}
              data-occupied-letter
              className="inline-block will-change-transform"
            >
              {char}
            </span>
          ))}
        </h1>
        <p
          ref={taglineRef}
          className="occupied-tagline bioring-label mt-6 max-w-md px-4 text-center md:mt-8"
        >
          {HERO_TAGLINE[0]}
          <br />
          {HERO_TAGLINE[1]}
        </p>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 grid h-24 grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={`bottom-${index}`}
            className={`occupied-bottom-line border-t border-ring-accent/12 ${index > 0 ? "border-l border-ring-accent/12" : ""}`}
          />
        ))}
      </div>
    </section>
  );
}
