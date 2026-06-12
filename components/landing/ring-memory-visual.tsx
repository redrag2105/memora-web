"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";

export function RingMemoryVisual() {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!containerRef.current) return;

      gsap.fromTo(
        containerRef.current.querySelectorAll(".memory-bar"),
        { scaleY: 0.2, opacity: 0.4 },
        {
          scaleY: 1,
          opacity: 1,
          stagger: 0.06,
          duration: 1.2,
          ease: "power2.out",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 80%",
            toggleActions: "play none none reverse",
          },
        },
      );

      gsap.fromTo(
        containerRef.current.querySelector(".memory-glow"),
        { opacity: 0, scale: 0.8 },
        {
          opacity: 0.55,
          scale: 1.15,
          duration: 1.4,
          ease: "power2.out",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 80%",
            toggleActions: "play none none reverse",
          },
        },
      );
    },
    { scope: containerRef, dependencies: [] },
  );

  const bars = [12, 28, 18, 34, 22, 30, 16, 26, 20, 32, 14, 24];

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col items-center justify-center p-4"
    >
      <div className="memory-glow absolute h-28 w-28 rounded-full bg-bioring-gold/25 blur-2xl opacity-0" />

      <div className="relative flex h-24 items-end justify-center gap-[4px]">
        {bars.map((height, i) => (
          <div
            key={i}
            className="memory-bar w-[5px] origin-bottom rounded-full bg-gradient-to-t from-bioring-gold-deep to-bioring-gold"
            style={{ height }}
          />
        ))}
      </div>

      <div className="relative mt-5 flex size-16 items-center justify-center rounded-full border-2 border-bioring-gold/30 bg-white/80 shadow-inner">
        <div className="size-10 rounded-full border border-bioring-gold/40 bg-gradient-to-br from-bioring-champagne/60 to-bioring-gold/20" />
      </div>

      <div className="mt-4 flex flex-col items-center">
        <span className="text-[10px] font-bold tracking-[0.2em] text-bioring-muted uppercase">
          Memory Status
        </span>
        <p className="font-serif text-sm text-bioring-gold-deep italic">
          Voice · Fingerprint · QR
        </p>
      </div>
    </div>
  );
}
