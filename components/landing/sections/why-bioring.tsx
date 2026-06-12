"use client";

import {
  Brain,
  Fingerprint,
  HeartHandshake,
  Layers,
  Shield,
} from "lucide-react";
import {
  SectionHeading,
  StaggerGroup,
  StaggerItem,
} from "../motion-wrapper";

const differentiators = [
  {
    icon: Brain,
    title: "AI-powered personalization",
    description:
      "Intelligent guidance at every step — not generic templates, but designs shaped around your story.",
  },
  {
    icon: Fingerprint,
    title: "Real biometric engraving",
    description:
      "Authentic fingerprints, voice waveforms, and heartbeat patterns etched with precision craftsmanship.",
  },
  {
    icon: Shield,
    title: "Secure memory storage",
    description:
      "Your digital memories are protected and accessible only through your ring's unique QR identity.",
  },
  {
    icon: Layers,
    title: "Digital + physical experience",
    description:
      "A beautiful ring in your hand and a living memory page in your pocket — connected forever.",
  },
  {
    icon: HeartHandshake,
    title: "Unique emotional value",
    description:
      "More than jewelry. A keepsake that carries love, loss, celebration, and connection.",
  },
];

export function WhyBioRingSection() {
  return (
    <section className="bg-bioring-ivory py-24 md:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <SectionHeading
          eyebrow="Why BioRing"
          title="Not Just a Ring. A Living Memory."
          description="BioRing bridges the physical and digital worlds — creating jewelry with soul, powered by technology that feels deeply human."
        />

        <StaggerGroup className="mt-16 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {differentiators.map((item, index) => (
            <StaggerItem
              key={item.title}
              className={index === 4 ? "md:col-span-2 lg:col-span-1" : ""}
            >
              <div className="flex h-full gap-5 rounded-3xl border border-bioring-ink/5 bg-white p-7">
                <div className="shrink-0 rounded-2xl bg-bioring-gold/10 p-3">
                  <item.icon
                    className="size-6 text-bioring-gold-deep"
                    strokeWidth={1.5}
                  />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-medium text-bioring-ink">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-bioring-muted">
                    {item.description}
                  </p>
                </div>
              </div>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>
    </section>
  );
}
