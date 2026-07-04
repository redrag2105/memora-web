"use client";

import { useEffect, type RefObject } from "react";
import gsap from "gsap";

export function AnimatedCheckmark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 52 52" className={className} fill="none" aria-hidden>
      <circle cx="26" cy="26" r="24" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2" />
      <path
        d="M14 27.5l8 8L38 18.5"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function useSuccessAnimations(containerRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!containerRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from(".success-heading, .success-subheading, .success-cta, .order-card, .order-detail-item", {
        y: 22,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: "power3.out",
      });
    }, containerRef);

    return () => ctx.revert();
  }, [containerRef]);
}

export function useFloatingParticles(
  containerRef: RefObject<HTMLElement | null>,
  count = 12,
) {
  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const particles: HTMLSpanElement[] = [];

    for (let i = 0; i < count; i += 1) {
      const particle = document.createElement("span");
      particle.style.position = "absolute";
      particle.style.width = "6px";
      particle.style.height = "6px";
      particle.style.borderRadius = "9999px";
      particle.style.background = "rgba(182,155,122,0.18)";
      particle.style.left = `${10 + ((i * 17) % 80)}%`;
      particle.style.top = `${12 + ((i * 11) % 70)}%`;
      particle.style.pointerEvents = "none";
      particle.style.filter = "blur(0.3px)";
      particle.style.zIndex = "0";
      container.appendChild(particle);
      particles.push(particle);

      gsap.to(particle, {
        y: i % 2 === 0 ? -18 : 18,
        x: i % 3 === 0 ? 10 : -10,
        duration: 3 + (i % 4),
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    }

    return () => {
      particles.forEach((particle) => particle.remove());
    };
  }, [containerRef, count]);
}
