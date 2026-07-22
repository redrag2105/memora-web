"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PROMO_CTA } from "../promo-content";
import { useSectionMemoryPortalAnimation } from "../use-section-memory-portal-animation";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

const MEMORY_CARDS = [
  {
    label: "Vow",
    title: "A private promise",
    detail: "A handwritten note, a voice memo, and the first words kept for the one who unlocks it.",
    motif: "Note",
    pattern:
      "bg-[radial-gradient(circle_at_20%_24%,rgba(220,201,160,0.34),transparent_34%),linear-gradient(135deg,rgba(255,255,255,0.78),rgba(232,246,249,0.42))]",
    position:
      "md:left-[4%] md:top-[7%] md:w-[18.5rem] lg:left-[6%] lg:top-[8%] lg:w-[20rem]",
  },
  {
    label: "Date",
    title: "The day remembered",
    detail: "Anniversary details, places, and gentle traces arranged like a keepsake invitation.",
    motif: "Calendar",
    pattern:
      "bg-[linear-gradient(90deg,rgba(201,173,122,0.22)_1px,transparent_1px),linear-gradient(180deg,rgba(201,173,122,0.18)_1px,transparent_1px),linear-gradient(160deg,rgba(255,255,255,0.82),rgba(244,239,226,0.5))] [background-size:26px_26px,26px_26px,100%_100%]",
    position:
      "md:right-[4%] md:top-[7%] md:w-[18.5rem] lg:right-[6%] lg:top-[8%] lg:w-[20rem]",
  },
  {
    label: "Bloom",
    title: "Biometric florals",
    detail: "Fingerprint, pulse, and waveform lines blooming around the memory card design.",
    motif: "Bloom",
    pattern:
      "bg-[radial-gradient(ellipse_at_72%_26%,rgba(142,221,232,0.36),transparent_38%),radial-gradient(ellipse_at_28%_72%,rgba(220,201,160,0.24),transparent_40%),linear-gradient(145deg,rgba(255,255,255,0.8),rgba(231,248,251,0.48))]",
    position:
      "md:left-[3%] md:top-[34%] md:w-[18rem] lg:left-[4%] lg:top-[35%] lg:w-[19.5rem]",
  },
  {
    label: "Secret",
    title: "Unlocked for one",
    detail: "A hidden page opens only with the private key carried by the ring.",
    motif: "Key",
    pattern:
      "bg-[linear-gradient(115deg,rgba(23,56,68,0.12),transparent_38%),radial-gradient(circle_at_70%_66%,rgba(201,173,122,0.28),transparent_32%),linear-gradient(180deg,rgba(255,255,255,0.84),rgba(235,247,249,0.48))]",
    position:
      "md:right-[3%] md:top-[34%] md:w-[18rem] lg:right-[4%] lg:top-[35%] lg:w-[19.5rem]",
  },
  {
    label: "Voice",
    title: "A saved waveform",
    detail: "Soft audio lines become a private visual pulse around the message.",
    motif: "Wave",
    pattern:
      "bg-[repeating-linear-gradient(90deg,rgba(22,56,68,0.18)_0_2px,transparent_2px_13px),linear-gradient(145deg,rgba(255,255,255,0.84),rgba(223,245,249,0.5))]",
    position:
      "md:left-[5%] md:bottom-[7%] md:w-[18.5rem] lg:left-[7%] lg:bottom-[8%] lg:w-[20rem]",
  },
  {
    label: "Place",
    title: "Where it began",
    detail: "A tiny map, coordinates, and the room the memory first belonged to.",
    motif: "Map",
    pattern:
      "bg-[radial-gradient(circle_at_30%_38%,rgba(22,56,68,0.14)_0_2px,transparent_3px),radial-gradient(circle_at_70%_58%,rgba(201,173,122,0.24)_0_2px,transparent_3px),linear-gradient(135deg,rgba(255,255,255,0.82),rgba(241,246,241,0.48))] [background-size:100%_100%,100%_100%,100%_100%]",
    position:
      "md:right-[5%] md:bottom-[7%] md:w-[18.5rem] lg:right-[7%] lg:bottom-[8%] lg:w-[20rem]",
  },
  {
    label: "Pulse",
    title: "Held in rhythm",
    detail: "Heartbeat, fingerprint arcs, and light marks arranged as a living keepsake.",
    motif: "Pulse",
    pattern:
      "bg-[linear-gradient(120deg,transparent_0%,rgba(142,221,232,0.22)_34%,transparent_62%),radial-gradient(circle_at_50%_50%,rgba(220,201,160,0.24),transparent_42%),linear-gradient(180deg,rgba(255,255,255,0.84),rgba(238,248,250,0.52))]",
    position:
      "md:left-[39%] md:top-[4%] md:w-[17.5rem] lg:left-[40%] lg:top-[5%] lg:w-[18.5rem]",
  },
] as const;

const MEMORY_CARD_SLOTS = [
  "md:left-[4%] md:top-[7%] md:w-[18.5rem] lg:left-[6%] lg:top-[8%] lg:w-[20rem]",
  "md:right-[4%] md:top-[7%] md:w-[18.5rem] lg:right-[6%] lg:top-[8%] lg:w-[20rem]",
  "md:left-[3%] md:top-[34%] md:w-[18rem] lg:left-[4%] lg:top-[35%] lg:w-[19.5rem]",
  "md:right-[3%] md:top-[34%] md:w-[18rem] lg:right-[4%] lg:top-[35%] lg:w-[19.5rem]",
  "md:left-[5%] md:bottom-[7%] md:w-[18.5rem] lg:left-[7%] lg:bottom-[8%] lg:w-[20rem]",
  "md:right-[5%] md:bottom-[7%] md:w-[18.5rem] lg:right-[7%] lg:bottom-[8%] lg:w-[20rem]",
] as const;

type MemoryCardTemplate = (typeof MEMORY_CARDS)[number];
type MemoryCardLayout = MemoryCardTemplate & {
  randomKey: string;
  slot: (typeof MEMORY_CARD_SLOTS)[number];
};

function shuffleMemoryItems<T>(items: readonly T[]) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index],
    ];
  }
  return shuffled;
}

function createMemoryCardLayout() {
  const cards = shuffleMemoryItems(MEMORY_CARDS).slice(0, 6);
  const slots = shuffleMemoryItems(MEMORY_CARD_SLOTS);

  return cards.map((card, index) => ({
    ...card,
    randomKey: `${card.label}-${slots[index]}`,
    slot: slots[index],
  }));
}

const INITIAL_MEMORY_CARD_LAYOUT: MemoryCardLayout[] = MEMORY_CARDS.slice(
  0,
  6,
).map((card, index) => ({
  ...card,
  randomKey: `${card.label}-initial`,
  slot: MEMORY_CARD_SLOTS[index],
}));

const MEMORY_SPARKLES = [
  "left-[11%] top-[22%] h-1.5 w-1.5",
  "left-[23%] top-[67%] h-1 w-1",
  "left-[35%] top-[14%] h-1.5 w-1.5",
  "right-[14%] top-[28%] h-1 w-1",
  "right-[25%] bottom-[21%] h-1.5 w-1.5",
  "right-[42%] top-[76%] h-1 w-1",
] as const;

const MEMORY_TITLE_WORDS = ["Your", "private", "keepsake"].map((word) =>
  Array.from(word),
);

export function SectionMemory() {
  const sectionRef = useRef<HTMLElement>(null);
  const [memoryCardLayout, setMemoryCardLayout] = useState<MemoryCardLayout[]>(
    INITIAL_MEMORY_CARD_LAYOUT,
  );

  useEffect(() => {
    const randomizeId = window.setTimeout(() => {
      setMemoryCardLayout(createMemoryCardLayout());
    }, 0);

    return () => window.clearTimeout(randomizeId);
  }, []);

  useSectionMemoryPortalAnimation(sectionRef);

  return (
    <section
      ref={sectionRef}
      id="memory"
      className="section-memory-portal relative z-20 -mt-px h-[560svh] overflow-clip bg-[#050606]"
      aria-label="BioRing memory card portal"
    >
      <div className="memory-portal-pin sticky top-0 h-svh min-h-svh overflow-hidden bg-[#050606]">
        <div
          className="memory-soft-entry pointer-events-none absolute inset-x-0 top-0 z-20 h-[34svh] bg-[linear-gradient(to_bottom,rgba(5,6,6,0.86)_0%,rgba(5,6,6,0.58)_34%,rgba(5,6,6,0)_100%)]"
          aria-hidden
        />
        <div
          className="memory-process-echo pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_28%,rgba(220,201,160,0.2),transparent_26%),radial-gradient(circle_at_82%_58%,rgba(142,221,232,0.22),transparent_34%),radial-gradient(ellipse_at_50%_42%,rgba(238,250,253,0.11),transparent_48%),linear-gradient(135deg,#07151a_0%,#16303a_42%,#071012_100%)]"
          aria-hidden
        />
        <div
          className="memory-white-wash pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(219,249,255,0.72),rgba(255,255,255,0.96)_44%,#ffffff_74%)] opacity-0"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(5,6,6,0.28),transparent_24%,transparent_76%,rgba(5,6,6,0.28))]"
          aria-hidden
        />

        <div className="memory-portal-field absolute inset-0 flex items-center justify-center [perspective:1400px]">
          <div className="memory-portal-visual relative aspect-[16/9] w-[min(150vw,62rem)] origin-center will-change-transform md:w-[min(112vw,76rem)]">
            <div className="memory-portal-core absolute top-1/2 left-1/2 z-10 aspect-square w-[31.6%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-[radial-gradient(circle_at_42%_32%,#ffffff_0%,#f7fdff_42%,#d8f4fb_72%,#b8e6f0_100%)] opacity-0 shadow-[inset_0_0_42px_rgba(84,177,194,0.2),0_0_80px_rgba(128,219,235,0.24)] will-change-[transform,opacity]">
              <div
                className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.98),rgba(232,250,255,0.88)_54%,rgba(159,219,232,0.5)_100%)]"
                aria-hidden
              />
              <div
                className="absolute inset-[-20%] opacity-65 mix-blend-multiply bg-[linear-gradient(120deg,transparent_0%,rgba(77,174,198,0.22)_32%,transparent_58%),linear-gradient(25deg,transparent_0%,rgba(201,173,122,0.15)_40%,transparent_68%)]"
                aria-hidden
              />
              <div className="memory-portal-text-track absolute top-1/2 left-0 flex w-[235%] -translate-y-1/2 items-center justify-center will-change-transform">
                <span className="memory-portal-text block whitespace-nowrap font-serif text-[clamp(1.45rem,4.6vw,4.4rem)] leading-none font-medium tracking-normal text-[#163844] opacity-0">
                  Your memory card
                </span>
              </div>
            </div>

            <Image
              src="/image/memory-portal-ring.png"
              alt=""
              fill
              priority
              sizes="(max-width: 768px) 150vw, 76rem"
              className="memory-portal-ring relative z-20 object-contain drop-shadow-[0_34px_70px_rgba(0,0,0,0.42)] will-change-transform"
            />
            <div
              className="memory-ring-aura pointer-events-none absolute top-1/2 left-1/2 z-0 aspect-square w-[45%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-ring-accent/18 opacity-0 shadow-[0_0_120px_rgba(220,201,160,0.22)]"
              aria-hidden
            />
          </div>
        </div>

        <div
          className="memory-exit-glow pointer-events-none absolute inset-x-0 bottom-[-18%] h-[40%] bg-[radial-gradient(ellipse_at_50%_100%,rgba(186,235,243,0.55),transparent_70%)] opacity-0"
          aria-hidden
        />

        <div className="memory-card-stage pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden px-[clamp(1rem,4vw,3rem)] opacity-0">
          <div
            className="absolute inset-0 bg-[linear-gradient(180deg,#ffffff_0%,#f5fdff_34%,#eef9fc_68%,#ffffff_100%)]"
            aria-hidden
          />
          <div
            className="memory-clouds absolute inset-[-12%] opacity-90 blur-2xl bg-[radial-gradient(ellipse_42%_16%_at_18%_34%,rgba(255,255,255,0.96),transparent_72%),radial-gradient(ellipse_48%_18%_at_76%_28%,rgba(218,245,250,0.72),transparent_74%),radial-gradient(ellipse_56%_19%_at_48%_76%,rgba(255,255,255,0.9),transparent_72%),radial-gradient(ellipse_36%_14%_at_12%_82%,rgba(221,248,253,0.62),transparent_75%)]"
            aria-hidden
          />
          <div
            className="absolute inset-0 bg-[linear-gradient(115deg,transparent_0%,rgba(201,173,122,0.12)_30%,transparent_54%),linear-gradient(245deg,transparent_12%,rgba(97,190,211,0.13)_48%,transparent_78%)]"
            aria-hidden
          />
          {MEMORY_SPARKLES.map((className, index) => (
            <span
              key={className}
              className={`memory-sparkle absolute rounded-full bg-white shadow-[0_0_18px_rgba(132,217,232,0.9),0_0_34px_rgba(220,201,160,0.55)] ${className}`}
              style={{ opacity: 0.42 + (index % 3) * 0.16 }}
              aria-hidden
            />
          ))}

          <div className="memory-card-title relative z-40 mx-auto hidden max-w-[28rem] text-center md:block">
            <p className="font-sans text-[10px] tracking-[0.38em] text-[#977b42]/70 uppercase">
              Memory card
            </p>
            <h2
              className="mt-5 flex flex-wrap items-center justify-center gap-x-[0.18em] gap-y-2 font-serif text-[clamp(4.2rem,8vw,8.4rem)] leading-[0.84] font-medium tracking-normal text-[#183945]/88"
              aria-label="Your private keepsake"
            >
              {MEMORY_TITLE_WORDS.map((word, wordIndex) => (
                <span
                  key={word.join("")}
                  className="memory-title-word inline-flex whitespace-nowrap will-change-[transform,opacity]"
                  aria-hidden
                >
                  {word.map((char, charIndex) => (
                    <span
                      key={`${char}-${wordIndex}-${charIndex}`}
                      className="memory-title-char inline-block will-change-[transform,opacity]"
                    >
                      {char}
                    </span>
                  ))}
                </span>
              ))}
            </h2>
          </div>

          <div className="relative z-30 grid w-full max-w-5xl grid-cols-1 items-center gap-4 md:absolute md:inset-0 md:block md:max-w-none">
            {memoryCardLayout.map((card, index) => (
              <article
                key={card.randomKey}
                data-cursor-intent
                className={`memory-card relative min-h-[15rem] overflow-hidden rounded-[0.5rem] border border-[#d9c395]/45 p-5 text-[#173844] opacity-0 shadow-[0_26px_80px_rgba(52,119,133,0.12),0_10px_40px_rgba(201,173,122,0.09),inset_0_1px_0_rgba(255,255,255,0.94)] backdrop-blur-xl will-change-[transform,opacity] md:absolute md:min-h-[11.5rem] md:p-5 lg:p-6 ${card.pattern} ${card.slot}`}
              >
                <div
                  className="absolute inset-[0.55rem] rounded-[0.35rem] border border-[#d9c395]/34"
                  aria-hidden
                />
                <div
                  className="absolute inset-0 bg-[radial-gradient(ellipse_70%_34%_at_50%_0%,rgba(255,255,255,0.92),transparent_64%),linear-gradient(160deg,rgba(255,255,255,0.42),rgba(190,235,243,0.18)_48%,rgba(220,201,160,0.14))]"
                  aria-hidden
                />
                <div
                  className="absolute top-5 right-5 flex h-12 w-20 items-center justify-center rounded-[0.35rem] border border-[#c9ad7a]/24 bg-white/34 font-sans text-[9px] tracking-[0.24em] text-[#977b42]/62 uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.68)]"
                  aria-hidden
                >
                  {card.motif}
                </div>
                <div className="relative">
                  <p className="font-sans text-[10px] tracking-[0.36em] text-[#977b42]/72 uppercase">
                    {card.label}
                  </p>
                  <div className="mt-7 h-px w-14 bg-linear-to-r from-[#c9ad7a]/60 to-transparent" />
                  <h3 className="mt-5 max-w-[10ch] font-serif text-[clamp(1.85rem,3vw,2.7rem)] leading-[0.94] font-medium tracking-normal text-[#183945]">
                    {card.title}
                  </h3>
                  <p className="mt-4 max-w-[15.5rem] font-sans text-[0.78rem] leading-[1.62] font-light tracking-[0.01em] text-[#244d58]/66">
                    {card.detail}
                  </p>
                </div>
                <div
                  className="absolute right-7 bottom-8 h-px w-20 bg-linear-to-r from-transparent via-[#c9ad7a]/34 to-transparent"
                  aria-hidden
                />
                <div
                  className="absolute right-6 bottom-6 font-serif text-[3.75rem] leading-none text-[#c9ad7a]/16"
                  aria-hidden
                >
                  {String(index + 1).padStart(2, "0")}
                </div>
              </article>
            ))}
          </div>

          <div className="memory-cta-morph-space pointer-events-none absolute inset-0 z-[80] flex items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_48%_24%_at_50%_20%,rgba(255,255,255,0.96),transparent_72%),radial-gradient(ellipse_42%_24%_at_22%_78%,rgba(201,173,122,0.16),transparent_74%),linear-gradient(180deg,#fbfaf5_0%,#f6f1e8_48%,#eee7dc_100%)] px-[clamp(1.25rem,5vw,4.5rem)] opacity-0">
            <div
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(23,56,68,0.045)_1px,transparent_1px),linear-gradient(180deg,rgba(201,173,122,0.07)_1px,transparent_1px)] [background-size:84px_84px] opacity-45"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute inset-x-[18%] top-[46%] h-px bg-linear-to-r from-transparent via-[#c9ad7a]/38 to-transparent"
              aria-hidden
            />
            <div className="memory-cta-morph-content relative mx-auto max-w-[72rem] text-center text-[#173844] opacity-0">
              <p className="font-sans text-[10px] tracking-[0.38em] text-[#977b42]/70 uppercase">
                {PROMO_CTA.label}
              </p>
              <h2 className="mt-6 max-w-[9ch] font-serif text-[clamp(4.4rem,9vw,9.4rem)] leading-[0.82] font-medium tracking-normal text-[#183945]/92">
                Begin at the atelier
              </h2>
              <div
                className="mx-auto mt-8 h-px w-[min(26rem,70vw)] bg-linear-to-r from-transparent via-[#c9ad7a]/42 to-transparent"
                aria-hidden
              />
              <p className="mx-auto mt-8 max-w-[35rem] font-sans text-base leading-[1.82] font-light tracking-[0.01em] text-[#244d58]/66 md:text-[1.05rem]">
                {PROMO_CTA.body}
              </p>
              <div className="mt-14 flex items-center justify-center">
                <Link
                  href="/collection"
                  className={cn(
                    tw.btnPrimary,
                    "pointer-events-auto inline-flex min-w-[220px] items-center justify-center px-9 py-4",
                  )}
                >
                  Design Now
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
