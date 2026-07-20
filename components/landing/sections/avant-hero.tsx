"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

gsap.registerPlugin(useGSAP);

export function AvantHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from("[data-hero-title-line]", {
        y: 28,
        opacity: 0,
        duration: 0.85,
        stagger: 0.08,
      }).from(
        "[data-hero-copy]",
        { y: 14, opacity: 0, duration: 0.55 },
        "-=0.4",
      );

      gsap.fromTo(
        videoRef.current,
        { scale: 1.05 },
        { scale: 1, duration: 2.2, ease: "power2.out" },
      );
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      className="relative h-screen w-full overflow-hidden bg-[#04070c] text-white"
    >
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full scale-105 object-cover object-[72%_center] md:object-[78%_center]"
        src="/video/banner2.mp4"
        autoPlay
        loop
        muted
        playsInline
      />

      <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-black/60 via-black/25 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/25 via-transparent to-black/45" />

      <div className="relative z-10 mx-auto flex h-full w-full max-w-7xl items-center px-6 pt-20 md:px-10">
        <div className="max-w-xl md:max-w-2xl lg:max-w-[34rem]">
          <h1
            data-hero-title-line
            className="font-serif text-[clamp(2.35rem,6.8vw,4.75rem)] leading-[1.02] font-medium tracking-[-0.025em] text-white"
          >
            Precision-crafted rings,
          </h1>
          <h1
            data-hero-title-line
            className="font-serif text-[clamp(2.35rem,6.8vw,4.75rem)] leading-[1.02] font-medium tracking-[-0.025em] text-white"
          >
            directed in real-time 3D.
          </h1>

          <p
            data-hero-copy
            className="mt-5 max-w-md text-base leading-relaxed text-white/75 md:mt-6 md:text-lg"
          >
            Design comes first. Shape your ring with confidence before
            craftsmanship begins.
          </p>
        </div>
      </div>
    </section>
  );
}
