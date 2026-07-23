"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { landingScrollTrigger } from "./landing-scroll-config";
import { useLenis } from "./lenis-context";

gsap.registerPlugin(ScrollTrigger);

export function useSectionMemoryPortalAnimation(
  sectionRef: React.RefObject<HTMLElement | null>,
) {
  const lenis = useLenis();

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section || !lenis) return;

      const visual = section.querySelector<HTMLElement>(
        ".memory-portal-visual",
      );
      const core = section.querySelector<HTMLElement>(".memory-portal-core");
      const ring = section.querySelector<HTMLElement>(".memory-portal-ring");
      const aura = section.querySelector<HTMLElement>(".memory-ring-aura");
      const text = section.querySelector<HTMLElement>(".memory-portal-text");
      const textTrack = section.querySelector<HTMLElement>(
        ".memory-portal-text-track",
      );
      const processEcho = section.querySelector<HTMLElement>(
        ".memory-process-echo",
      );
      const whiteWash =
        section.querySelector<HTMLElement>(".memory-white-wash");
      const exitGlow = section.querySelector<HTMLElement>(".memory-exit-glow");
      const cardStage =
        section.querySelector<HTMLElement>(".memory-card-stage");
      const memoryCards = gsap.utils.toArray<HTMLElement>(
        ".memory-card",
        section,
      );
      const cardTitle =
        section.querySelector<HTMLElement>(".memory-card-title");
      const titleWords = gsap.utils.toArray<HTMLElement>(
        ".memory-title-word",
        section,
      );
      const titleChars = gsap.utils.toArray<HTMLElement>(
        ".memory-title-char",
        section,
      );
      const sparkles = gsap.utils.toArray<HTMLElement>(
        ".memory-sparkle",
        section,
      );
      const clouds = section.querySelector<HTMLElement>(".memory-clouds");
      const nullableTargets = [
        visual,
        core,
        ring,
        aura,
        text,
        textTrack,
        processEcho,
        whiteWash,
        exitGlow,
        cardStage,
        cardTitle,
        clouds,
      ].filter(Boolean);

      if (!visual || !core || !ring || !text || !textTrack) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(nullableTargets, { clearProps: "all" });
        gsap.set(core, { opacity: 1 });
        gsap.set(text, { opacity: 1 });
        document.body.classList.add("memory-cursor-light");

        return () => {
          document.body.classList.remove("memory-cursor-light");
        };
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(visual, {
          scale: 0.78,
          rotationX: 0,
          z: 0,
          transformOrigin: "50% 50%",
        });
        gsap.set(core, {
          autoAlpha: 0,
          scale: 0.86,
          transformOrigin: "50% 50%",
        });
        gsap.set(ring, {
          scale: 1,
          rotation: 0,
          filter: "drop-shadow(0 34px 70px rgba(0,0,0,0.42))",
          transformOrigin: "50% 50%",
        });
        gsap.set(aura, { autoAlpha: 0, scale: 0.72 });
        gsap.set(text, { autoAlpha: 0 });
        gsap.set(textTrack, { xPercent: 48 });
        gsap.set(whiteWash, { autoAlpha: 0 });
        gsap.set(exitGlow, { autoAlpha: 0 });
        gsap.set(cardStage, {
          autoAlpha: 0,
          pointerEvents: "none",
          scale: 1.04,
        });
        gsap.set(cardTitle, { autoAlpha: 0, y: 24, scale: 0.96 });
        gsap.set(titleWords, {
          clearProps: "all",
          autoAlpha: 1,
          x: 0,
          y: 0,
          scale: 1,
          rotation: 0,
          filter: "blur(0px)",
        });
        gsap.set(titleChars, {
          autoAlpha: 1,
          x: 0,
          y: 0,
          scale: 1,
          rotation: 0,
          filter: "blur(0px)",
          transformOrigin: "50% 50%",
        });
        gsap.set(clouds, { xPercent: -2, yPercent: 1, scale: 1.04 });
        gsap.set(memoryCards, {
          autoAlpha: 0,
          y: "86vh",
          scale: 0.965,
          rotationX: 0,
          rotationY: 0,
          rotation: 0,
          z: 0,
          filter: "blur(8px)",
          transformOrigin: "50% 50%",
        });
        gsap.set(sparkles, { autoAlpha: 0, scale: 0.35 });

        const removeCardHandlers = memoryCards.map((card) => {
          const xTo = gsap.quickTo(card, "x", {
            duration: 0.52,
            ease: "power3.out",
          });
          const yTo = gsap.quickTo(card, "y", {
            duration: 0.52,
            ease: "power3.out",
          });
          const rotationXTo = gsap.quickTo(card, "rotationX", {
            duration: 0.58,
            ease: "power3.out",
          });
          const rotationYTo = gsap.quickTo(card, "rotationY", {
            duration: 0.58,
            ease: "power3.out",
          });
          const scaleTo = gsap.quickTo(card, "scale", {
            duration: 0.48,
            ease: "power3.out",
          });
          const zTo = gsap.quickTo(card, "z", {
            duration: 0.56,
            ease: "power3.out",
          });

          const onPointerEnter = () => {
            gsap.to(card, {
              borderColor: "rgba(201, 173, 122, 0.74)",
              boxShadow:
                "0 34px 92px rgba(52,119,133,0.18), 0 18px 54px rgba(201,173,122,0.16), inset 0 1px 0 rgba(255,255,255,0.98)",
              duration: 0.42,
              ease: "power3.out",
              overwrite: "auto",
            });
          };

          const onPointerMove = (event: PointerEvent) => {
            const rect = card.getBoundingClientRect();
            const relativeX = (event.clientX - rect.left) / rect.width - 0.5;
            const relativeY = (event.clientY - rect.top) / rect.height - 0.5;

            xTo(relativeX * 16);
            yTo(-13 + relativeY * 9);
            rotationXTo(relativeY * -5.5);
            rotationYTo(relativeX * 7);
            scaleTo(1.026);
            zTo(18);
          };

          const onPointerLeave = () => {
            xTo(0);
            yTo(-10);
            rotationXTo(0);
            rotationYTo(0);
            scaleTo(1);
            zTo(0);

            gsap.to(card, {
              borderColor: "rgba(217, 195, 149, 0.45)",
              boxShadow:
                "0 26px 80px rgba(52,119,133,0.12), 0 10px 40px rgba(201,173,122,0.09), inset 0 1px 0 rgba(255,255,255,0.94)",
              duration: 0.58,
              ease: "power3.out",
              overwrite: "auto",
            });
          };

          card.addEventListener("pointerenter", onPointerEnter);
          card.addEventListener("pointermove", onPointerMove);
          card.addEventListener("pointerleave", onPointerLeave);

          return () => {
            card.removeEventListener("pointerenter", onPointerEnter);
            card.removeEventListener("pointermove", onPointerMove);
            card.removeEventListener("pointerleave", onPointerLeave);
          };
        });

        // ĐÃ ĐIỀU CHỈNH THỜI GIAN VÀ ĐỘ TRỄ KHI CUỘN
        const reverseRainCardDuration = 3.6;
        const reverseRainCardGap = 0.72;
        const reverseRainTotalDuration =
          memoryCards.length * reverseRainCardDuration +
          Math.max(0, memoryCards.length - 1) * reverseRainCardGap;

        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: landingScrollTrigger({
            trigger: section,
            start: "top top",
            end: "bottom bottom",
            scrub: 1.15,
            refreshPriority: -3,
            onUpdate: (self) => {
              document.body.classList.toggle(
                "memory-cursor-light",
                self.progress >= 0.64,
              );
            },
            onLeave: () => {
              document.body.classList.remove("memory-cursor-light");
            },
            onLeaveBack: () => {
              document.body.classList.remove("memory-cursor-light");
            },
          }),
        });

        timeline
          .to(visual, { scale: 1.02, duration: 0.2 }, 0)
          .to(aura, { autoAlpha: 1, scale: 1.14, duration: 0.22 }, 0.06)
          .to(ring, { rotation: 360, duration: 0.72 }, 0.06)
          .to(core, { autoAlpha: 1, scale: 1, duration: 0.16 }, 0.2)
          .to(visual, { scale: 1.72, z: 130, duration: 0.54 }, 0.18)
          .to(text, { autoAlpha: 1, duration: 0.08 }, 0.26)
          .to(textTrack, { xPercent: -66, duration: 0.5 }, 0.26)
          .to(text, { autoAlpha: 0, duration: 0.08 }, 0.7)
          .to(visual, { scale: 5.9, z: 340, duration: 0.22 }, 0.72)
          .to(core, { scale: 1.14, duration: 0.18 }, 0.74)
          .to(whiteWash, { autoAlpha: 1, duration: 0.16 }, 0.74)
          .to(processEcho, { autoAlpha: 0, duration: 0.16 }, 0.76)
          .to(exitGlow, { autoAlpha: 1, duration: 0.16 }, 0.76)
          .to(ring, { autoAlpha: 0, duration: 0.12 }, 0.78)
          .set(cardStage, { pointerEvents: "none" }, 0.8)
          .to(cardStage, { autoAlpha: 1, scale: 1, duration: 0.16 }, 0.8)
          .to(
            clouds,
            { xPercent: 2, yPercent: -1, scale: 1, duration: 0.36 },
            0.8,
          )
          .to(cardTitle, { autoAlpha: 1, y: 0, scale: 1, duration: 0.18 }, 0.82)
          .to(
            sparkles,
            {
              autoAlpha: 0.9,
              scale: 1,
              y: (index) => (index % 2 === 0 ? -18 : 16),
              duration: 0.24,
              stagger: 0.025,
            },
            0.84,
          )
          .addLabel("reverseRain", 0.88)
          .set(
            memoryCards,
            {
              autoAlpha: 0,
              y: "86vh",
              scale: 0.965,
              filter: "blur(8px)",
            },
            "reverseRain",
          );

        memoryCards.forEach((card, index) => {
          const cardStart =
            index * (reverseRainCardDuration + reverseRainCardGap);

          timeline
            .set(
              card,
              {
                autoAlpha: 0,
                y: "86vh",
                x: index % 2 === 0 ? -18 : 18,
                scale: 0.965,
                rotation: index % 2 === 0 ? -1.8 : 1.8,
                filter: "blur(8px)",
                zIndex: 50 + index,
              },
              `reverseRain+=${cardStart}`,
            )
            .to(
              card,
              {
                autoAlpha: 0.92,
                y: "24vh",
                x: index % 2 === 0 ? -6 : 6,
                scale: 0.992,
                rotation: index % 2 === 0 ? -0.55 : 0.55,
                filter: "blur(0px)",
                duration: reverseRainCardDuration * 0.32,
                ease: "power2.inOut", // ĐÃ ĐIỀU CHỈNH GIA TỐC MƯỢT HƠN
              },
              `reverseRain+=${cardStart}`,
            )
            .to(
              card,
              {
                autoAlpha: 1,
                y: "-20vh",
                x: 0,
                scale: 1,
                rotation: 0,
                duration: reverseRainCardDuration * 0.42,
                ease: "sine.inOut",
              },
              `reverseRain+=${cardStart + reverseRainCardDuration * 0.28}`,
            )
            .to(
              card,
              {
                autoAlpha: 0,
                y: "-92vh",
                x: index % 2 === 0 ? 10 : -10,
                scale: 0.985,
                rotation: index % 2 === 0 ? 0.65 : -0.65,
                filter: "blur(7px)",
                duration: reverseRainCardDuration * 0.34,
                ease: "power2.inOut",
              },
              `reverseRain+=${cardStart + reverseRainCardDuration * 0.66}`,
            )
            .set(
              card,
              { autoAlpha: 0, filter: "blur(0px)" },
              `reverseRain+=${cardStart + reverseRainCardDuration}`,
            );
        });

        timeline
          .to(
            sparkles,
            { scale: 1.22, autoAlpha: 0.58, duration: 0.12 },
            `reverseRain+=${Math.max(0, reverseRainTotalDuration - 0.08)}`,
          )
          .to(section, { backgroundColor: "#ffffff", duration: 0.08 }, "<");

        if (titleChars.length) {
          timeline
            .addLabel("memoryToCta", `reverseRain+=${reverseRainTotalDuration}`)
            .set(cardStage, { pointerEvents: "none" }, "memoryToCta")
            .to(
              memoryCards,
              {
                autoAlpha: 0,
                duration: 0.04,
                ease: "none",
              },
              "memoryToCta",
            )
            .to(
              titleChars,
              {
                x: (index) => {
                  const midpoint = (titleChars.length - 1) / 2;
                  const direction = index - midpoint;
                  return direction * 9;
                },
                y: -34,
                rotation: (index) => (index % 2 === 0 ? -3 : 3),
                scale: (index) => 1.1 + (index % 3) * 0.035,
                duration: 0.2,
                ease: "back.out(1.35)",
                stagger: { each: 0.025, from: "center" },
              },
              "memoryToCta+=0.01",
            )
            .to(
              sparkles,
              {
                autoAlpha: 0,
                duration: 0.18,
                ease: "power1.inOut",
              },
              "memoryToCta",
            )
            .to(
              titleChars,
              {
                x: (index) => {
                  const midpoint = (titleChars.length - 1) / 2;
                  return (
                    (index - midpoint) * Math.min(34, window.innerWidth * 0.028)
                  );
                },
                y: -window.innerHeight * 0.18,
                scale: (index) => 2.25 + (index % 4) * 0.16,
                rotation: (index) => (index % 2 === 0 ? -12 : 12),
                autoAlpha: 0,
                duration: 0.46,
                ease: "power2.inOut",
                stagger: { each: 0.012, from: "center" },
              },
              "memoryToCta+=0.22",
            )
            .to(
              cardTitle,
              {
                autoAlpha: 0,
                duration: 0.18,
                ease: "power1.inOut",
              },
              "memoryToCta+=0.46",
            )
            .to(cardStage, { autoAlpha: 0, duration: 0.18 }, "memoryToCta+=0.72");
        }

        requestAnimationFrame(() => ScrollTrigger.refresh());

        return () => {
          removeCardHandlers.forEach((remove) => remove());
        };
      });

      return () => {
        document.body.classList.remove("memory-cursor-light");
        mm.revert();
      };
    },
    { scope: sectionRef, dependencies: [lenis], revertOnUpdate: true },
  );
}
