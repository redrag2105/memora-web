"use client";

import {
  useLayoutEffect,
  useRef,
  type MutableRefObject,
  type RefObject,
} from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { prefersReducedMotion } from "@/components/shop/atelier/designer-types";
import { PANEL_DURATION, PANEL_EASE, STEP_DURATION } from "./constants";

type RevealRefs = {
  rootRef: RefObject<HTMLDivElement | null>;
  headerRef: RefObject<HTMLElement | null>;
  washRef: RefObject<HTMLDivElement | null>;
  handStageRef: RefObject<HTMLDivElement | null>;
  handImageRef: RefObject<HTMLImageElement | null>;
  lightSweepRef: RefObject<HTMLDivElement | null>;
  ctaRef: RefObject<HTMLButtonElement | null>;
  stepContentRef: RefObject<HTMLDivElement | null>;
};

export function useDesignerReveal({
  refs,
  stepId,
  complete,
}: {
  refs: RevealRefs;
  stepId?: string;
  complete: boolean;
}) {
  const prevCompleteRef = useRef(false);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const {
        headerRef,
        washRef,
        handStageRef,
        handImageRef,
        lightSweepRef,
        rootRef,
      } = refs;
      const header = headerRef.current;
      const wash = washRef.current;
      const handStage = handStageRef.current;
      const handImage = handImageRef.current;
      const lightSweep = lightSweepRef.current;
      if (!header || !wash || !handStage || !handImage || !lightSweep) return;

      gsap.set(wash, { opacity: 0 });
      gsap.set(handStage, { opacity: 0, y: 34, scale: 0.96 });
      gsap.set(handImage, { opacity: 0, y: 42, scale: 0.94, rotation: -1.8 });
      gsap.set(lightSweep, { opacity: 0, xPercent: -20, scaleX: 0.82 });
      gsap.set(header.querySelectorAll("[data-header-reveal]"), {
        opacity: 0,
        y: 14,
      });

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.to(wash, { opacity: 1, duration: 1.1 }, 0)
        .to(handStage, { opacity: 1, y: 0, scale: 1, duration: 1.05 }, 0.08)
        .to(
          handImage,
          {
            opacity: 1,
            y: 0,
            scale: 1,
            rotation: 0,
            duration: 1.15,
            ease: "power4.out",
          },
          0.18,
        )
        .to(
          lightSweep,
          {
            opacity: 1,
            xPercent: 0,
            scaleX: 1,
            duration: 1.2,
            ease: "sine.out",
          },
          0.32,
        )
        .to(
          header.querySelectorAll("[data-header-reveal]"),
          { opacity: 1, y: 0, duration: 0.7, stagger: 0.08 },
          0.22,
        );
      void rootRef;
    },
    { scope: refs.rootRef },
  );

  useGSAP(
    () => {
      const el = refs.stepContentRef.current;
      if (!el || prefersReducedMotion()) return;
      gsap.fromTo(
        el,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: STEP_DURATION, ease: "power3.out" },
      );
    },
    {
      dependencies: [stepId],
      scope: refs.rootRef,
      revertOnUpdate: true,
    },
  );

  useGSAP(
    () => {
      const btn = refs.ctaRef.current;
      if (!btn || prefersReducedMotion()) return;
      if (complete && !prevCompleteRef.current) {
        gsap.fromTo(
          btn,
          { scale: 0.96, opacity: 0.7 },
          { scale: 1, opacity: 1, duration: 0.45, ease: "power3.out" },
        );
      }
      prevCompleteRef.current = complete;
    },
    { dependencies: [complete], scope: refs.rootRef },
  );
}

export function useDesignerPanelMotion({
  panelOpen,
  stepId,
  packageLength,
  rootRef,
  panelBodyRef,
  panelInnerRef,
  chevronRef,
  panelHeightRef,
}: {
  panelOpen: boolean;
  stepId?: string;
  packageLength: number;
  rootRef: RefObject<HTMLDivElement | null>;
  panelBodyRef: RefObject<HTMLDivElement | null>;
  panelInnerRef: RefObject<HTMLDivElement | null>;
  chevronRef: RefObject<HTMLSpanElement | null>;
  panelHeightRef: MutableRefObject<number>;
}) {
  useLayoutEffect(() => {
    const body = panelBodyRef.current;
    const inner = panelInnerRef.current;
    const root = rootRef.current;
    if (!body || !inner || !root) return;

    gsap.killTweensOf(body);

    const vh = root.clientHeight || window.innerHeight;
    const from = panelHeightRef.current;
    const maxH = Math.round(vh * 0.62);
    const natural = panelOpen ? inner.scrollHeight : 0;
    const target = panelOpen ? Math.min(natural, maxH) : 0;

    if (Math.abs(from - target) < 0.5) {
      gsap.set(body, { height: target });
      panelHeightRef.current = target;
      body.style.overflowY = panelOpen && natural > maxH ? "auto" : "hidden";
      return;
    }

    body.style.overflowY = "hidden";

    gsap.fromTo(
      body,
      { height: from },
      {
        height: target,
        duration: PANEL_DURATION,
        ease: PANEL_EASE,
        overwrite: true,
        onUpdate: () => {
          panelHeightRef.current =
            Number(gsap.getProperty(body, "height")) || 0;
        },
        onComplete: () => {
          panelHeightRef.current = target;
          gsap.set(body, { height: target });
          body.style.overflowY =
            panelOpen && natural > maxH ? "auto" : "hidden";
        },
      },
    );

    return () => {
      gsap.killTweensOf(body);
    };
  }, [
    panelOpen,
    stepId,
    packageLength,
    rootRef,
    panelBodyRef,
    panelInnerRef,
    panelHeightRef,
  ]);

  useLayoutEffect(() => {
    const chevron = chevronRef.current;
    if (!chevron) return;
    gsap.to(chevron, {
      rotation: panelOpen ? 0 : 180,
      duration: 0.4,
      ease: "power2.inOut",
      overwrite: true,
    });
  }, [panelOpen, chevronRef]);
}
