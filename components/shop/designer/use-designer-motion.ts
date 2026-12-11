"use client";

import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useLayoutEffect, type MutableRefObject, type RefObject } from "react";
import { PANEL_CHROME, PANEL_DURATION, PANEL_EASE, STEP_DURATION } from "./constants";

type RevealRefs = {
  rootRef: RefObject<HTMLDivElement | null>;
  headerRef: RefObject<HTMLElement | null>;
  washRef: RefObject<HTMLDivElement | null>;
  handStageRef: RefObject<HTMLDivElement | null>;
  handImageRef: RefObject<HTMLImageElement | null>;
  lightSweepRef: RefObject<HTMLDivElement | null>;
  stepContentRef: RefObject<HTMLDivElement | null>;
};

export function useDesignerReveal({
  refs,
  stepId,
}: {
  refs: RevealRefs;
  stepId?: string;
}) {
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
}

export function useDesignerPanelMotion({
  panelOpen,
  stepId,
  packageLength,
  contentKey,
  rootRef,
  panelBodyRef,
  panelInnerRef,
  chevronRef,
  panelHeightRef,
  keepVisibleRef,
}: {
  panelOpen: boolean;
  stepId?: string;
  packageLength: number;
  contentKey: string;
  rootRef: RefObject<HTMLDivElement | null>;
  panelBodyRef: RefObject<HTMLDivElement | null>;
  panelInnerRef: RefObject<HTMLDivElement | null>;
  chevronRef: RefObject<HTMLSpanElement | null>;
  panelHeightRef: MutableRefObject<number>;
  keepVisibleRef?: RefObject<HTMLElement | null>;
}) {
  useLayoutEffect(() => {
    const body = panelBodyRef.current;
    const inner = panelInnerRef.current;
    const root = rootRef.current;
    if (!body || !inner || !root) return;

    gsap.killTweensOf(body);

    const vh = root.clientHeight || window.innerHeight;
    const from = panelHeightRef.current;
    const header = keepVisibleRef?.current;
    const maxH = Math.min(Math.round(vh * 0.62),
      header ? Math.max(85, vh - header.offsetHeight - PANEL_CHROME - 12) : vh);
    const natural = panelOpen ? inner.scrollHeight : 0;
    const target = panelOpen ? Math.min(natural, maxH) : 0;

    if (prefersReducedMotion() || Math.abs(from - target) < 0.5) {
      gsap.set(body, { height: target });
      panelHeightRef.current = target;
      body.style.overflowY = panelOpen && natural > maxH ? "auto" : "hidden";
      return;
    }

    body.style.overflowY = panelOpen && natural > maxH ? "auto" : "hidden";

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
    contentKey,
    rootRef,
    panelBodyRef,
    panelInnerRef,
    panelHeightRef,
    keepVisibleRef,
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
