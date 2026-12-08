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

/** Softer Lenis feel while browsing a collection chapter. */
const DETAIL_SCROLL = {
  duration: 0.85,
  lerp: 0.115,
  wheelMultiplier: 0.92,
  syncTouchLerp: 0.07,
} as const;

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
      const heroSection = root.querySelector<HTMLElement>("section");
      const storyCopy = root.querySelectorAll<HTMLElement>("[data-story-copy]");
      const storyMedia = root.querySelector<HTMLElement>("[data-story-media]");
      const storySection = root.querySelector<HTMLElement>("[data-story]");
      const productsHead = root.querySelectorAll<HTMLElement>("[data-products-head]");
      const productsSection = root.querySelector<HTMLElement>("[data-products]");
      const piecesLink = root.querySelector<HTMLAnchorElement>('a[href="#pieces"]');

      // Soften Lenis for this page; restore defaults on cleanup.
      const prev = {
        duration: lenis.options.duration,
        lerp: lenis.options.lerp,
        wheelMultiplier: lenis.options.wheelMultiplier,
        syncTouchLerp: lenis.options.syncTouchLerp,
      };
      Object.assign(lenis.options, DETAIL_SCROLL);
      const refreshId = requestAnimationFrame(() => {
        ScrollTrigger.refresh();
        if (window.location.hash === "#pieces" && productsSection) {
          lenis.scrollTo(productsSection, { immediate: true, force: true });
        }
      });

      if (prefersReducedMotion()) {
        gsap.set(
          [
            ...heroReveals,
            heroMedia,
            heroFrame,
            ...storyCopy,
            storyMedia,
            ...productsHead,
          ],
          { clearProps: "all" },
        );
        return () => {
          cancelAnimationFrame(refreshId);
          Object.assign(lenis.options, prev);
        };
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

      // Gentle hero drift as the page leaves the first viewport.
      if (heroSection && heroMedia) {
        gsap.to([heroMedia, heroFrame].filter(Boolean), {
          yPercent: 12,
          ease: "none",
          scrollTrigger: landingScrollTrigger({
            trigger: heroSection,
            start: "top top",
            end: "bottom top",
            scrub: LANDING_SCRUB.luxury,
          }),
        });
      }

      if (storySection && storyMedia) {
        gsap.set(storyMedia, { clipPath: "inset(14% 10% 14% 10%)", y: 48 });
        gsap.set(storyCopy, { autoAlpha: 0, y: 36 });

        gsap
          .timeline({
            scrollTrigger: landingScrollTrigger({
              trigger: storySection,
              start: "top 82%",
              end: "top 28%",
              scrub: LANDING_SCRUB.luxury,
            }),
          })
          .to(
            storyMedia,
            { clipPath: "inset(0% 0% 0% 0%)", y: 0, duration: 1 },
            0,
          )
          .to(
            storyCopy,
            { autoAlpha: 1, y: 0, duration: 0.85, stagger: 0.1 },
            0.1,
          );
      }

      if (productsSection && productsHead.length) {
        gsap.set(productsHead, { autoAlpha: 0, y: 32 });
        gsap.to(productsHead, {
          autoAlpha: 1,
          y: 0,
          duration: 0.95,
          stagger: 0.08,
          ease: "power3.out",
          scrollTrigger: landingScrollTrigger({
            trigger: productsSection,
            start: "top 80%",
            toggleActions: "play none none none",
          }),
        });
      }

      // Anchor CTA uses Lenis instead of a hard jump.
      const onPiecesClick = (event: MouseEvent) => {
        if (!productsSection) return;
        event.preventDefault();
        lenis.scrollTo(productsSection, {
          offset: 0,
          duration: 0.55,
          easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        });
      };
      piecesLink?.addEventListener("click", onPiecesClick);

      return () => {
        cancelAnimationFrame(refreshId);
        piecesLink?.removeEventListener("click", onPiecesClick);
        Object.assign(lenis.options, prev);
      };
    },
    { scope: rootRef, dependencies: [lenis], revertOnUpdate: true },
  );
}
