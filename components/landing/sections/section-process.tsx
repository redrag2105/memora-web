"use client";

import Image from "next/image";
import { useRef } from "react";
import { useStorefrontMode } from "@/components/shared/storefront-mode-provider";
import { PROMO_JOURNEY, PROMO_STEPS } from "../promo-content";
import { useSectionProcessAnimations } from "../use-section-process-animations";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

const STORY_NOTES = [
  "A sketch becomes a configured cart item.",
  "Hands and biometric traces enter the atelier.",
  "Metal, stone, and memory are shaped together.",
  "The ring leaves with a secret only one person can open.",
] as const;

const STORY_COORDS = ["12.04N", "21.07E", "44.18N", "88.03E"] as const;
const STORY_ROUTE_POINTS = [
  [166, 175],
  [483, 165],
  [262, 345],
  [506, 335],
] as const;
const STORY_ROUTE_PATH =
  "M166 175 C282 96 390 96 483 165 C390 218 322 260 262 345 C344 405 432 396 506 335";

export function SectionProcess() {
  const { production } = useStorefrontMode();
  const steps = production ? [
    { ...PROMO_STEPS[0], title: "Explore the collection", body: "Browse ring designs and see the available metals, sizes and personalization options." },
    { ...PROMO_STEPS[1], title: "Prepare the engraving", body: "For personalized rings, Fingerprint uses a capture at the atelier and SoundWave uses a recording." },
    PROMO_STEPS[2],
    { ...PROMO_STEPS[3], body: "Eligible rings can include a private Memory linked to a QR card." },
  ] : PROMO_STEPS;
  const sectionRef = useRef<HTMLElement>(null);
  useSectionProcessAnimations(sectionRef);

  return (
    <section
      ref={sectionRef}
      id="journey"
      className={cn(
        "section-process relative z-10 w-full overflow-clip lg:h-[320svh]",
        tw.surfaceDark,
      )}
      aria-label="Memora storytelling process"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 h-40 bg-linear-to-b from-black/45 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-52 bg-linear-to-t from-black/48 to-transparent" />

      <div className="process-story-pin relative w-full overflow-hidden bg-[radial-gradient(circle_at_18%_28%,rgba(201,173,122,0.16),transparent_23%),radial-gradient(circle_at_82%_60%,rgba(125,191,196,0.12),transparent_29%),linear-gradient(135deg,#041015_0%,#10202a_43%,#050606_100%)] lg:sticky lg:top-0 lg:h-svh lg:min-h-svh">
        <div className="pointer-events-none absolute inset-0 [background-image:linear-gradient(to_right,rgba(250,248,245,0.12)_1px,transparent_1px),linear-gradient(to_bottom,rgba(250,248,245,0.08)_1px,transparent_1px)] [background-size:72px_72px] opacity-[0.18]" />
        <div className="story-scanline pointer-events-none absolute top-[18%] left-0 z-10 h-px w-full origin-left bg-linear-to-r from-transparent via-ring-accent-soft/45 to-transparent" />
        <div className="story-orbit pointer-events-none absolute top-[10%] -right-40 h-[42rem] w-[42rem] rounded-full border border-ring-accent/12" />
        <div className="story-orbit pointer-events-none absolute bottom-[6%] -left-44 h-[28rem] w-[28rem] rounded-full border border-cyan-100/10" />

        <div className="relative z-20 mx-auto grid w-full max-w-[94rem] grid-cols-1 gap-10 px-[clamp(1.25rem,5vw,4.5rem)] py-[clamp(5.5rem,8vw,7rem)] lg:h-svh lg:grid-cols-[minmax(23rem,0.78fr)_minmax(0,1.22fr)] lg:items-center lg:gap-[clamp(3rem,6vw,6.5rem)]">
          <div className="story-copy relative z-20 min-w-0 lg:pl-[clamp(0rem,1.6vw,1.25rem)]">
            <header className="promo-journey-head promo-section-head max-w-[35rem]">
              <p
                className={cn(
                  "promo-head-label mb-5 inline-flex items-center gap-4 text-ring-accent-soft/70 before:block before:h-px before:w-12 before:bg-linear-to-r before:from-transparent before:to-ring-accent-soft/60",
                  tw.label,
                )}
              >
                {PROMO_JOURNEY.label}
              </p>
              <h2 className="promo-head-title max-w-[11ch] font-serif text-[clamp(2.9rem,5.8vw,6rem)] leading-[0.9] font-medium tracking-normal text-txt-inverse">
                A ring told in{" "}
                <em className="font-normal text-ring-accent-soft italic">
                  four scenes
                </em>
              </h2>
            </header>

            <div className="story-copy-window relative mt-8 max-w-[min(38rem,calc(100vw-2.5rem))] space-y-12 lg:mt-12 lg:min-h-[25rem] lg:space-y-0 lg:border-l lg:border-txt-inverse/10 lg:pl-8">
              {steps.map((step, index) => (
                <article
                  key={step.id}
                  className="story-chapter relative w-full will-change-[transform,opacity] lg:absolute lg:top-0 lg:left-0"
                >
                  <div className="mb-6 flex items-center gap-4">
                    <span className={cn(tw.label, "text-ring-accent-soft/62")}>
                      Scene {step.id}
                    </span>
                    <span className="h-px flex-1 bg-linear-to-r from-ring-accent-soft/34 via-txt-inverse/12 to-transparent" />
                  </div>

                  <h3 className="max-w-[12ch] font-serif text-[clamp(2rem,3.35vw,3.45rem)] leading-[0.98] font-normal tracking-normal text-txt-inverse">
                    {step.title}
                  </h3>
                  <figure className="story-mobile-card relative mt-6 aspect-[4/3] w-full overflow-hidden border border-txt-inverse/12 bg-ring-secondary/70 shadow-[0_24px_60px_rgba(0,0,0,0.32)] lg:hidden">
                    <Image
                      src={step.image}
                      alt=""
                      fill
                      sizes="(max-width: 1023px) calc(100vw - 2.5rem)"
                      className="story-mobile-card-image object-cover"
                      priority={index === 0}
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-black/58 via-black/8 to-white/8" />
                    <figcaption className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-4">
                      <span className="font-serif text-[clamp(1.55rem,12vw,3rem)] leading-none text-txt-inverse">
                        {step.id}
                      </span>
                      <span
                        className={cn(
                          tw.label,
                          "max-w-[10rem] text-right text-txt-inverse/64",
                        )}
                      >
                        {step.title}
                      </span>
                    </figcaption>
                  </figure>
                  <p className="mt-5 max-w-[30rem] font-sans text-[0.98rem] leading-[1.82] font-light text-txt-inverse/68 md:text-[1.04rem]">
                    {step.body}
                  </p>
                  <p className="mt-7 max-w-[27rem] border-l border-ring-accent-soft/28 pl-5 font-serif text-[clamp(1.28rem,2vw,1.76rem)] leading-[1.18] font-light text-ring-accent-soft/84">
                    {production && index === 0 ? "Find the ring that feels right." : STORY_NOTES[index]}
                  </p>
                </article>
              ))}
            </div>

            <div className="story-progress mt-8 hidden max-w-[28rem] items-center gap-3 lg:flex">
              {steps.map((step, index) => (
                <span
                  key={step.id}
                  className="story-progress-segment h-px flex-1 origin-left bg-txt-inverse/16"
                  aria-label={`Story progress ${index + 1}`}
                />
              ))}
            </div>
          </div>

          <div className="story-stage relative hidden min-h-[38rem] w-full min-w-0 overflow-visible lg:block lg:min-h-[44rem]">
            <div className="story-stage-frame absolute inset-x-[3%] top-[7%] bottom-[7%] z-0 overflow-hidden border border-txt-inverse/12 bg-black/18 shadow-[0_34px_90px_rgba(0,0,0,0.32)] backdrop-blur-sm">
              <div className="story-backdrop absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(250,248,245,0.12),transparent_35%),linear-gradient(180deg,rgba(255,255,255,0.08),transparent_42%)]" />
              <div className="absolute inset-x-7 top-6 flex items-center justify-between border-b border-txt-inverse/10 pb-4">
                <span className={cn(tw.label, "text-txt-inverse/42")}>
                  Memory route
                </span>
                <span
                  className={cn(
                    tw.label,
                    "story-coordinate text-ring-accent-soft/60",
                  )}
                >
                  {STORY_COORDS[0]}
                </span>
              </div>
            </div>

            <div className="story-visuals absolute inset-0 z-10 [perspective:1400px]">
              {steps.map((step, index) => (
                <figure
                  key={step.id}
                  className={cn(
                    "story-card absolute z-[12] overflow-hidden border border-txt-inverse/14 bg-ring-secondary/70 shadow-[0_30px_80px_rgba(0,0,0,0.38)] will-change-[transform,opacity] [transform-style:preserve-3d]",
                    index === 0 && "top-[14%] left-[2%] h-[42%] w-[48%]",
                    index === 1 && "top-[8%] right-[3%] h-[50%] w-[43%]",
                    index === 2 && "bottom-[8%] left-[16%] h-[46%] w-[50%]",
                    index === 3 && "right-[1%] bottom-[14%] h-[38%] w-[40%]",
                  )}
                >
                  <Image
                    src={step.image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 42vw, 86vw"
                    className="story-card-image object-cover"
                    priority={index === 0}
                  />
                  <div className="absolute inset-0 bg-linear-to-t from-black/62 via-black/10 to-white/8" />
                  <figcaption className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-4">
                    <span className="font-serif text-[clamp(1.55rem,2.4vw,2.7rem)] leading-none text-txt-inverse">
                      {step.id}
                    </span>
                    <span
                      className={cn(
                        tw.label,
                        "max-w-[11rem] text-right text-txt-inverse/62",
                      )}
                    >
                      {step.title}
                    </span>
                  </figcaption>
                </figure>
              ))}

              <div className="story-route-overlay pointer-events-none absolute inset-0 z-[30] px-[3%] py-[7%]">
                <svg
                  className="h-full w-full overflow-visible"
                  viewBox="0 0 640 500"
                  preserveAspectRatio="none"
                  aria-hidden
                >
                  <defs>
                    <linearGradient
                      id="storyRouteBase"
                      x1="0"
                      x2="640"
                      y1="0"
                      y2="500"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop stopColor="rgba(250,248,245,0.04)" />
                      <stop offset="0.5" stopColor="rgba(250,248,245,0.18)" />
                      <stop offset="1" stopColor="rgba(250,248,245,0.06)" />
                    </linearGradient>
                    <linearGradient
                      id="storyRouteGold"
                      x1="0"
                      x2="640"
                      y1="0"
                      y2="500"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop stopColor="rgba(220,201,160,0.1)" />
                      <stop offset="0.42" stopColor="rgba(220,201,160,0.86)" />
                      <stop offset="1" stopColor="rgba(125,191,196,0.55)" />
                    </linearGradient>
                    <filter
                      id="storyRouteGlow"
                      x="-20%"
                      y="-20%"
                      width="140%"
                      height="140%"
                    >
                      <feGaussianBlur stdDeviation="3" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>
                  <path
                    className="story-route-base"
                    d={STORY_ROUTE_PATH}
                    fill="none"
                    stroke="url(#storyRouteBase)"
                    strokeLinecap="round"
                    strokeWidth="1.15"
                    strokeDasharray="1 10"
                  />
                  <path
                    className="story-route"
                    d={STORY_ROUTE_PATH}
                    fill="none"
                    filter="url(#storyRouteGlow)"
                    stroke="url(#storyRouteGold)"
                    strokeLinecap="round"
                    strokeWidth="1.65"
                  />
                  {STORY_ROUTE_POINTS.map(([cx, cy], index) => (
                    <g key={`${cx}-${cy}`} className="story-map-node">
                      <circle
                        cx={cx}
                        cy={cy}
                        r="16"
                        fill="rgba(4,16,21,0.72)"
                        stroke="rgba(250,248,245,0.18)"
                        strokeWidth="0.8"
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r="5.5"
                        fill={
                          index === 0
                            ? "rgba(220,201,160,0.95)"
                            : "rgba(250,248,245,0.3)"
                        }
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r="22"
                        fill="none"
                        stroke="rgba(220,201,160,0.16)"
                        strokeWidth="0.8"
                      />
                    </g>
                  ))}
                </svg>
              </div>
            </div>

            <div className="story-secret absolute top-[3%] left-[8%] z-40 hidden w-44 border border-ring-accent/20 bg-ring-secondary/80 p-4 shadow-[0_18px_48px_rgba(0,0,0,0.32)] backdrop-blur-md will-change-transform md:block">
              <div className={cn(tw.label, "text-ring-accent-soft/56")}>
                Secret key
              </div>
              <div className="mt-5 grid grid-cols-5 gap-1.5">
                {Array.from({ length: 20 }).map((_, index) => (
                  <span
                    key={index}
                    className="h-5 bg-txt-inverse/10"
                    style={{ opacity: 0.16 + (index % 5) * 0.12 }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
