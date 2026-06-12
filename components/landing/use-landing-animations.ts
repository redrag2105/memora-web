import * as THREE from "three";

import { gsap, useGSAP, ScrollTrigger, SplitText } from "@/lib/gsap-setup";

import {
  HERO_RING,
  SCROLL_SMOOTH,
  getHero3dScrollDistance,
  heroScrollState,
} from "@/components/3d/ring-3d-config";

import {

  VIDEO_SCROLL,

  getVideoScrollDistances,

} from "@/components/landing/video-scroll-config";



export const useLandingAnimations = (
  containerRef: React.RefObject<HTMLDivElement | null>,
  model: THREE.Group | null,
  canvasRef: React.RefObject<HTMLDivElement | null>,
) => {

  useGSAP(

    () => {

      ScrollTrigger.config({ limitCallbacks: true });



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

        } catch {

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



      const { totalPx } = getVideoScrollDistances();

      const holdDuration =

        VIDEO_SCROLL.totalScrolls - VIDEO_SCROLL.expandScrolls;



      const videoTl = gsap.timeline({

        scrollTrigger: {

          trigger: ".video-section",

          start: "top top",

          end: `+=${totalPx}`,

          scrub: SCROLL_SMOOTH.video,

          pin: true,

          anticipatePin: 1,

          fastScrollEnd: true,

          invalidateOnRefresh: true,

        },

      });



      videoTl.fromTo(

        ".video-container",

        {

          width: VIDEO_SCROLL.initialWidth,

          height: VIDEO_SCROLL.initialHeight,

          borderRadius: VIDEO_SCROLL.initialRadius,

        },

        {

          width: VIDEO_SCROLL.expandedWidth,

          height: VIDEO_SCROLL.expandedHeight,

          borderRadius: VIDEO_SCROLL.expandedRadius,

          ease: "power2.inOut",

          duration: VIDEO_SCROLL.expandScrolls,

        },

        0,

      );



      videoTl.to(

        ".video-header",

        {

          opacity: 0,

          y: -50,

          ease: "power2.inOut",

          duration: VIDEO_SCROLL.expandScrolls,

        },

        0,

      );



      if (holdDuration > 0) {

        videoTl.to({}, { duration: holdDuration });

      }



      const memoryWrapper = document.querySelector<HTMLElement>(

        ".memory-horizontal-wrapper",

      );

      const memoryTrack = memoryWrapper?.querySelector<HTMLElement>(

        ".memory-horizontal-track",

      );



      if (memoryWrapper && memoryTrack) {

        const getScrollDistance = () =>

          Math.max(memoryTrack.scrollWidth - window.innerWidth, 0);



        gsap.to(memoryTrack, {

          x: () => -getScrollDistance(),

          ease: "none",

          scrollTrigger: {

            trigger: memoryWrapper,

            start: "top top",

            end: () => `+=${getScrollDistance()}`,

            pin: true,

            scrub: SCROLL_SMOOTH.memoryHorizontal,

            invalidateOnRefresh: true,

            anticipatePin: 1,

            fastScrollEnd: true,

          },

        });

      }



      ScrollTrigger.refresh();

    },

    { scope: containerRef, dependencies: [] },

  );



  useGSAP(
    () => {
      const canvasWrapper = canvasRef.current;
      const heroSection = containerRef.current?.querySelector<HTMLElement>(
        ".bioring-hero-section",
      );
      const worksSection = containerRef.current?.querySelector<HTMLElement>(
        ".how-bioring-works-section",
      );

      if (!model || !canvasWrapper || !heroSection || !worksSection) return;

      const { scroll: s } = HERO_RING;

      const setCanvasVisible = (visible: boolean) => {
        gsap.to(canvasWrapper, {
          autoAlpha: visible ? 1 : 0,
          duration: visible ? 0.2 : 0.15,
          ease: visible ? "power2.out" : "power2.in",
        });
      };

      gsap.set(canvasWrapper, { autoAlpha: 0 });
      gsap.set(model.position, s.positionStart);
      gsap.set(model.rotation, s.rotationStart);
      model.scale.setScalar(1);
      heroScrollState.progress = 0;

      const visibilityTrigger = ScrollTrigger.create({
        trigger: heroSection,
        start: "top top",
        endTrigger: worksSection,
        end: "bottom top",
        invalidateOnRefresh: true,
        onEnter: () => setCanvasVisible(true),
        onLeave: () => setCanvasVisible(false),
        onEnterBack: () => setCanvasVisible(true),
        onLeaveBack: () => {
          setCanvasVisible(false);
          heroScrollState.progress = 0;
        },
      });

      gsap.set(canvasWrapper, {
        autoAlpha: visibilityTrigger.isActive ? 1 : 0,
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top top",
          end: `+=${getHero3dScrollDistance()}`,
          scrub: SCROLL_SMOOTH.hero3d,
          invalidateOnRefresh: true,
          fastScrollEnd: true,
          onUpdate: (self) => {
            heroScrollState.progress = self.progress;
          },
        },
      });

      tl.to(
        model.position,
        { ...s.positionHold, duration: 3, ease: "power2.inOut" },
        0,
      ).to(
        model.rotation,
        { ...s.rotationHold, duration: 3, ease: "power2.inOut" },
        0,
      );

      ScrollTrigger.refresh();
    },
    { scope: containerRef, dependencies: [model] },
  );

};


