"use client";

import { Quote } from "lucide-react";
import {
  SectionHeading,
  StaggerGroup,
  StaggerItem,
} from "../motion-wrapper";

const testimonials = [
  {
    quote:
      "I engraved my husband's voice saying 'I do' on our anniversary ring. Every time I scan the QR, I hear that moment again. It's the most meaningful gift I've ever received.",
    name: "Linh M.",
    context: "Anniversary gift · Ho Chi Minh City",
  },
  {
    quote:
      "We added both our fingerprints and a hidden message inside the band. BioRing made something that feels like us — not something off a shelf.",
    name: "James & Priya",
    context: "Engagement rings · Singapore",
  },
  {
    quote:
      "For my daughter's graduation, I recorded a voice message she'll carry forever. The AI helped me choose the perfect design. She cried when she opened it.",
    name: "David T.",
    context: "Family keepsake · Hanoi",
  },
];

export function TestimonialsSection() {
  return (
    <section className="bg-white py-24 md:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <SectionHeading
          eyebrow="Stories"
          title="Memories Worn Close"
          description="Real stories from couples, families, and individuals who turned their most precious moments into something they can wear every day."
        />

        <StaggerGroup className="mt-16 grid gap-6 md:grid-cols-3">
          {testimonials.map((item) => (
            <StaggerItem key={item.name}>
              <figure className="flex h-full flex-col rounded-3xl border border-bioring-ink/5 bg-bioring-ivory/60 p-8">
                <Quote
                  className="size-8 text-bioring-gold/40"
                  strokeWidth={1.5}
                />
                <blockquote className="mt-4 flex-1 font-serif text-lg leading-relaxed text-bioring-ink">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-6 border-t border-bioring-ink/5 pt-5">
                  <p className="text-sm font-semibold text-bioring-ink">
                    {item.name}
                  </p>
                  <p className="mt-1 text-xs text-bioring-muted">
                    {item.context}
                  </p>
                </figcaption>
              </figure>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>
    </section>
  );
}
