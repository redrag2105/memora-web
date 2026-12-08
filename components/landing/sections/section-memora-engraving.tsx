"use client";

import { useId, useRef } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap-setup";
import { cn } from "@/lib/utils";
import { landingScrollTrigger, LANDING_SCRUB } from "../landing-scroll-config";
import { useLenis } from "../lenis-context";
import { MEMORA_EASE_SCROLL } from "../memora-motion";

const WORDMARK = "MEMORA";
const PHASE = {
  imprint: 0,
  engraving: 0.18,
  signature: 0.65,
  departure: 0.82,
  end: 1,
} as const;

function EngravingCta() {
  const orbitId = `memora-browse-orbit-${useId()}`;

  return (
    <Link
      href="/collection"
      data-page-transition="collection"
      data-page-transition-color="#fbfaf5"
      data-page-transition-fill="#fbfaf5"
      className={cn(
        "group relative grid size-30 place-items-center rounded-full border border-[#090706]/18 bg-[#fbfaf5]/34 text-[#090706] shadow-[0_22px_70px_rgba(23,56,68,0.13),inset_0_1px_0_rgba(255,255,255,0.72)] backdrop-blur-md md:size-35",
        "hover:border-[#090706]/38 hover:bg-[#fbfaf5]/52 hover:shadow-[0_28px_90px_rgba(23,56,68,0.18),inset_0_1px_0_rgba(255,255,255,0.86)] motion-safe:transition-[background-color,border-color,box-shadow,translate] motion-safe:duration-500 motion-safe:hover:-translate-y-1",
        "focus-visible:ring-2 focus-visible:ring-[#090706]/35 focus-visible:ring-offset-2 focus-visible:ring-offset-[#eee7dc] focus-visible:outline-none",
      )}
      aria-label="Browse rings"
    >
      <span
        className="absolute inset-[0.55rem] rounded-full border border-[#090706]/12"
        aria-hidden="true"
      />
      <svg
        data-page-transition-content
        className="absolute inset-0 size-full p-2.5 group-data-[engraving-active]/engraving:motion-safe:animate-[spin_24s_linear_infinite]"
        viewBox="0 0 120 120"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <path id={orbitId} d="M18 60a42 42 0 1 1 84 0a42 42 0 1 1-84 0" />
        </defs>
        <text
          className="fill-current font-sans text-[8.5px] font-semibold tracking-[0.28em] uppercase"
          dominantBaseline="middle"
          textAnchor="middle"
        >
          <textPath href={`#${orbitId}`} startOffset="25%">
            Browse Rings
          </textPath>
          <textPath href={`#${orbitId}`} startOffset="75%">
            Browse Rings
          </textPath>
        </text>
        <circle cx="18" cy="60" r="0.9" fill="currentColor" />
        <circle cx="102" cy="60" r="0.9" fill="currentColor" />
      </svg>
      <span className="relative grid size-10 place-items-center rounded-full border border-[#090706]/16 bg-[#090706] text-[#fbfaf5] motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105 motion-safe:group-hover:rotate-45 md:size-12">
        <ArrowUpRight
          data-page-transition-content
          className="size-4 md:size-5"
          strokeWidth={1.6}
        />
      </span>
    </Link>
  );
}

export function SectionMemoraEngraving() {
  const sectionRef = useRef<HTMLElement>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const outlineRef = useRef<HTMLSpanElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const highlightRef = useRef<HTMLSpanElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const lenis = useLenis();

  useGSAP(
    () => {
      const section = sectionRef.current;
      const fit = fitRef.current;
      const wordmark = wordmarkRef.current;
      const outline = outlineRef.current;
      const fill = fillRef.current;
      const highlight = highlightRef.current;
      const cta = ctaRef.current;
      if (
        !section ||
        !fit ||
        !wordmark ||
        !outline ||
        !fill ||
        !highlight ||
        !cta
      )
        return;

      const measureWordmark = () => {
        const targetWidth = fit.clientWidth - 1;
        const width = wordmark.getBoundingClientRect().width;
        if (
          targetWidth <= 0 ||
          width <= 0 ||
          Math.abs(width - targetWidth) < 0.25
        )
          return;

        // Fit the shaped text with its real advance widths and side bearings.
        const size = parseFloat(getComputedStyle(wordmark).fontSize);
        const fittedSize = (size * targetWidth) / width;
        wordmark.style.setProperty(
          "--engraving-font-size",
          `${fittedSize.toFixed(2)}px`,
        );
      };

      measureWordmark();
      let frame = 0;
      let disposed = false;
      let measuredSectionHeight = section.offsetHeight;
      let measuredWidth = fit.clientWidth;
      const scheduleMeasure = () => {
        if (disposed || frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          measureWordmark();
          const height = section.offsetHeight;
          const width = fit.clientWidth;
          const geometryChanged =
            height !== measuredSectionHeight || width !== measuredWidth;
          measuredSectionHeight = height;
          measuredWidth = width;
          if (
            geometryChanged &&
            section.hasAttribute("data-engraving-active")
          ) {
            ScrollTrigger.refresh();
          }
        });
      };

      const observer = new ResizeObserver(scheduleMeasure);
      observer.observe(fit);
      observer.observe(section);
      void document.fonts.ready.then(scheduleMeasure);
      document.fonts.addEventListener("loadingdone", scheduleMeasure);

      const mm = gsap.matchMedia();
      if (
        lenis &&
        CSS.supports("mask-image", "linear-gradient(black, transparent)")
      ) {
        mm.add("(prefers-reduced-motion: no-preference)", () => {
          const syncCursor = ({ isActive }: ScrollTrigger) => {
            document.body.classList.toggle("cta-cursor-contrast", isActive);
          };

          gsap.set(section, { autoAlpha: 0 });
          gsap.set(outline, { opacity: 0 });
          gsap.set(fill, { maskPosition: "100% 50%" });
          gsap.set(highlight, { backgroundPosition: "100% 50%" });
          gsap.set(cta, { autoAlpha: 0, y: 10 });
          section.dataset.engravingActive = "";
          measuredSectionHeight = section.offsetHeight;

          const timeline = gsap.timeline({
            defaults: { ease: MEMORA_EASE_SCROLL },
            scrollTrigger: landingScrollTrigger({
              trigger: section,
              start: "top top",
              // The scene releases at Departure and the footer enters by the end.
              end: "bottom 76%",
              scrub: LANDING_SCRUB.tight,
              refreshPriority: -2,
              onRefreshInit: measureWordmark,
              onToggle: syncCursor,
              onRefresh: syncCursor,
            }),
          });

          Object.entries(PHASE).forEach(([phase, time]) =>
            timeline.addLabel(phase, time),
          );
          timeline
            .to(section, { autoAlpha: 1, duration: PHASE.engraving }, "imprint")
            .to(outline, { opacity: 1, duration: PHASE.engraving }, "imprint")
            .fromTo(
              wordmark,
              { y: () => gsap.utils.clamp(12, 28, window.innerHeight * 0.025) },
              { y: 0, duration: PHASE.engraving },
              "imprint",
            )
            .to(
              fill,
              {
                maskPosition: "0% 50%",
                duration: PHASE.signature - PHASE.engraving,
              },
              "engraving",
            )
            .to(cta, { autoAlpha: 1, y: 0, duration: 0.13 }, "signature-=0.06")
            .to(outline, { opacity: 0, duration: 0.05 }, "signature")
            .to(
              highlight,
              {
                backgroundPosition: "0% 50%",
                duration: PHASE.departure - PHASE.signature,
              },
              "signature",
            )
            .to(
              wordmark,
              {
                y: () => -gsap.utils.clamp(14, 30, window.innerHeight * 0.028),
                duration: PHASE.end - PHASE.departure,
              },
              "departure",
            );

          scheduleMeasure();
          return () => {
            section.removeAttribute("data-engraving-active");
            document.body.classList.remove("cta-cursor-contrast");
          };
        });
      }

      return () => {
        disposed = true;
        cancelAnimationFrame(frame);
        observer.disconnect();
        document.fonts.removeEventListener("loadingdone", scheduleMeasure);
        mm.revert();
      };
    },
    { scope: sectionRef, dependencies: [lenis], revertOnUpdate: true },
  );

  return (
    <section
      ref={sectionRef}
      className="section-memora-engraving group/engraving relative z-40 data-[engraving-active]:-mt-[100svh] data-[engraving-active]:h-[210svh]"
      aria-label="Memory Engraving"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#fbfaf5_0%,#f6f1e8_48%,#eee7dc_100%)]"
        aria-hidden="true"
      />
      <div className="relative flex flex-col justify-center gap-[clamp(1.75rem,6svh,4.5rem)] px-[3.5vw] py-14 group-data-[engraving-active]/engraving:sticky group-data-[engraving-active]/engraving:top-0 group-data-[engraving-active]/engraving:h-svh group-data-[engraving-active]/engraving:pt-[clamp(4rem,14svh,10rem)] group-data-[engraving-active]/engraving:pb-[clamp(2rem,10svh,6rem)] md:px-[4vw] [body:has([data-ai-chat-root])_&]:pr-[max(3rem,4vw)]">
        <div ref={fitRef} className="flex justify-center">
          <div
            ref={wordmarkRef}
            role="img"
            aria-label={WORDMARK}
            className="memora-engraving-wordmark relative w-max shrink-0 font-serif text-[length:min(var(--engraving-font-size,19vw),48svh)] leading-[0.9] font-bold tracking-[-0.01em] whitespace-nowrap text-[#090706] select-none [font-kerning:normal]"
          >
            <span
              ref={outlineRef}
              className="invisible block px-[0.025em] text-transparent [-webkit-text-stroke:clamp(0.8px,0.005em,1.35px)_#9c8268] group-data-[engraving-active]/engraving:visible"
              aria-hidden="true"
            >
              {WORDMARK}
            </span>
            <span
              ref={fillRef}
              className="absolute inset-0 block px-[0.025em] group-data-[engraving-active]/engraving:mask-[linear-gradient(94deg,black_47.5%,transparent_50%)] group-data-[engraving-active]/engraving:mask-size-[240%_100%] group-data-[engraving-active]/engraving:mask-no-repeat"
              aria-hidden="true"
            >
              {WORDMARK}
            </span>
            <span
              ref={highlightRef}
              className="absolute inset-0 hidden bg-[linear-gradient(104deg,transparent_45%,rgb(190_151_108_/_0.16)_50%,transparent_55%)] bg-size-[250%_100%] bg-clip-text bg-no-repeat px-[0.025em] text-transparent group-data-[engraving-active]/engraving:block"
              aria-hidden="true"
            >
              {WORDMARK}
            </span>
          </div>
        </div>
        <div ref={ctaRef} className="relative ml-auto w-fit">
          <EngravingCta />
        </div>
      </div>
    </section>
  );
}
