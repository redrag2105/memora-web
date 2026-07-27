"use client";

import type { RefObject } from "react";
import {
  gsap,
  prefersReducedMotion,
  ScrollTrigger,
  useGSAP,
} from "@/lib/gsap-setup";
import {
  LANDING_SCRUB,
  landingScrollTrigger,
} from "@/components/landing/landing-scroll-config";
import { useLenis } from "@/components/landing/lenis-context";

export function useCollectionDetailAnimations(
  rootRef: RefObject<HTMLElement | null>,
) {
  const lenis = useLenis();

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root || !lenis) return;

      const heroReveals = root.querySelectorAll<HTMLElement>("[data-hero-reveal]");
      const heroMedia = root.querySelector<HTMLElement>("[data-hero-media]");
      const heroFrame = root.querySelector<HTMLElement>("[data-hero-frame]");
      const storyCopy = root.querySelectorAll<HTMLElement>("[data-story-copy]");
      const storyMedia = root.querySelector<HTMLElement>("[data-story-media]");
      const storySection = root.querySelector<HTMLElement>("[data-story]");
      const productsHead = root.querySelectorAll<HTMLElement>("[data-products-head]");
      const productsSection = root.querySelector<HTMLElement>("[data-products]");
      const codaReveals = root.querySelectorAll<HTMLElement>("[data-coda-reveal]");
      const coda = root.querySelector<HTMLElement>("[data-coda]");

      if (prefersReducedMotion()) {
        gsap.set(
          [
            ...heroReveals,
            heroMedia,
            heroFrame,
            ...storyCopy,
            storyMedia,
            ...productsHead,
            ...codaReveals,
          ],
          { clearProps: "all" },
        );
        return;
      }

      gsap.set(heroReveals, {
        autoAlpha: 0,
        y: 48,
        clipPath: "inset(100% 0% 0% 0%)",
      });
      gsap.set([heroMedia, heroFrame], { autoAlpha: 0, y: 56 });
      if (heroMedia) gsap.set(heroMedia, { clipPath: "inset(100% 0% 0% 0%)" });
      if (heroFrame) gsap.set(heroFrame, { clipPath: "inset(100% 0% 0% 0%)" });

      gsap
        .timeline({ defaults: { ease: "power4.out" } })
        .to(
          heroReveals,
          {
            autoAlpha: 1,
            y: 0,
            clipPath: "inset(0% 0% 0% 0%)",
            duration: 1.05,
            stagger: 0.1,
          },
          0.2,
        )
        .to(
          [heroMedia, heroFrame],
          {
            autoAlpha: 1,
            y: 0,
            clipPath: "inset(0% 0% 0% 0%)",
            duration: 1.15,
            stagger: 0.04,
          },
          0.35,
        );

      if (storySection && storyMedia) {
        gsap.set(storyMedia, { clipPath: "inset(14% 10% 14% 10%)", y: 40 });
        gsap.set(storyCopy, { autoAlpha: 0, y: 28 });

        gsap
          .timeline({
            scrollTrigger: landingScrollTrigger({
              trigger: storySection,
              start: "top 78%",
              end: "top 32%",
              scrub: LANDING_SCRUB.smooth,
            }),
          })
          .to(
            storyMedia,
            { clipPath: "inset(0% 0% 0% 0%)", y: 0, duration: 1 },
            0,
          )
          .to(
            storyCopy,
            { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.08 },
            0.12,
          );
      }

      // Coverflow owns product cards; only reveal the section heading here.
      if (productsSection && productsHead.length) {
        gsap.set(productsHead, { autoAlpha: 0, y: 24 });
        gsap.to(productsHead, {
          autoAlpha: 1,
          y: 0,
          duration: 0.7,
          stagger: 0.06,
          ease: "power3.out",
          scrollTrigger: landingScrollTrigger({
            trigger: productsSection,
            start: "top 78%",
            toggleActions: "play none none none",
          }),
        });
      }

      if (coda && codaReveals.length) {
        gsap.set(codaReveals, { autoAlpha: 0, y: 28 });
        gsap.to(codaReveals, {
          autoAlpha: 1,
          y: 0,
          duration: 0.85,
          stagger: 0.1,
          ease: "power3.out",
          scrollTrigger: landingScrollTrigger({
            trigger: coda,
            start: "top 72%",
            toggleActions: "play none none none",
          }),
        });
      }

      requestAnimationFrame(() => ScrollTrigger.refresh());
    },
    { scope: rootRef, dependencies: [lenis], revertOnUpdate: true },
  );
}
