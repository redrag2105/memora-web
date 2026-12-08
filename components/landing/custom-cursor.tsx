"use client";

import { useRef } from "react";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap-setup";
import { useSparkleTrail } from "@/components/landing/hooks/use-sparkle-trail";

const HOVER_SELECTOR =
  "a, button, [role='button'], input, textarea, select, video, [data-cursor-intent]";

type CursorMode = "gold" | "ink" | "memoryCard" | "cta";

const CURSOR_PALETTES: Record<
  CursorMode,
  {
    idleBorder: string;
    activeBorder: string;
    idleBackground: string;
    activeBackground: string;
    ringShadow: string;
    dot: string;
    dotShadow: string;
    blend: "normal" | "screen";
  }
> = {
  gold: {
    idleBorder: "rgba(220, 201, 160, 0.46)",
    activeBorder: "rgba(220, 201, 160, 0.88)",
    idleBackground: "rgba(250, 248, 245, 0.02)",
    activeBackground: "rgba(201, 173, 122, 0.12)",
    ringShadow: "0 0 28px rgba(201, 173, 122, 0.18)",
    dot: "#dcc9a0",
    dotShadow: "0 0 18px rgba(220, 201, 160, 0.72)",
    blend: "screen",
  },
  ink: {
    idleBorder: "rgba(6, 20, 27, 0.95)",
    activeBorder: "rgba(6, 20, 27, 1)",
    idleBackground: "rgba(6, 20, 27, 0.08)",
    activeBackground: "rgba(6, 20, 27, 0.16)",
    ringShadow:
      "0 0 0 1px rgba(255, 255, 255, 0.86), 0 0 0 2px rgba(6, 20, 27, 0.1), 0 0 24px rgba(6, 20, 27, 0.22)",
    dot: "#06141b",
    dotShadow:
      "0 0 0 1.5px rgba(255, 255, 255, 0.88), 0 0 12px rgba(6, 20, 27, 0.48), 0 0 22px rgba(201, 173, 122, 0.22)",
    blend: "normal",
  },
  memoryCard: {
    idleBorder: "rgba(5, 18, 24, 1)",
    activeBorder: "rgba(151, 123, 66, 0.95)",
    idleBackground: "rgba(255, 255, 255, 0.22)",
    activeBackground: "rgba(255, 255, 255, 0.34)",
    ringShadow:
      "0 0 0 2px rgba(255, 255, 255, 0.98), 0 0 0 4px rgba(5, 18, 24, 0.42), 0 16px 38px rgba(5, 18, 24, 0.28)",
    dot: "#06141b",
    dotShadow:
      "0 0 0 2.5px rgba(255, 255, 255, 0.98), 0 0 16px rgba(5, 18, 24, 0.58)",
    blend: "normal",
  },
  cta: {
    idleBorder: "rgba(0, 16, 22, 0.98)",
    activeBorder: "rgba(0, 16, 22, 1)",
    idleBackground: "rgba(0, 16, 22, 0.12)",
    activeBackground: "rgba(0, 16, 22, 0.2)",
    ringShadow:
      "0 0 0 2px rgba(255, 255, 255, 0.96), 0 0 0 3px rgba(0, 16, 22, 0.12), 0 14px 34px rgba(0, 16, 22, 0.24)",
    dot: "#001016",
    dotShadow:
      "0 0 0 2px rgba(255, 255, 255, 0.95), 0 0 14px rgba(0, 16, 22, 0.45)",
    blend: "normal",
  },
};

function getRgbLuminance(color: string) {
  const match = color.match(/rgba?\(([^)]+)\)/);
  if (!match) return null;

  const [r, g, b, alpha = 1] = match[1]
    .split(",")
    .map((value) => Number.parseFloat(value.trim()));

  if ([r, g, b].some((value) => Number.isNaN(value))) return null;
  if (!Number.isNaN(alpha) && alpha < 0.35) return null;

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function resolveCursorMode(clientX: number, clientY: number): CursorMode {
  if (document.body.classList.contains("cta-cursor-contrast")) return "cta";

  const elements = document.elementsFromPoint(clientX, clientY);

  for (const element of elements) {
    if (!(element instanceof HTMLElement)) continue;
    if (element.closest(".custom-cursor-root")) continue;

    const className = element.className.toString();
    if (element.closest(".memory-card")) return "memoryCard";
    if (
      element.closest(".section-memora-engraving") ||
      className.includes("bg-white") ||
      className.includes("bg-ring-background") ||
      className.includes("memory-white-wash")
    ) {
      return "ink";
    }

    let node: HTMLElement | null = element;
    while (node && node !== document.body) {
      const luminance = getRgbLuminance(
        window.getComputedStyle(node).backgroundColor,
      );

      if (luminance !== null) {
        if (luminance > 150) return "ink";
        if (luminance < 72) return "gold";
      }

      node = node.parentElement;
    }
  }

  return document.body.classList.contains("memory-cursor-light")
    ? "ink"
    : "gold";
}

export function CustomCursor() {
  const rootRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const sparkleRef = useRef<HTMLCanvasElement>(null);

  useSparkleTrail(sparkleRef);

  useGSAP(
    () => {
      const root = rootRef.current;
      const dot = dotRef.current;
      const ring = ringRef.current;

      if (!root || !dot || !ring) return;
      if (prefersReducedMotion()) return;
      if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches)
        return;

      gsap.set(root, { autoAlpha: 0 });
      gsap.set(ring, { xPercent: -50, yPercent: -50, scale: 0.46 });
      gsap.set(dot, { xPercent: -50, yPercent: -50 });

      const dotX = gsap.quickTo(dot, "x", {
        duration: 0.16,
        ease: "power3.out",
      });
      const dotY = gsap.quickTo(dot, "y", {
        duration: 0.16,
        ease: "power3.out",
      });
      const ringX = gsap.quickTo(ring, "x", {
        duration: 0.48,
        ease: "power3.out",
      });
      const ringY = gsap.quickTo(ring, "y", {
        duration: 0.48,
        ease: "power3.out",
      });
      const ringScale = gsap.quickTo(ring, "scale", {
        duration: 0.28,
        ease: "power3.out",
      });

      let activeElement: HTMLElement | null = null;
      let isInteractive = false;
      let activeCursorMode: CursorMode = "gold";

      const show = () =>
        gsap.to(root, { autoAlpha: 1, duration: 0.2, ease: "power2.out" });
      const hide = () =>
        gsap.to(root, { autoAlpha: 0, duration: 0.18, ease: "power2.out" });

      const setActive = (
        target: EventTarget | null,
        cursorMode: CursorMode,
      ) => {
        const element =
          target instanceof Element
            ? target.closest<HTMLElement>(HOVER_SELECTOR)
            : null;

        if (element === activeElement && cursorMode === activeCursorMode) {
          return;
        }

        activeElement = element;
        isInteractive = Boolean(element);
        activeCursorMode = cursorMode;

        const palette = CURSOR_PALETTES[cursorMode];

        gsap.to(ring, {
          borderColor: element ? palette.activeBorder : palette.idleBorder,
          backgroundColor: element
            ? palette.activeBackground
            : palette.idleBackground,
          boxShadow: palette.ringShadow,
          duration: 0.28,
          ease: "power3.out",
          overwrite: "auto",
        });
        ringScale(element ? 1 : 0.46);

        gsap.to(dot, {
          boxShadow: palette.dotShadow,
          scale: element ? 0.42 : 1,
          duration: 0.24,
          ease: "power3.out",
          overwrite: "auto",
        });
      };

      const onMove = (event: PointerEvent) => {
        show();
        const cursorMode = resolveCursorMode(event.clientX, event.clientY);
        const palette = CURSOR_PALETTES[cursorMode];

        gsap.set(root, {
          mixBlendMode: palette.blend,
        });
        gsap.to(dot, {
          backgroundColor: palette.dot,
          boxShadow: palette.dotShadow,
          duration: 0.18,
          ease: "power2.out",
          overwrite: "auto",
        });
        dotX(event.clientX);
        dotY(event.clientY);
        ringX(event.clientX);
        ringY(event.clientY);
        setActive(event.target, cursorMode);
      };

      const onPointerDown = () => {
        ringScale(isInteractive ? 0.86 : 0.4);
      };
      const onPointerUp = () => {
        ringScale(isInteractive ? 1 : 0.46);
      };

      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerenter", show);
      window.addEventListener("pointerleave", hide);
      window.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointerup", onPointerUp);

      return () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerenter", show);
        window.removeEventListener("pointerleave", hide);
        window.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointerup", onPointerUp);
        gsap.killTweensOf([root, dot, ring]);
      };
    },
    { scope: rootRef },
  );

  return (
    <div
      ref={rootRef}
      className="custom-cursor-root pointer-events-none fixed inset-0 z-[120] hidden opacity-0 mix-blend-screen md:block"
      aria-hidden="true"
    >
      <canvas
        ref={sparkleRef}
        className="pointer-events-none fixed inset-0 h-full w-full"
        aria-hidden="true"
      />
      <div
        ref={ringRef}
        className="custom-cursor-ring absolute top-0 left-0 h-[74px] w-[74px] rounded-full border border-ring-accent-soft/45 bg-txt-inverse/[0.02] shadow-[0_0_28px_rgba(201,173,122,0.18)] will-change-transform"
      />
      <div
        ref={dotRef}
        className="custom-cursor-dot absolute top-0 left-0 h-2.5 w-2.5 rounded-full bg-ring-accent-soft shadow-[0_0_18px_rgba(220,201,160,0.72)] will-change-transform"
      />
    </div>
  );
}
