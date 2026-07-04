"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { HERO_NAV_LINKS } from "../hero-config";
import { scrollToSection } from "../lib/scroll-to-section";

gsap.registerPlugin(useGSAP);

export function HeroNav() {
  const navRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const links = gsap.utils.toArray<HTMLButtonElement>(
        "[data-nav-link]",
        navRef.current,
      );

      const cleanups: Array<() => void> = [];

      links.forEach((link) => {
        const underline = link.querySelector<HTMLElement>("[data-nav-underline]");
        if (!underline) return;

        gsap.set(underline, { scaleX: 0, transformOrigin: "center center" });

        const onEnter = () => {
          gsap.to(link, {
            color: "#B69B7A",
            letterSpacing: "0.34em",
            y: -1,
            duration: 0.45,
            ease: "power2.out",
          });
          gsap.to(underline, {
            scaleX: 1,
            duration: 0.5,
            ease: "power3.out",
          });
        };

        const onLeave = () => {
          gsap.to(link, {
            color: "rgba(182, 155, 122, 0.65)",
            letterSpacing: "0.28em",
            y: 0,
            duration: 0.4,
            ease: "power2.out",
          });
          gsap.to(underline, {
            scaleX: 0,
            duration: 0.35,
            ease: "power2.in",
          });
        };

        link.addEventListener("mouseenter", onEnter);
        link.addEventListener("mouseleave", onLeave);
        link.addEventListener("focus", onEnter);
        link.addEventListener("blur", onLeave);

        cleanups.push(() => {
          link.removeEventListener("mouseenter", onEnter);
          link.removeEventListener("mouseleave", onLeave);
          link.removeEventListener("focus", onEnter);
          link.removeEventListener("blur", onLeave);
        });
      });

      return () => {
        cleanups.forEach((cleanup) => cleanup());
      };
    },
    { scope: navRef },
  );

  return (
    <header
      ref={navRef}
      className="absolute inset-x-0 top-0 z-40 grid h-24 grid-cols-2 items-center px-5 md:px-10"
    >
      {HERO_NAV_LINKS.map((link, index) => (
        <div
          key={link.label}
          className={`flex justify-center ${index > 0 ? "border-l border-ring-accent/12" : ""}`}
        >
          <button
            type="button"
            data-nav-link
            onClick={() => scrollToSection(link.href)}
            className="occupied-nav-link group relative cursor-pointer font-sans-bold text-[10px] tracking-[0.28em] text-ring-accent/65 uppercase md:text-[11px]"
          >
            {link.label}
            <span
              data-nav-underline
              className="pointer-events-none absolute -bottom-1.5 left-1/2 h-px w-[calc(100%+8px)] -translate-x-1/2 bg-ring-accent"
              aria-hidden
            />
          </button>
        </div>
      ))}
    </header>
  );
}
