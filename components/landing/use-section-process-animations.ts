"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LANDING_SCRUB, landingScrollTrigger } from "./landing-scroll-config";
import { useLenis } from "./lenis-context";
import { BIORING_EASE_OUT } from "./bioring-motion";

gsap.registerPlugin(ScrollTrigger);

const STORY_COORDS = ["12.04N", "21.07E", "44.18N", "88.03E"] as const;

export function useSectionProcessAnimations(
  sectionRef: React.RefObject<HTMLElement | null>,
) {
  const lenis = useLenis();

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section || !lenis) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        const allStoryElements = section.querySelectorAll(
          ".promo-journey-head *, .story-chapter, .story-card, .story-card-image, .story-mobile-card, .story-mobile-card-image, .story-route, .story-map-node, .story-progress-segment, .story-secret, .story-scanline, .story-orbit, .story-stage-frame",
        );

        gsap.set(allStoryElements, {
          clearProps: "all",
          autoAlpha: 1,
          x: 0,
          y: 0,
          scale: 1,
          rotation: 0,
          rotationX: 0,
          rotationY: 0,
        });
      });

      mm.add(
        "(max-width: 1023px) and (prefers-reduced-motion: no-preference)",
        () => {
          const revealItems = gsap.utils.toArray<HTMLElement>(
            ".promo-journey-head, .story-chapter",
            section,
          );

          gsap.set(
            ".story-card, .story-card-image, .story-route, .story-map-node, .story-progress-segment, .story-secret, .story-scanline, .story-orbit, .story-stage-frame",
            { clearProps: "all" },
          );

          gsap.fromTo(
            revealItems,
            { autoAlpha: 0, y: 28 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.8,
              ease: BIORING_EASE_OUT,
              stagger: 0.08,
              scrollTrigger: landingScrollTrigger({
                trigger: section,
                start: "top 78%",
                toggleActions: "play none none none",
              }),
            },
          );

          gsap.fromTo(
            ".story-mobile-card",
            { autoAlpha: 0, y: 22, scale: 0.98 },
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.7,
              ease: BIORING_EASE_OUT,
              stagger: 0.08,
              scrollTrigger: landingScrollTrigger({
                trigger: section,
                start: "top 74%",
                toggleActions: "play none none none",
              }),
            },
          );

          gsap.fromTo(
            ".story-mobile-card-image",
            { scale: 1.08 },
            {
              scale: 1,
              duration: 1,
              ease: BIORING_EASE_OUT,
              stagger: 0.08,
              scrollTrigger: landingScrollTrigger({
                trigger: section,
                start: "top 74%",
                toggleActions: "play none none none",
              }),
            },
          );
        },
      );

      mm.add(
        "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
        () => {
          const head = section.querySelector<HTMLElement>(
            ".promo-journey-head",
          );
          const chapters = gsap.utils.toArray<HTMLElement>(
            ".story-chapter",
            section,
          );
          const cards = gsap.utils.toArray<HTMLElement>(".story-card", section);
          const cardImages = gsap.utils.toArray<HTMLElement>(
            ".story-card-image",
            section,
          );
          const segments = gsap.utils.toArray<HTMLElement>(
            ".story-progress-segment",
            section,
          );
          const nodes = gsap.utils.toArray<SVGElement>(
            ".story-map-node",
            section,
          );
          const route = section.querySelector<SVGPathElement>(".story-route");
          const coordinate =
            section.querySelector<HTMLElement>(".story-coordinate");
          const frame =
            section.querySelector<HTMLElement>(".story-stage-frame");
          const secret = section.querySelector<HTMLElement>(".story-secret");
          const scanline =
            section.querySelector<HTMLElement>(".story-scanline");
          const orbits = gsap.utils.toArray<HTMLElement>(
            ".story-orbit",
            section,
          );

          if (head) {
            const label = head.querySelector<HTMLElement>(".promo-head-label");
            const title = head.querySelector<HTMLElement>(".promo-head-title");

            gsap
              .timeline({
                scrollTrigger: landingScrollTrigger({
                  trigger: head,
                  start: "top 84%",
                  toggleActions: "play none none none",
                }),
              })
              .fromTo(
                label,
                { autoAlpha: 0, y: 16 },
                { autoAlpha: 1, y: 0, duration: 0.65, ease: BIORING_EASE_OUT },
              )
              .fromTo(
                title,
                { autoAlpha: 0, y: 34 },
                { autoAlpha: 1, y: 0, duration: 1, ease: BIORING_EASE_OUT },
                "-=0.35",
              );
          }

          if (!route || !chapters.length || !cards.length) return;

          const routeLength = route.getTotalLength();
          const sceneCount = chapters.length;
          let activeScene = -1;

          gsap.set(route, {
            strokeDasharray: routeLength,
            strokeDashoffset: routeLength,
          });
          gsap.set(chapters, { autoAlpha: 0, y: 34 });
          gsap.set(chapters[0], { autoAlpha: 1, y: 0 });
          gsap.set(segments, {
            scaleX: 0.08,
            backgroundColor: "rgba(250,248,245,0.16)",
          });
          gsap.set(segments[0], {
            scaleX: 1,
            backgroundColor: "rgba(220,201,160,0.78)",
          });
          gsap.set(nodes, { scale: 0.72, transformOrigin: "center center" });
          gsap.set(nodes[0], { scale: 1.2 });
          gsap.set(cards, {
            autoAlpha: 0.38,
            scale: 0.82,
            rotationX: 8,
            rotationY: -10,
            y: 42,
            filter: "blur(1px)",
            transformOrigin: "center center",
          });
          gsap.set(cards[0], {
            autoAlpha: 1,
            scale: 1,
            rotationX: 0,
            rotationY: 0,
            y: 0,
            filter: "blur(0px)",
          });
          gsap.set(cardImages, { scale: 1.16, filter: "blur(1.4px)" });
          gsap.set(cardImages[0], { filter: "blur(0px)" });
          gsap.set(frame, {
            scale: 0.96,
            rotationY: -7,
            transformOrigin: "center center",
          });
          gsap.set(secret, { autoAlpha: 0.72, y: 24, rotation: -4 });
          gsap.set(scanline, { scaleX: 0.25, autoAlpha: 0.5 });

          const showScene = (index: number) => {
            if (index === activeScene) return;
            activeScene = index;

            chapters.forEach((chapter, chapterIndex) => {
              gsap.to(chapter, {
                autoAlpha: chapterIndex === index ? 1 : 0,
                y: chapterIndex === index ? 0 : chapterIndex < index ? -26 : 26,
                duration: 0.38,
                ease: BIORING_EASE_OUT,
                overwrite: true,
              });
            });

            cards.forEach((card, cardIndex) => {
              const isActive = cardIndex === index;

              gsap.to(card, {
                autoAlpha: isActive ? 1 : 0.34,
                scale: isActive ? 1 : 0.84,
                rotationX: isActive ? 0 : cardIndex < index ? -8 : 8,
                rotationY: isActive ? 0 : cardIndex < index ? 10 : -10,
                y: isActive ? 0 : cardIndex < index ? -42 : 42,
                filter: isActive ? "blur(0px)" : "blur(1px)",
                zIndex: isActive ? 40 : 12 + cardIndex,
                duration: 0.54,
                ease: BIORING_EASE_OUT,
                overwrite: true,
              });
            });

            cardImages.forEach((image, imageIndex) => {
              const isActive = imageIndex === index;

              gsap.to(image, {
                filter: isActive ? "blur(0px)" : "blur(1.4px)",
                scale: isActive ? 1.04 : 1.12,
                duration: 0.54,
                ease: BIORING_EASE_OUT,
                overwrite: true,
              });
            });

            segments.forEach((segment, segmentIndex) => {
              gsap.to(segment, {
                scaleX: segmentIndex <= index ? 1 : 0.08,
                backgroundColor:
                  segmentIndex <= index
                    ? "rgba(220,201,160,0.78)"
                    : "rgba(250,248,245,0.16)",
                duration: 0.38,
                ease: BIORING_EASE_OUT,
                overwrite: true,
              });
            });

            nodes.forEach((node, nodeIndex) => {
              gsap.to(node, {
                scale:
                  nodeIndex === index ? 1.2 : nodeIndex < index ? 0.92 : 0.72,
                autoAlpha: nodeIndex <= index ? 1 : 0.55,
                duration: 0.38,
                ease: BIORING_EASE_OUT,
                overwrite: true,
              });
            });

            if (coordinate)
              coordinate.textContent = STORY_COORDS[index] ?? STORY_COORDS[0];
          };

          const storyTl = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: landingScrollTrigger({
              trigger: section,
              start: "top top",
              end: "bottom bottom",
              scrub: LANDING_SCRUB.tight,
              refreshPriority: -4,
              onUpdate: (self) => {
                const index = Math.min(
                  sceneCount - 1,
                  Math.floor(self.progress * sceneCount),
                );
                showScene(index);
              },
            }),
          });

          storyTl
            .to(route, { strokeDashoffset: 0, duration: 1 }, 0)
            .to(frame, { rotationY: 6, scale: 1.02, duration: 1 }, 0)
            .to(
              scanline,
              { xPercent: 92, scaleX: 0.7, autoAlpha: 0.18, duration: 1 },
              0,
            )
            .to(secret, { y: -18, rotation: 4, autoAlpha: 1, duration: 1 }, 0)
            .to(
              orbits,
              {
                rotation: (index) => (index % 2 === 0 ? 22 : -18),
                duration: 1,
              },
              0,
            )
            .to(cardImages, { scale: 1, duration: 1 }, 0);

          showScene(0);
          requestAnimationFrame(() => ScrollTrigger.refresh());
        },
      );

      return () => mm.revert();
    },
    { scope: sectionRef, dependencies: [lenis], revertOnUpdate: true },
  );
}
