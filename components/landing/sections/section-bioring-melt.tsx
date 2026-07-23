"use client";

import { useRef } from "react";
import Link from "next/link";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight } from "lucide-react";
import { landingScrollTrigger } from "../landing-scroll-config";
import { useLenis } from "../lenis-context";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger);

function BioringMeltWordmark() {
  return (
    <div
      className="bioring-wordmark-wrapper flex w-full items-center justify-between font-serif text-[22vw] leading-[0.75] font-black text-[#090706] uppercase select-none"
      aria-label="BIORING"
    >
      {/* ===================== CHỮ B (Cắt ở 70%) ===================== */}
      <span className="relative flex justify-center">
        <span className="invisible">B</span>
        <span
          className="absolute inset-0 z-20"
          style={{ clipPath: "inset(-20% -20% 30% -20%)" }}
        >
          B
        </span>
        <span
          className="bioring-melt-stretch absolute inset-0 z-10 will-change-transform"
          style={{
            clipPath: "inset(70% -20% 29.5% -20%)",
            transformOrigin: "50% 70%",
          }}
          aria-hidden="true"
        >
          B
        </span>
        <span
          className="bioring-melt-bottom absolute inset-0 z-30 will-change-transform"
          style={{ clipPath: "inset(70.5% -20% -20% -20%)" }}
          aria-hidden="true"
        >
          B
        </span>
      </span>

      {/* ===================== CHỮ I (Cắt ở 50%) ===================== */}
      <span className="relative flex justify-center">
        <span className="invisible">I</span>
        <span
          className="absolute inset-0 z-20"
          style={{ clipPath: "inset(-20% -20% 50% -20%)" }}
        >
          I
        </span>
        <span
          className="bioring-melt-stretch absolute inset-0 z-10 will-change-transform"
          style={{
            clipPath: "inset(50% -20% 49.5% -20%)",
            transformOrigin: "50% 50%",
          }}
          aria-hidden="true"
        >
          I
        </span>
        <span
          className="bioring-melt-bottom absolute inset-0 z-30 will-change-transform"
          style={{ clipPath: "inset(50.5% -20% -20% -20%)" }}
          aria-hidden="true"
        >
          I
        </span>
      </span>

      {/* ===================== CHỮ O (Cắt ở 50%) ===================== */}
      <span className="relative flex justify-center">
        <span className="invisible">O</span>
        <span
          className="absolute inset-0 z-20"
          style={{ clipPath: "inset(-20% -20% 50% -20%)" }}
        >
          O
        </span>
        <span
          className="bioring-melt-stretch absolute inset-0 z-10 will-change-transform"
          style={{
            clipPath: "inset(50% -20% 49.5% -20%)",
            transformOrigin: "50% 50%",
          }}
          aria-hidden="true"
        >
          O
        </span>
        <span
          className="bioring-melt-bottom absolute inset-0 z-30 will-change-transform"
          style={{ clipPath: "inset(50.5% -20% -20% -20%)" }}
          aria-hidden="true"
        >
          O
        </span>
      </span>

      {/* Các chữ tĩnh */}
      <span>R</span>
      <span>I</span>
      <span>N</span>
      <span>G</span>
    </div>
  );
}

export function SectionBioringMelt() {
  const sectionRef = useRef<HTMLElement>(null);
  const lenis = useLenis();

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section || !lenis) return;

      const content = section.querySelector<HTMLElement>(
        ".bioring-melt-content",
      );
      const wordmarkWrapper = section.querySelector<HTMLElement>(
        ".bioring-wordmark-wrapper",
      );
      const stretchTargets = section.querySelectorAll<HTMLElement>(
        ".bioring-melt-stretch",
      );
      const bottomTargets = section.querySelectorAll<HTMLElement>(
        ".bioring-melt-bottom",
      );
      const cta = section.querySelector<HTMLElement>(".bioring-melt-cta");
      const ctaButton = section.querySelector<HTMLElement>(
        ".bioring-melt-cta-button",
      );

      if (
        !content ||
        !wordmarkWrapper ||
        !cta ||
        !ctaButton ||
        stretchTargets.length === 0 ||
        bottomTargets.length === 0
      )
        return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set([content, wordmarkWrapper, cta], { clearProps: "all" });
        gsap.set(ctaButton, { clearProps: "all" });
        gsap.set(stretchTargets, { scaleY: 1 });
        gsap.set(bottomTargets, { yPercent: 0 });
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(section, { autoAlpha: 0 });
        gsap.set(content, { autoAlpha: 1, y: 0, scale: 1 });
        gsap.set(wordmarkWrapper, { y: 0 });
        gsap.set(cta, { autoAlpha: 0, y: 0, pointerEvents: "none" });
        gsap.to(ctaButton, {
          y: -10,
          duration: 2.4,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });
        gsap.set(stretchTargets, { scaleY: 1 });
        gsap.set(bottomTargets, { yPercent: 0 });

        const SLICE_PERCENTAGE = 0.5;

        const MELT_SCALES = [450, 350, 650];

        const letterHeight =
          stretchTargets[0].offsetHeight || window.innerHeight * 0.3;
        const maxScale = Math.max(...MELT_SCALES);
        const maxMeltDistancePx =
          (maxScale - 1) * (SLICE_PERCENTAGE / 100) * letterHeight;
        const panUpDistance = gsap.utils.clamp(
          window.innerHeight * 0.32,
          window.innerHeight * 0.46,
          maxMeltDistancePx * 0.42,
        );

        const timeline = gsap.timeline({
          defaults: { ease: "power1.inOut" },
          scrollTrigger: landingScrollTrigger({
            trigger: section,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.65,
            refreshPriority: -2,
            onEnter: () => document.body.classList.add("cta-cursor-contrast"),
            onEnterBack: () =>
              document.body.classList.add("cta-cursor-contrast"),
            onLeave: () =>
              document.body.classList.remove("cta-cursor-contrast"),
            onLeaveBack: () =>
              document.body.classList.remove("cta-cursor-contrast"),
          }),
        });

        timeline
          .to(
            section,
            { autoAlpha: 1, duration: 0.24, ease: "power2.inOut" },
            0,
          )

          .to(
            wordmarkWrapper,
            {
              y: -panUpDistance,
              duration: 1.05,
              force3D: true,
            },
            0,
          )

          .to(
            cta,
            {
              autoAlpha: 1,
              pointerEvents: "auto",
              duration: 0.18,
              ease: "power2.out",
            },
            0.02,
          )

          .to(
            stretchTargets,
            {
              scaleY: (index) => MELT_SCALES[index],
              duration: 1,
              stagger: 0.1,
              force3D: true,
            },
            0.04,
          )

          .to(
            bottomTargets,
            {
              yPercent: (index) => (MELT_SCALES[index] - 1) * SLICE_PERCENTAGE,
              duration: 1,
              stagger: 0.1,
              force3D: true,
            },
            0.04,
          );

        requestAnimationFrame(() => ScrollTrigger.refresh());
      });

      return () => {
        document.body.classList.remove("cta-cursor-contrast");
        mm.revert();
      };
    },
    { scope: sectionRef, dependencies: [lenis], revertOnUpdate: true },
  );

  return (
    <section
      ref={sectionRef}
      className="section-bioring-melt relative z-40 -mt-[100svh] h-[320svh] overflow-visible"
      aria-label="BioRing wordmark"
    >
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(180deg,#fbfaf5_0%,#f6f1e8_48%,#eee7dc_100%)]"
        aria-hidden="true"
      />
      <div className="bioring-melt-cta pointer-events-none sticky top-[30svh] z-[90] ml-auto mr-[clamp(1.25rem,4vw,4.5rem)] h-0 w-fit opacity-0 max-md:top-[34svh] max-md:mr-5">
        <Link
          href="/collection"
          data-page-transition="collection"
          data-page-transition-color="#fbfaf5"
          data-page-transition-fill="#fbfaf5"
          className={cn(
            "bioring-melt-cta-button pointer-events-auto group relative grid size-[8.75rem] place-items-center rounded-full border border-[#090706]/18 bg-[#fbfaf5]/34 text-[#090706] shadow-[0_22px_70px_rgba(23,56,68,0.13),inset_0_1px_0_rgba(255,255,255,0.72)] backdrop-blur-md transition-all duration-500 hover:-translate-y-1 hover:border-[#090706]/38 hover:bg-[#fbfaf5]/52 hover:shadow-[0_28px_90px_rgba(23,56,68,0.18),inset_0_1px_0_rgba(255,255,255,0.86)] focus-visible:ring-2 focus-visible:ring-[#090706]/35 focus-visible:ring-offset-2 focus-visible:ring-offset-[#eee7dc] focus-visible:outline-none max-md:size-[7.5rem]",
          )}
          aria-label="Design Now"
        >
          <span
            className="absolute inset-[0.55rem] rounded-full border border-[#090706]/12"
            aria-hidden="true"
          />
          <svg
            data-page-transition-content
            className="absolute inset-0 size-full animate-[spin_14s_linear_infinite] p-2.5"
            viewBox="0 0 120 120"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <path
                id="designNowOrbit"
                d="M60 60 m -42 0 a 42 42 0 1 1 84 0 a 42 42 0 1 1 -84 0"
              />
            </defs>
            <text
              className="fill-[#090706] font-sans text-[8.5px] font-semibold tracking-[0.32em] uppercase"
              dominantBaseline="middle"
            >
              <textPath href="#designNowOrbit" startOffset="0%">
                Design Now / Design Now / Design Now /
              </textPath>
            </text>
          </svg>
          <span className="relative grid size-12 place-items-center rounded-full border border-[#090706]/16 bg-[#090706] text-[#fbfaf5] shadow-[0_12px_34px_rgba(9,7,6,0.18)] transition-transform duration-500 group-hover:scale-105 group-hover:rotate-45 max-md:size-10">
            <ArrowUpRight
              data-page-transition-content
              className="size-5 max-md:size-4"
              strokeWidth={1.7}
            />
          </span>
        </Link>
      </div>
      <div className="sticky top-0 z-10 h-[170svh] min-h-[170svh] overflow-visible">
        <div className="bioring-melt-content absolute inset-x-0 top-0 z-10 mx-auto flex h-svh w-full max-w-none items-end justify-center px-[2vw] pb-[0.5svh] text-[#173844] md:px-[4vw]">
          <BioringMeltWordmark />
        </div>
      </div>
    </section>
  );
}
