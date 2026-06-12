"use client";

import {
  Fingerprint,
  AudioLines,
  Heart,
  MessageCircleHeart,
  QrCode,
} from "lucide-react";
import {
  SectionHeading,
  StaggerGroup,
  StaggerItem,
} from "../motion-wrapper";

const features = [
  {
    icon: Fingerprint,
    title: "Fingerprint Engraving",
    description:
      "Capture a real fingerprint at partner stores and transform it into a delicate, permanent engraving.",
  },
  {
    icon: AudioLines,
    title: "Voice Waveform Engraving",
    description:
      "Record a voice message — a whisper, a vow, a laugh — and wear its unique waveform on your ring.",
  },
  {
    icon: Heart,
    title: "Heartbeat Pattern",
    description:
      "Convert the rhythm of a heartbeat into an intimate pattern etched into precious metal.",
  },
  {
    icon: MessageCircleHeart,
    title: "Hidden Memory Message",
    description:
      "Engrave words only you know — anniversary dates, inside jokes, or promises meant just for two.",
  },
  {
    icon: QrCode,
    title: "QR Memory Experience",
    description:
      "Every ring links to a secure digital page with photos, videos, voice recordings, and memories.",
  },
];

export function PersonalizationSection() {
  return (
    <section className="bg-bioring-ivory py-24 md:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <SectionHeading
          eyebrow="Personalization"
          title="Memories You Can Feel"
          description="BioRing goes beyond customization. Each feature turns emotion, identity, and connection into something tangible."
        />

        <StaggerGroup className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature, index) => (
            <StaggerItem
              key={feature.title}
              className={index === 4 ? "sm:col-span-2 lg:col-span-1" : ""}
            >
              <div className="group flex h-full flex-col rounded-3xl border border-bioring-ink/5 bg-white p-8 transition-all hover:-translate-y-1 hover:border-bioring-gold/25 hover:shadow-xl">
                <div className="mb-6 inline-flex w-fit rounded-2xl bg-bioring-champagne/40 p-4 transition-colors group-hover:bg-bioring-gold/15">
                  <feature.icon
                    className="size-7 text-bioring-gold-deep"
                    strokeWidth={1.5}
                  />
                </div>
                <h3 className="font-serif text-xl font-medium text-bioring-ink">
                  {feature.title}
                </h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-bioring-muted">
                  {feature.description}
                </p>
              </div>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>
    </section>
  );
}
