"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { gsap, prefersReducedMotion } from "@/lib/gsap-setup";

const TRANSITION_TARGET = "/collection";
const TRANSITION_FLAG = "bioring:collection-transition";

export function PageTransitionLayer() {
  const router = useRouter();
  const pathname = usePathname();
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const isTransitioningRef = useRef(false);
  const pathnameRef = useRef(pathname);
  const previousBodyOverflowRef = useRef<string | null>(null);
  const previousHtmlOverflowRef = useRef<string | null>(null);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const cleanupOverlay = () => {
      timelineRef.current?.kill();
      timelineRef.current = null;
      overlayRef.current?.remove();
      overlayRef.current = null;
      isTransitioningRef.current = false;

      if (previousBodyOverflowRef.current !== null) {
        document.body.style.overflow = previousBodyOverflowRef.current;
      }

      if (previousHtmlOverflowRef.current !== null) {
        document.documentElement.style.overflow =
          previousHtmlOverflowRef.current;
      }

      previousBodyOverflowRef.current = null;
      previousHtmlOverflowRef.current = null;
    };

    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        isTransitioningRef.current
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      const cta = target.closest<HTMLAnchorElement>(
        "a[data-page-transition='collection']",
      );

      if (!cta || cta.target || pathnameRef.current === TRANSITION_TARGET) {
        return;
      }

      const url = new URL(cta.href, window.location.origin);
      if (
        url.origin !== window.location.origin ||
        url.pathname !== TRANSITION_TARGET
      ) {
        return;
      }

      event.preventDefault();

      if (prefersReducedMotion()) {
        router.push(TRANSITION_TARGET);
        return;
      }

      const rect = cta.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        router.push(TRANSITION_TARGET);
        return;
      }

      isTransitioningRef.current = true;
      previousBodyOverflowRef.current = document.body.style.overflow;
      previousHtmlOverflowRef.current = document.documentElement.style.overflow;
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      sessionStorage.setItem(TRANSITION_FLAG, "pending");

      const computed = window.getComputedStyle(cta);
      const overlay = document.createElement("div");
      overlay.setAttribute("aria-hidden", "true");
      overlay.className = "bioring-page-transition-overlay";
      Object.assign(overlay.style, {
        position: "fixed",
        top: `${rect.top}px`,
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        borderRadius: computed.borderRadius,
        backgroundColor:
          cta.dataset.pageTransitionColor || computed.backgroundColor,
        boxShadow: computed.boxShadow,
        pointerEvents: "none",
        transform: "translate3d(0, 0, 0) scale(1)",
        transformOrigin: "50% 50%",
        zIndex: "9999",
        willChange: "transform, border-radius, opacity",
      });
      document.body.appendChild(overlay);
      overlayRef.current = overlay;

      const contentTargets = cta.querySelectorAll<HTMLElement>(
        "[data-page-transition-content]",
      );
      const scale =
        Math.max(
          window.innerWidth / rect.width,
          window.innerHeight / rect.height,
        ) * 1.42;

      const x = window.innerWidth / 2 - (rect.left + rect.width / 2);
      const y = window.innerHeight / 2 - (rect.top + rect.height / 2);

      timelineRef.current = gsap
        .timeline({
          defaults: { overwrite: "auto" },
          onComplete: () => {
            router.push(TRANSITION_TARGET);
          },
        })
        .to(contentTargets, {
          autoAlpha: 0,
          y: -3,
          duration: 0.16,
          ease: "power2.out",
        })
        .to(
          overlay,
          {
            x,
            y,
            scale,
            borderRadius: 0,
            boxShadow: "0 0 0 rgba(0,0,0,0)",
            duration: 1.15,
            ease: "expo.inOut",
            force3D: true,
          },
          0.05,
        )
        .to(
          overlay,
          {
            backgroundColor:
              cta.dataset.pageTransitionFill || cta.dataset.pageTransitionColor,
            duration: 0.38,
            ease: "power2.inOut",
          },
          0.45,
        );
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      cleanupOverlay();
    };
  }, [router]);

  useEffect(() => {
    if (pathname !== TRANSITION_TARGET || !overlayRef.current) {
      return;
    }

    const overlay = overlayRef.current;
    timelineRef.current?.kill();
    timelineRef.current = gsap.timeline({
      delay: 0.16,
      onComplete: () => {
        overlay.remove();
        overlayRef.current = null;
        isTransitioningRef.current = false;
        sessionStorage.removeItem(TRANSITION_FLAG);

        if (previousBodyOverflowRef.current !== null) {
          document.body.style.overflow = previousBodyOverflowRef.current;
        }

        if (previousHtmlOverflowRef.current !== null) {
          document.documentElement.style.overflow =
            previousHtmlOverflowRef.current;
        }

        previousBodyOverflowRef.current = null;
        previousHtmlOverflowRef.current = null;
      },
    });

    timelineRef.current.to(overlay, {
      autoAlpha: 0,
      duration: 0.72,
      ease: "power3.inOut",
    });
  }, [pathname]);

  return null;
}

export { TRANSITION_FLAG as COLLECTION_TRANSITION_FLAG };
