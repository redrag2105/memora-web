"use client";

import { useLayoutEffect, useRef, type FocusEvent } from "react";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import styles from "./preset-product.module.css";

function productViewport(target: HTMLElement) {
  const viewport = window.visualViewport;
  const nav = document.querySelector("[data-nav-state]");
  const ribbon = document.querySelector("[data-lunar-marquee]");
  const purchaseBar = document.querySelector(`.${styles.mobilePurchase}[data-visible="true"]`);
  const viewportTop = viewport?.offsetTop ?? 0;
  const dock = Number.parseFloat(getComputedStyle(target).getPropertyValue("--pdp-nav-dock")) || 0;
  const bar = purchaseBar?.getBoundingClientRect();
  return {
    top: Math.max(viewportTop, dock, nav?.getBoundingClientRect().bottom ?? 0, ribbon?.getBoundingClientRect().bottom ?? 0) + 12,
    bottom: Math.min(viewportTop + (viewport?.height ?? window.innerHeight), bar?.height ? bar.top : Infinity) - 14,
  };
}

export function usePresetValidationFocus(request?: { target: string }) {
  const movingFocus = useRef(false);
  useLayoutEffect(() => {
    if (!request) return;
    const field = document.getElementById(request.target);
    if (!field || document.querySelector('[data-slot="dialog-content"][data-state="open"]')) return;
    const control = field.querySelector<HTMLElement>("[data-pdp-validation-control]:not(:disabled)") ?? field;
    const { top, bottom } = productViewport(field);
    movingFocus.current = true;
    control.focus({ preventScroll: true });
    movingFocus.current = false;
    const fieldBox = field.getBoundingClientRect();
    const box = fieldBox.height > bottom - top ? control.getBoundingClientRect() : fieldBox;
    const reduced = prefersReducedMotion();
    if (box.top < top || box.bottom > bottom) {
      const padding = Math.max(0, Math.min(32, (bottom - top - box.height) / 2));
      window.scrollBy({ top: box.top - top - padding, behavior: reduced ? "instant" : "smooth" });
    }
    if (reduced) return;
    const halo = field.animate([{ boxShadow: "0 0 0 1px #87343855" }, { boxShadow: "0 0 0 6px #87343800" }],
      { duration: 760, easing: "ease-out" });
    return () => halo.cancel();
  }, [request]);

  return ({ currentTarget, target }: FocusEvent<HTMLElement>) => {
    if (movingFocus.current || !(target instanceof HTMLElement) || !currentTarget.contains(target) ||
        target.closest(`.${styles.mobilePurchase}, .${styles.consultTrigger}, [data-pdp-media-stage]:fullscreen`)) return;
    const { top, bottom } = productViewport(target);
    const box = target.getBoundingClientRect();
    if (box.top < top) window.scrollBy({ top: box.top - top, behavior: "instant" });
    else if (box.bottom > bottom && box.height < bottom - top) window.scrollBy({ top: box.bottom - bottom, behavior: "instant" });
  };
}
