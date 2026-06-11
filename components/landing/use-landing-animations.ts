import * as THREE from "three";
import { gsap, useGSAP, ScrollTrigger, SplitText } from "@/lib/gsap-setup";

export const useLandingAnimations = (
  containerRef: React.RefObject<HTMLDivElement | null>,
  model: THREE.Group | null,
) => {
  // === HOOK 1: UI ANIMATIONS (Keep existing logic) ===
  useGSAP(
    () => {
      // 1. Headers
      const headings = gsap.utils.toArray<HTMLElement>(".reveal-text");
      headings.forEach((h) => {
        try {
          const split = new SplitText(h, { type: "lines, chars" });
          gsap.set(h, { autoAlpha: 1 });
          gsap.fromTo(
            split.chars,
            { opacity: 0, y: 40, rotateX: -90 },
            {
              opacity: 1,
              y: 0,
              rotateX: 0,
              stagger: 0.02,
              duration: 1.2,
              ease: "back.out(1.7)",
              scrollTrigger: {
                trigger: h,
                start: "top 85%",
                toggleActions: "play none none reverse",
              },
            },
          );
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (e) {
          gsap.fromTo(
            h,
            { opacity: 0, y: 50, autoAlpha: 0 },
            {
              opacity: 1,
              y: 0,
              autoAlpha: 1,
              duration: 1,
              scrollTrigger: { trigger: h, start: "top 85%" },
            },
          );
        }
      });

      // 2. Content Fade Ups
      const fadeElements = gsap.utils.toArray<HTMLElement>(".fade-in-up");
      fadeElements.forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 50, autoAlpha: 0 },
          {
            opacity: 1,
            y: 0,
            autoAlpha: 1,
            duration: 1,
            ease: "power3.out",
            scrollTrigger: {
              trigger: el,
              start: "top 90%",
              toggleActions: "play none none reverse",
            },
          },
        );
      });

      // 3. Video Growth to Full Screen (Must be defined BEFORE Horizontal Scroll for correct Y-axis calculations)
      gsap.fromTo(
        ".video-container",
        {
          width: "90%",
          height: "60vh",
          borderRadius: "2rem",
        },
        {
          width: "100vw",
          height: "100vh",
          borderRadius: "0rem",
          ease: "none",
          scrollTrigger: {
            trigger: ".video-section",
            start: "top top",
            end: "+=100%",
            scrub: true,
            pin: true,
            onUpdate: (self) => {
              gsap.to(".video-header", {
                opacity: 1 - self.progress * 2,
                y: -50 * self.progress,
                duration: 0,
              });
            },
          },
        },
      );

      // 4. Horizontal Scroll (clean implementation: pins immediately at top, then scrolls horizontally)
      const wrapper = document.querySelector<HTMLElement>(".horizontal-wrapper");
      const sections = gsap.utils.toArray<HTMLElement>(".horizontal-panel");

      if (wrapper && sections.length > 1) {
        const horizontalPanelCount = sections.length - 1;

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: wrapper,
            start: "top top", // Pins exactly when the top of the wrapper hits the top of the viewport
            end: () => "+=" + wrapper.offsetWidth * horizontalPanelCount,
            pin: true,
            scrub: 1,
            invalidateOnRefresh: true,
          },
        });

        tl.to(sections, {
          xPercent: -100 * horizontalPanelCount,
          ease: "none",
          duration: horizontalPanelCount,
        });
      }

      // 5. FAQ Stagger
      gsap.from(".faq-item", {
        opacity: 0,
        y: 20,
        stagger: 0.1,
        duration: 0.8,
        scrollTrigger: {
          trigger: ".faq-section",
          start: "top 70%",
        },
      });
    },
    { scope: containerRef, dependencies: [] },
  );

  // === HOOK 2: 3D MODEL SCROLLYTELLING (Updated Logic) ===
  useGSAP(
    () => {
      if (!model) return;

      // 1. PINNING
      ScrollTrigger.create({
        trigger: containerRef.current,
        start: "top top",
        endTrigger: ".specs-stopper",
        end: "bottom bottom",
        pin: ".canvas-pin-wrapper",
        pinSpacing: false,
      });

      // 2. TIMELINE
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top top",
          endTrigger: ".specs-stopper",
          end: "bottom bottom",
          // CHANGED: Increased from 1 to 2.
          // This adds "momentum" so the model doesn't jitter when you stop scrolling.
          scrub: 2,
        },
      });

      // --- INITIAL STATE ---
      tl.set(model.position, { x: 6, y: 0, z: 0 });
      tl.set(model.rotation, { x: 0, y: -0.3, z: 0 });
      tl.set(model.scale, { x: 1.2, y: 1.2, z: 1.2 });

      // --- 1. HERO -> PROBLEM (Smooth entrance with gentle rotation) ---
      tl.to(
        model.position,
        { x: 2, y: 0, z: 0.5, duration: 4, ease: "power2.inOut" },
        "sect1",
      ).to(
        model.rotation,
        { y: 0.4, duration: 4, ease: "power2.inOut" },
        "sect1",
      );

      // --- 2. PROBLEM -> VIDEO (Graceful exit with spin) ---
      tl.to(
        model.scale,
        { x: 0.3, y: 0.3, z: 0.3, duration: 3, ease: "power2.inOut" },
        "shrink",
      )
        .to(
          model.position,
          { x: 0, y: 1, z: -1, duration: 3, ease: "power2.inOut" },
          "shrink",
        )
        .to(
          model.rotation,
          { y: Math.PI, duration: 3, ease: "power2.inOut" },
          "shrink",
        );

      // --- 3. SCALE TO ZERO (Hide during Video) ---
      tl.to(model.scale, { x: 0, y: 0, z: 0, duration: 1.5 }, "hide");

      // --- 4. STAY HIDDEN ---
      // The model remains hidden for the rest of the scroll
      // as we transition to interactive elements in subsequent sections.
      tl.to({}, { duration: 10 });
    },
    { scope: containerRef, dependencies: [model] },
  );
};
