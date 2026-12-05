"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { MEMORA_EASE_IN, MEMORA_EASE_OUT } from "../memora-motion";

gsap.registerPlugin(useGSAP);

export const JOURNEY_CURSOR_PLACEHOLDER =
  "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABLAAAAAAJTXHEAA==";

const COPY_SELECTOR = ".promo-journey-track .promo-step-copy";
const PREVIEW_SIDE_GAP = 28;
const VIEWPORT_PAD = 16;
const PREVIEW_W = 304;
const PREVIEW_H = 228;
const PREVIEW_FLOAT_X = 18;
const PREVIEW_FLOAT_Y = 18;

type PreviewImage = { src: string; alt: string };

function setImageSource(image: HTMLImageElement, next: PreviewImage) {
  if (image.dataset.journeySrc !== next.src) {
    image.src = next.src;
    image.dataset.journeySrc = next.src;
  }
  image.alt = next.alt;
}

export function useJourneyCursorPreview(
  sectionRef: React.RefObject<HTMLElement | null>,
  previewRef: React.RefObject<HTMLDivElement | null>,
  imageRef: React.RefObject<HTMLImageElement | null>,
  enabled = true,
) {
  const activeRef = useRef(false);

  useGSAP(
    () => {
      if (!enabled) return;

      const section = sectionRef.current;
      const preview = previewRef.current;
      const image = imageRef.current;

      if (!section || !preview || !image) return;
      if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches)
        return;

      const inner = preview.querySelector<HTMLElement>(
        ".promo-journey-cursor-preview-inner",
      );
      if (!inner) return;

      gsap.set(preview, {
        position: "fixed",
        top: 0,
        left: 0,
        x: 0,
        y: 0,
        autoAlpha: 0,
        scale: 0.94,
        force3D: true,
      });

      const leftTo = gsap.quickTo(preview, "left", {
        duration: 0.42,
        ease: "power3.out",
      });
      const topTo = gsap.quickTo(preview, "top", {
        duration: 0.42,
        ease: "power3.out",
      });
      const rotateTo = gsap.quickTo(inner, "rotation", {
        duration: 0.58,
        ease: "power2.out",
      });
      const scaleTo = gsap.quickTo(preview, "scale", {
        duration: 0.3,
        ease: "power3.out",
      });

      let lastX = 0;
      let rafId = 0;
      let pendingX = 0;
      let pendingY = 0;
      let activeCopy: HTMLElement | null = null;

      const placeBesideCopy = (
        copy: HTMLElement,
        clientX: number,
        clientY: number,
      ) => {
        const width = preview.offsetWidth || PREVIEW_W;
        const height = preview.offsetHeight || PREVIEW_H;
        const rect = copy.getBoundingClientRect();
        const progressX = rect.width
          ? gsap.utils.clamp(0, 1, (clientX - rect.left) / rect.width)
          : 0.5;

        let left =
          rect.right + PREVIEW_SIDE_GAP + (progressX - 0.5) * PREVIEW_FLOAT_X;
        let top = clientY - height / 2;

        const localMinTop = rect.top - PREVIEW_FLOAT_Y;
        const localMaxTop = rect.bottom - height + PREVIEW_FLOAT_Y;
        if (localMaxTop > localMinTop) {
          top = gsap.utils.clamp(localMinTop, localMaxTop, top);
        }

        left = gsap.utils.clamp(
          VIEWPORT_PAD,
          window.innerWidth - width - VIEWPORT_PAD,
          left,
        );
        top = gsap.utils.clamp(
          VIEWPORT_PAD,
          window.innerHeight - height - VIEWPORT_PAD,
          top,
        );

        const dx = clientX - lastX;
        lastX = clientX;

        leftTo(left);
        topTo(top);
        rotateTo(gsap.utils.clamp(-3, 3, dx * 0.06));
      };

      const scheduleMove = (
        copy: HTMLElement,
        clientX: number,
        clientY: number,
      ) => {
        pendingX = clientX;
        pendingY = clientY;
        activeCopy = copy;
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          if (!activeRef.current || !activeCopy) return;
          placeBesideCopy(activeCopy, pendingX, pendingY);
        });
      };

      const show = (next: PreviewImage, copy: HTMLElement, e: MouseEvent) => {
        activeRef.current = true;
        activeCopy = copy;
        lastX = e.clientX;

        setImageSource(image, next);
        placeBesideCopy(copy, e.clientX, e.clientY);

        gsap.killTweensOf(preview);
        gsap.killTweensOf(inner);
        scaleTo(1);
        gsap.fromTo(
          inner,
          { scale: 0.95, autoAlpha: 0.75 },
          { scale: 1, autoAlpha: 1, duration: 0.28, ease: MEMORA_EASE_OUT },
        );
        gsap.to(preview, {
          autoAlpha: 1,
          duration: 0.26,
          ease: MEMORA_EASE_OUT,
        });
      };

      const hide = () => {
        activeRef.current = false;
        activeCopy = null;
        rotateTo(0);
        scaleTo(0.94);
        gsap.to(preview, {
          autoAlpha: 0,
          duration: 0.22,
          ease: MEMORA_EASE_IN,
        });
      };

      const resolveImage = (el: HTMLElement): PreviewImage | null => {
        const host = el.closest<HTMLElement>(".promo-step");
        if (!host) return null;

        const src = host.dataset.journeyImage;
        const alt = host.dataset.journeyImageAlt ?? "";
        if (!src) return null;

        return { src, alt };
      };

      section
        .querySelectorAll<HTMLElement>(".promo-step[data-journey-image]")
        .forEach((step) => {
          const src = step.dataset.journeyImage;
          if (!src) return;
          const preload = new window.Image();
          preload.decoding = "async";
          preload.src = src;
        });

      const copies = Array.from(
        section.querySelectorAll<HTMLElement>(COPY_SELECTOR),
      );

      const onEnter = (e: MouseEvent) => {
        const copy = e.currentTarget as HTMLElement;
        const next = resolveImage(copy);
        if (!next) return;
        show(next, copy, e);
      };

      const onMove = (e: MouseEvent) => {
        if (!activeRef.current) return;
        scheduleMove(e.currentTarget as HTMLElement, e.clientX, e.clientY);
      };

      const onLeave = () => hide();

      copies.forEach((copy) => {
        copy.addEventListener("mouseenter", onEnter);
        copy.addEventListener("mousemove", onMove, { passive: true });
        copy.addEventListener("mouseleave", onLeave);
      });

      return () => {
        if (rafId) cancelAnimationFrame(rafId);
        copies.forEach((copy) => {
          copy.removeEventListener("mouseenter", onEnter);
          copy.removeEventListener("mousemove", onMove);
          copy.removeEventListener("mouseleave", onLeave);
        });
        gsap.killTweensOf([preview, inner]);
      };
    },
    { scope: sectionRef, dependencies: [enabled], revertOnUpdate: true },
  );
}
