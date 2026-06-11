"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";

interface GsapLoaderProps {
  theme?: "light" | "dark";
  fullScreen?: boolean;
}

export function GsapLoader({ theme = "light", fullScreen = true }: GsapLoaderProps) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.fromTo(
        ".loader-logo-wrap",
        { y: 4, scale: 0.98 },
        {
          y: -4,
          scale: 1.02,
          repeat: -1,
          yoyo: true,
          duration: 1.8,
          ease: "sine.inOut",
        },
      );

      gsap.to(".loader-logo-star", {
        rotate: 360,
        repeat: -1,
        duration: 5.5,
        ease: "none",
        transformOrigin: "50% 50%",
      });

      gsap.to(".loader-glow", {
        opacity: 0.55,
        scale: 1.08,
        repeat: -1,
        yoyo: true,
        duration: 1.6,
        ease: "sine.inOut",
      });

      gsap.to(".loader-logo-text", {
        opacity: 0.82,
        repeat: -1,
        yoyo: true,
        duration: 1.6,
        ease: "sine.inOut",
      });
    },
    { scope },
  );

  const isDark = theme === "dark";

  return (
    <div
      ref={scope}
      className={`${fullScreen ? "fixed inset-0" : "w-full"} z-100 flex items-center justify-center ${
        isDark
          ? "bg-[#050508] text-white"
          : "bg-linear-to-b from-[#f8f4ec] via-paper to-[#f6f0e6] text-[#1f372c]"
      }`}
    >
      <div className="relative flex flex-col items-center gap-6 px-6 py-10 text-center">
        <div
          className={`loader-glow absolute -z-10 h-36 w-36 rounded-full blur-3xl ${
            isDark ? "bg-orchid-main/35" : "bg-orchid-main/20"
          }`}
        />

        <div className="loader-logo-wrap flex items-center gap-3">
          <span className="loader-logo-star font-serif text-5xl leading-none text-orchid-main italic">
            *
          </span>
          <span
            className={`loader-logo-text text-[2.1rem] font-bold tracking-tight ${
              isDark ? "text-[#5bc17f]" : "text-[#368358]"
            }`}
          >
            OrchidPal
          </span>
        </div>

      </div>
    </div>
  );
}
