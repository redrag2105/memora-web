"use client";

import { IPhoneMockup } from "../iphone-mockup";
import type { MemoryScreenVariant } from "../memory-screens";

const panels: {
  eyebrow: string;
  title: string;
  description: string;
  variant: MemoryScreenVariant;
  panelClass?: string;
}[] = [
  {
    eyebrow: "Digital Memory",
    title: "A Ring That Remembers",
    description:
      "Scan the unique QR on your ring to unlock a private memory page — voice recordings, photos, messages, and anniversary moments, preserved forever.",
    variant: "memory",
  },
  {
    eyebrow: "Voice Playback",
    title: "Hear It Again, Anytime",
    description:
      "Re-listen to the message engraved on your ring, anytime and anywhere.",
    variant: "voice",
    panelClass: "bg-bioring-ivory-dark/50",
  },
  {
    eyebrow: "Waveform Animation",
    title: "Watch Your Voice Come Alive",
    description:
      "Watch your voice come alive as an animated waveform on your memory page.",
    variant: "gallery",
    panelClass: "bg-white",
  },
  {
    eyebrow: "Anniversary Memories",
    title: "A Story That Grows With You",
    description:
      "Add photos, videos, and notes that grow with your story over the years.",
    variant: "hidden",
    panelClass: "bg-bioring-charcoal text-bioring-ivory [&_.panel-desc]:text-bioring-champagne/75 [&_.panel-eyebrow]:text-bioring-gold [&_.panel-title]:text-bioring-ivory",
  },
];

export function MemoryExperienceSection() {
  return (
    <section className="memory-horizontal-wrapper relative h-screen overflow-hidden bg-gradient-to-b from-white via-bioring-ivory/30 to-bioring-ivory-dark/40">
      <div className="memory-horizontal-track flex h-full w-max">
        {panels.map((panel) => (
          <div
            key={panel.variant}
            className={`memory-horizontal-panel flex h-screen w-screen shrink-0 flex-col items-center justify-center gap-8 px-6 py-24 md:flex-row md:gap-14 md:px-16 lg:px-20 ${panel.panelClass ?? ""}`}
          >
            <div className="w-full max-w-lg space-y-5 text-center md:w-1/2 md:text-left">
              <p className="panel-eyebrow text-xs font-semibold tracking-[0.2em] text-bioring-gold uppercase">
                {panel.eyebrow}
              </p>
              <h2 className="panel-title font-serif text-3xl leading-tight font-medium text-bioring-ink md:text-5xl">
                {panel.title}
              </h2>
              <p className="panel-desc text-base leading-relaxed text-bioring-muted md:text-lg">
                {panel.description}
              </p>
            </div>

            <div className="flex w-full shrink-0 justify-center md:w-auto md:justify-end">
              <IPhoneMockup variant={panel.variant} compact />
            </div>
          </div>
        ))}
      </div>

      <div className="pointer-events-none absolute bottom-8 left-1/2 flex -translate-x-1/2 items-center gap-2 text-xs text-bioring-muted">
        <span>Scroll to explore</span>
        <span aria-hidden>→</span>
      </div>
    </section>
  );
}
