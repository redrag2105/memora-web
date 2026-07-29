"use client";

import Image from "next/image";
import { useRef } from "react";
import { useSectionMemoryPortalAnimation } from "../use-section-memory-portal-animation";

type MemoryStoryCard = {
  id: string;
  kicker: string;
  title: string;
  place: string;
  index: string;
  image: string;
  imageAlt: string;
  tone: string;
  imageTone: string;
  objectPosition?: string;
};

const MEMORY_STORY_CARDS: MemoryStoryCard[] = [
  {
    id: "promise",
    kicker: "First lock",
    title: "The Promise",
    place: "PRIVATE CARD",
    index: "01",
    image: "/image/memory-promise.png",
    imageAlt: "A BioRing promise memory card",
    tone: "bg-[#ebe5da]",
    imageTone: "bg-[#d9d1c5]",
    objectPosition: "50% 50%",
  },
  {
    id: "voice",
    kicker: "Saved voice",
    title: "A Voice Note",
    place: "MEMORY ROOM",
    index: "02",
    image: "/image/voice-note.png",
    imageAlt: "A BioRing voice note memory card",
    tone: "bg-[#d9e2df]",
    imageTone: "bg-[#d4d9d4]",
    objectPosition: "50% 52%",
  },
  {
    id: "touch",
    kicker: "Biometric trace",
    title: "Fingerprint Bloom",
    place: "TOUCH ARCHIVE",
    index: "03",
    image: "/image/memory-fingerprint.jpg",
    imageAlt: "Fingerprint bloom memory artwork",
    tone: "bg-[#e6dccd]",
    imageTone: "bg-[#efe7dc]",
    objectPosition: "50% 46%",
  },
  {
    id: "place",
    kicker: "Coordinates",
    title: "Where It Began",
    place: "HIDDEN PLACE",
    index: "04",
    image: "/image/ring-finished.png",
    imageAlt: "A completed BioRing design memory",
    tone: "bg-[#d5ddd9]",
    imageTone: "bg-[#d2d2ca]",
    objectPosition: "50% 50%",
  },
  {
    id: "seal",
    kicker: "Final seal",
    title: "Only For One",
    place: "BIORING",
    index: "05",
    image: "/image/memory-seal.jpg",
    imageAlt: "Only for one BioRing memory artwork",
    tone: "bg-[#eee8df]",
    imageTone: "bg-[#e3d9cf]",
    objectPosition: "50% 48%",
  },
];

function MemoryStoryPanel({
  card,
  priority = false,
}: {
  card: MemoryStoryCard;
  priority?: boolean;
}) {
  return (
    <article
      className={`memory-card memory-story-card memory-card-panel absolute top-0 left-0 m-0 h-screen w-screen overflow-hidden p-0 text-[#101010] shadow-[0_22px_80px_rgba(5,12,14,0.22)] will-change-transform ${card.tone}`}
    >
      <div className="memory-card-shell absolute inset-0 m-0 overflow-hidden p-0 will-change-transform">
        <div className="pointer-events-none absolute inset-[clamp(0.45rem,1.2vw,1.1rem)] z-20 border border-[#17323a]/18" />
        <div className="pointer-events-none absolute inset-[clamp(0.85rem,1.9vw,1.8rem)] z-20 border border-white/30 mix-blend-soft-light" />

        <div
          className={`memory-card-media absolute top-0 right-0 left-0 m-0 h-[66vh] overflow-hidden p-0 ${card.imageTone}`}
        >
          <div className="absolute inset-[clamp(0.75rem,1.6vw,1.5rem)] z-10 border border-white/35 shadow-[inset_0_0_0_1px_rgba(16,31,35,0.08)]" />
          <Image
            src={card.image}
            alt={card.imageAlt}
            fill
            quality={95}
            priority={priority}
            unoptimized
            sizes="100vw"
            className="object-cover will-change-transform"
            style={{ objectPosition: card.objectPosition }}
          />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(7,18,20,0.12))]" />
        </div>

        <div className="memory-card-panel-bg absolute right-0 bottom-0 left-0 m-0 h-[34vh] border-t border-[#17323a]/16 bg-[linear-gradient(135deg,rgba(255,255,255,0.18),transparent_34%),radial-gradient(circle_at_84%_22%,rgba(201,173,122,0.13),transparent_28%)] p-0" />
        <div className="pointer-events-none absolute right-[4vw] bottom-[4.2vh] left-[4vw] h-px bg-linear-to-r from-transparent via-[#17323a]/18 to-transparent" />

        <div className="memory-card-meta pointer-events-none absolute top-[69vh] left-[4vw] flex min-w-40 flex-col items-start gap-3 text-left font-sans leading-none text-[#152b31]/86">
          <span className="font-serif text-lg leading-none text-[#152b31]/78 md:text-xl">
            {card.index}
          </span>
          <span className="text-sm font-semibold tracking-[0.08em] uppercase md:text-base">
            {card.place}
          </span>
          <span className="text-[10px] tracking-[0.28em] text-[#152b31]/66 uppercase md:text-xs">
            {card.kicker}
          </span>
        </div>

        <div className="pointer-events-none absolute top-[69vh] right-[4vw] hidden text-right font-sans text-[10px] leading-none tracking-[0.3em] text-[#152b31]/50 uppercase md:block">
          BioRing
        </div>

        <div className="pointer-events-none absolute right-[4vw] bottom-[4.6vh] left-[4vw] flex min-w-[72vw] justify-center text-center">
          <h3 className="memory-card-title max-w-[13ch] font-serif text-[clamp(3rem,6.3vw,7.2rem)] leading-[0.9] font-medium tracking-normal text-[#0b0f10]">
            {card.title}
          </h3>
        </div>
      </div>
    </article>
  );
}

export function SectionMemory() {
  const sectionRef = useRef<HTMLElement>(null);

  useSectionMemoryPortalAnimation(sectionRef);

  return (
    <section
      ref={sectionRef}
      id="memory"
      className="section-memory-portal relative z-20 -mt-px h-[560svh] overflow-clip bg-[#050606]"
      aria-label="BioRing memory card portal"
    >
      <div className="memory-portal-pin sticky top-0 h-svh min-h-svh overflow-hidden bg-[#050606]">
        <div className="memory-process-echo pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_28%,rgba(220,201,160,0.2),transparent_26%),radial-gradient(circle_at_82%_58%,rgba(142,221,232,0.22),transparent_34%),radial-gradient(ellipse_at_50%_42%,rgba(238,250,253,0.11),transparent_48%),linear-gradient(135deg,#07151a_0%,#16303a_42%,#071012_100%)]" />
        <div className="memory-white-wash pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(219,249,255,0.72),rgba(255,255,255,0.96)_44%,#ffffff_74%)] opacity-0" />

        <div className="memory-portal-field absolute inset-0 flex items-center justify-center perspective-[1400px]">
          <div className="memory-portal-visual relative aspect-video w-[min(150vw,62rem)] origin-center will-change-transform md:w-[min(112vw,76rem)]">
            <div className="memory-portal-core absolute top-1/2 left-1/2 z-10 aspect-square w-[31.6%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-[radial-gradient(circle_at_42%_32%,#ffffff_0%,#f7fdff_42%,#d8f4fb_72%,#b8e6f0_100%)] opacity-0 shadow-[inset_0_0_42px_rgba(84,177,194,0.2),0_0_80px_rgba(128,219,235,0.24)]">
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
            <div className="memory-ring-aura pointer-events-none absolute top-1/2 left-1/2 z-0 aspect-square w-[45%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-ring-accent/18 opacity-0 shadow-[0_0_120px_rgba(220,201,160,0.22)]" />
          </div>
        </div>

        <div className="memory-exit-glow pointer-events-none absolute inset-x-0 bottom-[-18%] h-[40%] bg-[radial-gradient(ellipse_at_50%_100%,rgba(186,235,243,0.55),transparent_70%)] opacity-0" />

        <div className="memory-story-stage absolute inset-0 z-30 overflow-hidden bg-[#f8f5ef] opacity-0">
          <div className="memory-story-viewport absolute inset-0 flex items-center">
            <div className="memory-story-track relative h-screen w-screen overflow-hidden will-change-transform">
              {MEMORY_STORY_CARDS.map((card, index) => (
                <MemoryStoryPanel
                  key={card.id}
                  card={card}
                  priority={index === 0}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
