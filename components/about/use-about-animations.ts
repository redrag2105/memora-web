"use client";

import { useRef, useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { CustomEase } from "gsap/CustomEase";

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);

// Custom eases for editorial feel
CustomEase.create("editorial", "0.25, 0.1, 0.25, 1");
CustomEase.create("textReveal", "0.77, 0, 0.175, 1");

/**
 * Hero Typography Animation
 * SplitText lines sliding up from masked container
 */
export function useHeroAnimation() {
  const containerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!containerRef.current || !headingRef.current) return;

    const ctx = gsap.context(() => {
      // Split text into lines
      const split = new SplitText(headingRef.current, {
        type: "lines",
        linesClass: "overflow-hidden",
      });

      // Wrap each line content for mask animation
      split.lines.forEach((line) => {
        const wrapper = document.createElement("div");
        wrapper.innerHTML = line.innerHTML;
        wrapper.style.transform = "translateY(100%)";
        line.innerHTML = "";
        line.appendChild(wrapper);
      });

      const lineWrappers = headingRef.current?.querySelectorAll(
        ".overflow-hidden > div",
      );

      // Animate lines
      if (!lineWrappers) return;
      gsap.to(lineWrappers, {
        y: "0%",
        duration: 1.2,
        ease: "textReveal",
        stagger: 0.08,
        delay: 0.3,
      });

      // Animate clip-path on container
      gsap.fromTo(
        containerRef.current,
        { clipPath: "inset(0 0 100% 0)" },
        {
          clipPath: "inset(0 0 0% 0)",
          duration: 1.4,
          ease: "power4.out",
          delay: 0.2,
        },
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return { containerRef, headingRef };
}

/**
 * Story Section with Pinned Image
 * Image stays fixed while text scrolls
 */
export function useStoryPinAnimation() {
  const sectionRef = useRef<HTMLElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const textContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sectionRef.current || !imageContainerRef.current) return;

    const ctx = gsap.context(() => {
      // Pin the image container
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: "top top",
        end: "bottom bottom",
        pin: imageContainerRef.current,
        pinSpacing: false,
      });

      // Parallax effect on the image
      const img = imageContainerRef.current?.querySelector("img");
      if (img) {
        gsap.to(img, {
          yPercent: -15,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top bottom",
            end: "bottom top",
            scrub: 1,
          },
        });
      }

      // Fade in text paragraphs as they enter
      const paragraphs = textContainerRef.current?.querySelectorAll("p");
      paragraphs?.forEach((p) => {
        gsap.fromTo(
          p,
          { opacity: 0, y: 40 },
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: "editorial",
            scrollTrigger: {
              trigger: p,
              start: "top 85%",
              toggleActions: "play none none reverse",
            },
          },
        );
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return { sectionRef, imageContainerRef, textContainerRef };
}

/**
 * Infinite Marquee with Scroll Velocity
 * Speed increases based on scroll velocity
 */
export function useMarqueeAnimation() {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const velocityRef = useRef(1);

  useEffect(() => {
    if (!containerRef.current || !trackRef.current) return;

    const ctx = gsap.context(() => {
      // Base marquee animation
      const baseSpeed = 20; // seconds for one complete cycle
      const marquee = gsap.to(trackRef.current, {
        xPercent: -50,
        repeat: -1,
        duration: baseSpeed,
        ease: "none",
      });

      // Track scroll velocity
      let lastScroll = 0;
      let lastTime = Date.now();

      ScrollTrigger.create({
        trigger: document.body,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          const currentScroll = self.scroll();
          const currentTime = Date.now();
          const deltaTime = currentTime - lastTime;

          if (deltaTime > 0) {
            const velocity = Math.abs(currentScroll - lastScroll) / deltaTime;
            velocityRef.current = 1 + velocity * 0.5; // Scale velocity effect

            // Adjust marquee speed based on velocity
            gsap.to(marquee, {
              timeScale: Math.min(velocityRef.current, 3),
              duration: 0.3,
              ease: "power2.out",
            });
          }

          lastScroll = currentScroll;
          lastTime = currentTime;
        },
      });

      // Subtle entrance
      gsap.fromTo(
        containerRef.current,
        { opacity: 0 },
        {
          opacity: 1,
          duration: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 90%",
          },
        },
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return { containerRef, trackRef };
}

/**
 * Team/Process Grid with Parallax Reveal
 * Images reveal with mask + internal scale
 */
export function useTeamGridAnimation() {
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!gridRef.current) return;

    const ctx = gsap.context(() => {
      const items = gridRef.current?.querySelectorAll(".team-item");
      if (!items || items.length === 0) return;

      // Use batch for efficient staggered reveals
      ScrollTrigger.batch(items, {
        onEnter: (batch) => {
          gsap.fromTo(
            batch,
            {
              clipPath: "inset(100% 0 0 0)",
            },
            {
              clipPath: "inset(0% 0 0 0)",
              duration: 1,
              ease: "power3.out",
              stagger: 0.1,
            },
          );

          // Animate images inside (scale down from 1.2)
          batch.forEach((item) => {
            const img = item.querySelector("img");
            if (img) {
              gsap.fromTo(
                img,
                { scale: 1.2 },
                {
                  scale: 1,
                  duration: 1.2,
                  ease: "power2.out",
                },
              );
            }
          });
        },
        start: "top 85%",
        once: true,
      });

      // Animate team names
      const names = gridRef.current?.querySelectorAll(".team-name");
      if (!names || names.length === 0) return;
      ScrollTrigger.batch(names, {
        onEnter: (batch) => {
          gsap.fromTo(
            batch,
            { opacity: 0, y: 20 },
            {
              opacity: 1,
              y: 0,
              duration: 0.6,
              ease: "power2.out",
              stagger: 0.05,
              delay: 0.3,
            },
          );
        },
        start: "top 90%",
        once: true,
      });
    }, gridRef);

    return () => ctx.revert();
  }, []);

  return { gridRef };
}

/**
 * Subtle fade-in for section headings
 */
export function useSectionHeadingAnimation() {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!headingRef.current) return;

    const ctx = gsap.context(() => {
      const split = new SplitText(headingRef.current, {
        type: "chars",
        charsClass: "inline-block",
      });

      gsap.fromTo(
        split.chars,
        { opacity: 0, y: 30 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          ease: "power3.out",
          stagger: 0.02,
          scrollTrigger: {
            trigger: headingRef.current,
            start: "top 85%",
          },
        },
      );
    }, headingRef);

    return () => ctx.revert();
  }, []);

  return { headingRef };
}

/**
 * Stats counter animation
 */
export function useStatsAnimation() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const ctx = gsap.context(() => {
      const stats = containerRef.current?.querySelectorAll(".stat-number");

      stats?.forEach((stat) => {
        const target = parseInt(stat.getAttribute("data-value") || "0", 10);

        gsap.fromTo(
          stat,
          { textContent: 0 },
          {
            textContent: target,
            duration: 2,
            ease: "power2.out",
            snap: { textContent: 1 },
            scrollTrigger: {
              trigger: stat,
              start: "top 85%",
            },
          },
        );
      });

      // Fade in stat containers
      const items = containerRef.current?.querySelectorAll(".stat-item");
      if (!items || items.length === 0) return;
      gsap.fromTo(
        items,
        { opacity: 0, y: 30 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          ease: "power2.out",
          stagger: 0.1,
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 85%",
          },
        },
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return { containerRef };
}
