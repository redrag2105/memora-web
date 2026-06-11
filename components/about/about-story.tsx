"use client";

import { useRef, useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const storyContent = [
  {
    year: "2019",
    title: "The Beginning",
    text: "OrchidPal started in a small greenhouse in Singapore, where our founder discovered that the most beautiful orchids came from a deep understanding of their needs—not just water and light, but data, patience, and love.",
  },
  {
    year: "2021",
    title: "The Breakthrough",
    text: "After two years of research with botanists and engineers, we developed our first IoT cultivation kit. It wasn't just a product; it was a bridge between ancient horticultural wisdom and modern precision technology.",
  },
  {
    year: "2023",
    title: "Growing Together",
    text: "Today, over 50,000 orchid enthusiasts trust OrchidPal to help them nurture their blooms. Our community spans 40 countries, united by a shared passion for these extraordinary flowers.",
  },
  {
    year: "2026",
    title: "The Vision",
    text: "We're building the future of home cultivation—where AI understands your orchid's needs before you do, where every home can become a thriving greenhouse, where the art of growing becomes accessible to everyone.",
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
          <span className="text-sm font-medium tracking-[0.3em] text-stone-400 uppercase">
            Our Story
          </span>
          <h2 className="mt-4 max-w-2xl text-4xl leading-tight font-light text-stone-900 lg:text-5xl xl:text-6xl">
            A journey of growth,
            <br />
            one bloom at a time.
          </h2>
        </div>

        {/* Timeline */}
        <div className="relative">
          {/* Vertical line */}
          <div className="absolute top-0 bottom-0 left-8 w-px bg-emerald-200 lg:left-1/2 lg:-translate-x-px" />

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
                  <span className="text-[6rem] leading-none font-extralight text-emerald-500/20 lg:text-[8rem] xl:text-[10rem]">
                    {item.year}
                  </span>
                </div>

                {/* Timeline dot */}
                <div className="absolute top-8 left-8 z-10 h-4 w-4 -translate-x-1/2 rounded-full border-4 border-white bg-emerald-500 shadow-lg lg:top-1/2 lg:left-1/2 lg:-translate-y-1/2" />

                {/* Content */}
                <div
                  className={`story-text pl-16 lg:w-1/2 lg:pl-0 ${
                    index % 2 === 0 ? "lg:pl-16" : "lg:pr-16"
                  }`}
                >
                  <span className="mb-4 inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold tracking-wider text-emerald-700">
                    {item.year}
                  </span>
                  <h3 className="text-2xl leading-tight font-medium text-stone-900 lg:text-3xl xl:text-4xl">
                    {item.title}
                  </h3>
                  <p className="mt-4 text-lg leading-relaxed text-stone-600">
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
