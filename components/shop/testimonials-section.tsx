"use client";

import Image from "next/image";
import { Star, Quote } from "lucide-react";

const testimonials = [
  {
    id: 1,
    name: "Elena Vasquez",
    role: "Anniversary gift",
    avatar:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200",
    quote:
      "We recorded our vows at the atelier. The voice pattern on the band is subtle and perfect — and the memory card made the reveal unforgettable.",
    rating: 5,
    product: "Vox Engraved Ring",
  },
  {
    id: 2,
    name: "James Thornton",
    role: "Custom engagement",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200",
    quote:
      "Fingerprint and heartbeat on the same band — flawlessly engraved. Ring Studio made the design easy; the atelier made it real.",
    rating: 5,
    product: "Aurelia Fingerprint Ring",
  },
  {
    id: 3,
    name: "Sarah Kim",
    role: "Memory gift",
    avatar:
      "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=200",
    quote:
      "The memory card with Secret felt like opening a private gallery. Voice, date, and waveform — all in one place for my partner.",
    rating: 5,
    product: "Memory Card Edition",
  },
];

export function TestimonialsSection() {
  return (
    <section className="shop-surface-testimonials relative bioring-section-padding px-6">
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-0 left-1/4 h-[400px] w-[400px] rounded-full bg-ring-accent/5 blur-3xl" />
      </div>

      <div className="bioring-container">
        <header className="mb-20 text-center md:mb-28">
          <p className="shop-fade-up bioring-label shop-section-label mb-5">Testimonials</p>
          <h2 className="section-heading-split bioring-section-title mb-6 text-ring-primary">
            Stories worn close
          </h2>
          <p className="shop-fade-up mx-auto max-w-2xl text-lg leading-relaxed text-shop-body">
            Couples, families, and individuals who chose to carry memory in
            gold.
          </p>
          <div className="promo-head-line mx-auto mt-7" />
        </header>

        <div className="grid gap-8 lg:grid-cols-3">
          {testimonials.map((testimonial) => (
            <article
              key={testimonial.id}
              className="testimonial-card group relative"
              style={{ willChange: "transform" }}
            >
              <div className="shop-product-card relative h-full p-8 transition-all duration-500 hover:shadow-lg hover:shadow-ring-primary/6">
                <div className="absolute -top-4 -right-4 flex h-14 w-14 items-center justify-center rounded-full border border-ring-accent/20 bg-ring-accent/10 text-ring-accent transition-all duration-500 group-hover:bg-ring-accent group-hover:text-ring-secondary">
                  <Quote size={22} />
                </div>

                <div className="mb-6 flex gap-1">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <Star key={i} size={16} className="fill-ring-accent text-ring-accent" />
                  ))}
                </div>

                <blockquote className="mb-8 font-serif text-lg leading-relaxed text-shop-body italic">
                  &ldquo;{testimonial.quote}&rdquo;
                </blockquote>

                <div className="mb-6">
                  <span className="promo-tag">{testimonial.product}</span>
                </div>

                <div className="flex items-center gap-4">
                  <div className="relative h-14 w-14 overflow-hidden rounded-full ring-2 ring-ring-accent/20">
                    <Image
                      src={testimonial.avatar}
                      alt={testimonial.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <h4 className="font-medium text-ring-primary">{testimonial.name}</h4>
                    <p className="bioring-body-sm text-shop-muted">{testimonial.role}</p>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
