"use client";

import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

import { useRef, useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const storyContent = [
  {
    year: "2019",
    title: "The atelier opens",
    text: "BioRing began in a small goldsmith studio where our founder asked a simple question: what if a ring could hold more than metal — voice and touch, preserved forever?",
  },
  {
    year: "2021",
    title: "Biometric capture",
    text: "We paired master craftsmen with supported capture tools. Fingerprint and voice could be translated into precise engravings — not symbols, but memory made beautiful.",
  },
  {
    year: "2023",
    title: "Ring Studio",
    text: "Ring Studio launched online: design metal, stone, and width without sign-in. Configured rings can move from cart to Order or sync to another device before each piece is completed by hand.",
  },
  {
    year: "2026",
    title: "Memory everywhere",
    text: "Every ring ships with a physical memory card — QR and Secret unlock a private page for voice, messages, and biometrics. O2O jewelry, built for the moments that must last.",
  },
];

export function AboutStory() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!sectionRef.current) return;

    const ctx = gsap.context(() => {
      // Fade in text paragraphs
      const paragraphs = sectionRef.current?.querySelectorAll(".story-text");
      paragraphs?.forEach((p) => {
        gsap.fromTo(
          p,
          { opacity: 0, y: 40 },
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: "power2.out",
            scrollTrigger: {
              trigger: p,
              start: "top 85%",
              toggleActions: "play none none reverse",
            },
          },
        );
      });

      // Animate year numbers
      const years = sectionRef.current?.querySelectorAll(".year-display");
      years?.forEach((year) => {
        gsap.fromTo(
          year,
          { opacity: 0, x: -30 },
          {
            opacity: 1,
            x: 0,
            duration: 0.6,
            ease: "power2.out",
            scrollTrigger: {
              trigger: year,
              start: "top 80%",
              toggleActions: "play none none reverse",
            },
          },
        );
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="relative bg-white py-24 lg:py-32">
      <div className="mx-auto max-w-5xl px-6 lg:px-8">
        {/* Section header */}
        <div className="mb-20 lg:mb-32">
          <span className={cn(tw.label, "text-ring-primary/45")}>
            Our story
          </span>
          <h2 className="mt-4 max-w-2xl font-serif text-4xl leading-tight font-medium text-ring-primary lg:text-5xl xl:text-6xl">
            A journey of growth,
            <br />
            one bloom at a time.
          </h2>
        </div>

        {/* Timeline */}
        <div className="relative">
          {/* Vertical line */}
          <div className="absolute top-0 bottom-0 left-8 w-px bg-ring-accent/20 lg:left-1/2 lg:-translate-x-px" />

          {/* Story items */}
          <div className="space-y-24 lg:space-y-32">
            {storyContent.map((item, index) => (
              <div
                key={index}
                className={`story-section relative flex flex-col gap-8 lg:flex-row lg:items-center lg:gap-16 ${
                  index % 2 === 0 ? "lg:flex-row" : "lg:flex-row-reverse"
                }`}
              >
                {/* Year - Large display */}
                <div
                  className={`year-display lg:w-1/2 ${
                    index % 2 === 0
                      ? "lg:pr-16 lg:text-right"
                      : "lg:pl-16 lg:text-left"
                  }`}
                >
                  <span className="text-[6rem] leading-none font-extralight text-ring-accent/20 lg:text-[8rem] xl:text-[10rem]">
                    {item.year}
                  </span>
                </div>

                {/* Timeline dot */}
                <div className="absolute top-8 left-8 z-10 h-4 w-4 -translate-x-1/2 rounded-full border-4 border-white bg-ring-accent shadow-lg lg:top-1/2 lg:left-1/2 lg:-translate-y-1/2" />

                {/* Content */}
                <div
                  className={`story-text pl-16 lg:w-1/2 lg:pl-0 ${
                    index % 2 === 0 ? "lg:pl-16" : "lg:pr-16"
                  }`}
                >
                  <span
                    className={cn(
                      tw.label,
                      "mb-4 inline-block rounded-full bg-ring-accent/10 px-3 py-1 text-ring-accent",
                    )}
                  >
                    {item.year}
                  </span>
                  <h3 className="font-serif text-2xl leading-tight font-medium text-ring-primary lg:text-3xl xl:text-4xl">
                    {item.title}
                  </h3>
                  <p className={cn(tw.bodyLg, "mt-4 text-ring-primary/65")}>
                    {item.text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
