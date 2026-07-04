"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  BIORING_TRAVEL_COMPLETE,
  HERO_TITLE,
  HERO_TAGLINE,
} from "../hero-config";
import { configureLandingScroll } from "../lib/landing-scroll-config";

gsap.registerPlugin(useGSAP);

const MOUSE = {
  bgX: 56,
  bgY: 28,
  titleX: -22,
  letterSpread: 14,
  duration: 0.95,
  ease: "power2.out",
  idleMs: 1600,
} as const;

type MotionRefs = {
  containerRef: React.RefObject<HTMLElement | null>;
  backgroundRef: React.RefObject<HTMLElement | null>;
  titleWrapRef: React.RefObject<HTMLElement | null>;
  titleRef: React.RefObject<HTMLElement | null>;
  taglineRef: React.RefObject<HTMLElement | null>;
};

export function useOccupiedHeroMotion({
  containerRef,
  backgroundRef,
  titleWrapRef,
  titleRef,
  taglineRef,
}: MotionRefs) {
  const introCompleteRef = useRef(false);
  const heroVisibleRef = useRef(true);
  const mouseRef = useRef({ x: 0, y: 0 });
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useGSAP(
    () => {
      const container = containerRef.current;
      const background = backgroundRef.current;
      const titleWrap = titleWrapRef.current;
      const title = titleRef.current;
      const tagline = taglineRef.current;

      if (!container || !background || !titleWrap || !title || !tagline) return;

      const letters = gsap.utils.toArray<HTMLSpanElement>(
        "[data-occupied-letter]",
        title,
      );

      if (!letters.length) return;

      const ctx = gsap.context(() => {
        const bgXTo = gsap.quickTo(background, "x", {
          duration: MOUSE.duration,
          ease: MOUSE.ease,
        });
        const bgYTo = gsap.quickTo(background, "y", {
          duration: MOUSE.duration,
          ease: MOUSE.ease,
        });
        const titleXTo = gsap.quickTo(title, "x", {
          duration: MOUSE.duration * 0.92,
          ease: MOUSE.ease,
        });
        const letterXTos = letters.map((letter) =>
          gsap.quickTo(letter, "x", {
            duration: MOUSE.duration * 0.88,
            ease: MOUSE.ease,
          }),
        );

        background.style.willChange = "transform";
        titleWrap.style.willChange = "transform";
        title.style.willChange = "transform, letter-spacing";
        letters.forEach((letter) => {
          letter.style.willChange = "transform, opacity";
        });

        const applyMouse = (nx: number, ny: number) => {
          mouseRef.current.x = nx;
          mouseRef.current.y = ny;

          bgXTo(nx * MOUSE.bgX);
          bgYTo(ny * MOUSE.bgY);
          titleXTo(nx * MOUSE.titleX);

          const center = (letters.length - 1) / 2;
          letters.forEach((letter, index) => {
            letterXTos[index]((index - center) * nx * MOUSE.letterSpread);
          });
        };

        const springBack = () => applyMouse(0, 0);

        const onMouseMove = (event: MouseEvent) => {
          if (!introCompleteRef.current || !heroVisibleRef.current) return;

          const nx = (event.clientX / window.innerWidth - 0.5) * 2;
          const ny = (event.clientY / window.innerHeight - 0.5) * 2;
          applyMouse(nx, ny);

          if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
          idleTimerRef.current = setTimeout(springBack, MOUSE.idleMs);
        };

        const onMouseLeave = () => {
          if (!introCompleteRef.current) return;
          if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
          springBack();
        };

        gsap.set(titleWrap, {
          left: "50%",
          top: "50%",
          xPercent: -50,
          yPercent: -50,
          x: 0,
          y: 0,
          scale: 1,
          rotateZ: 0,
          skewX: 0,
          opacity: 0,
        });

        gsap.set(letters, {
          opacity: 0,
          y: 36,
          x: (index) => -72 - index * 10,
          rotateZ: (index) => gsap.utils.mapRange(0, letters.length - 1, -10, 10, index),
        });

        gsap.set(tagline, { opacity: 0, y: 14 });

        const introTl = gsap.timeline({
          defaults: { ease: "power3.out" },
          delay: 0.2,
          onComplete: () => {
            introCompleteRef.current = true;
          },
        });

        introTl.addLabel("start", 0);

        introTl.fromTo(
          background,
          { scale: 1.16, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 2.6,
            ease: "expo.out",
          },
          "start",
        );

        introTl.from(
          ".occupied-grid-line",
          {
            scaleY: 0,
            opacity: 0,
            transformOrigin: "top center",
            duration: 1.8,
            stagger: {
              each: 0.1,
              ease: "power2.inOut",
            },
            ease: "expo.inOut",
          },
          "start+=0.15",
        );

        introTl.to(
          titleWrap,
          {
            opacity: 1,
            duration: 0.6,
            ease: "power2.out",
          },
          "start+=0.3",
        );

        introTl.to(
          letters,
          {
            opacity: 1,
            y: 0,
            x: 0,
            rotateZ: 0,
            duration: 1.35,
            stagger: {
              each: 0.085,
              from: "center",
              ease: "power3.out",
            },
            ease: "expo.out",
          },
          "start+=0.45",
        );

        introTl.to(
          tagline,
          {
            opacity: 1,
            y: 0,
            duration: 1.1,
            ease: "power2.out",
          },
          "start+=1.15",
        );

        introTl.addLabel("travel", "+=0.5");

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const wrapRect = titleWrap.getBoundingClientRect();
        const finalScale = 0.36;
        const scaledHalfW = (wrapRect.width * finalScale) / 2;
        const scaledHalfH = (wrapRect.height * finalScale) / 2;
        const headerClearance = 112;

        const endCenterX = vw - vw * 0.07 - scaledHalfW;
        const endCenterY = headerClearance + scaledHalfH;
        const deltaX = endCenterX - vw / 2;
        const deltaY = endCenterY - vh / 2;

        const driftTl = gsap.timeline();

        driftTl.to(
          titleWrap,
          {
            x: deltaX,
            y: deltaY,
            scale: finalScale,
            duration: 3.4,
            ease: "power2.inOut",
          },
          0,
        );

        driftTl.to(
          tagline,
          {
            opacity: 0,
            y: -6,
            duration: 0.9,
            ease: "power2.in",
          },
          0,
        );

        driftTl.to(
          title,
          {
            letterSpacing: "0.1em",
            duration: 1.8,
            ease: "power1.inOut",
          },
          0,
        );

        driftTl.to(
          title,
          {
            letterSpacing: "0.06em",
            duration: 1.6,
            ease: "power2.out",
          },
          1.8,
        );

        driftTl.to(
          background,
          {
            x: 8,
            y: -5,
            duration: 3.4,
            ease: "power1.inOut",
          },
          0,
        );

        driftTl.to(
          background,
          {
            x: 0,
            y: 0,
            duration: 1.6,
            ease: "power2.out",
          },
          2.6,
        );

        driftTl.eventCallback("onComplete", () => {
          window.dispatchEvent(new CustomEvent(BIORING_TRAVEL_COMPLETE));
        });

        introTl.add(driftTl, "travel");

        introTl.from(
          ".occupied-nav-link",
          {
            opacity: 0,
            y: -10,
            duration: 1.4,
            stagger: {
              each: 0.12,
              ease: "power1.out",
            },
            ease: "power2.out",
          },
          "travel+=1.4",
        );

        introTl.from(
          ".occupied-bottom-line",
          {
            scaleX: 0,
            opacity: 0,
            transformOrigin: "left center",
            duration: 1.8,
            stagger: 0.1,
            ease: "power2.inOut",
          },
          "travel+=2",
        );

        configureLandingScroll();

        const heroObserver = new IntersectionObserver(
          ([entry]) => {
            heroVisibleRef.current = entry.isIntersecting;
            if (!entry.isIntersecting) springBack();
          },
          { threshold: 0.05 },
        );
        heroObserver.observe(container);

        window.addEventListener("mousemove", onMouseMove, { passive: true });
        document.documentElement.addEventListener("mouseleave", onMouseLeave);

        return () => {
          heroObserver.disconnect();
          introTl.kill();
          if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
          window.removeEventListener("mousemove", onMouseMove);
          document.documentElement.removeEventListener("mouseleave", onMouseLeave);
          introCompleteRef.current = false;
          background.style.willChange = "auto";
          titleWrap.style.willChange = "auto";
          title.style.willChange = "auto";
          letters.forEach((letter) => {
            letter.style.willChange = "auto";
          });
        };
      }, container);

      return () => ctx.revert();
    },
    { scope: containerRef, dependencies: [] },
  );
}
