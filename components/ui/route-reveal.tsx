"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { motionEasing, motionTiming, reducedMotionQuery, storefrontMotion } from "@/lib/motion";

const fallbackSelector = "[data-route-loading], [data-catalog-loading], [data-loading-region]";

function captureFallback(element: HTMLElement) {
  const copy = element.cloneNode(true) as HTMLElement;
  if (copy.id) copy.removeAttribute("id");
  copy.querySelectorAll("[id]").forEach((child) => child.removeAttribute("id"));
  return copy;
}

function fadeFallback(copy: HTMLElement, layer: HTMLElement, bounds: DOMRect) {
  const visual = document.createElement("div");
  visual.dataset.loadingExit = "";
  Object.assign(visual.style, {
    position: "absolute", top: `${bounds.y}px`, left: `${bounds.x}px`,
    width: `${bounds.width}px`, height: `${bounds.height}px`, overflow: "hidden",
  });
  visual.append(copy);
  layer.append(visual);
  const fade = visual.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: motionTiming.fast, easing: motionEasing.enter, fill: "forwards",
  });
  fade.addEventListener("finish", () => visual.remove(), { once: true });
}

export function RouteReveal({ pathname, children, className, covered, passage = false }: {
  pathname: string;
  children: ReactNode;
  className?: string;
  covered: boolean;
  passage?: boolean;
}) {
  const target = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const previousPath = useRef(pathname);

  useLayoutEffect(() => {
    const root = target.current;
    const leaving = layer.current;
    if (!root || !leaving) return;
    const routeChanged = previousPath.current !== pathname;
    previousPath.current = pathname;
    const motion = window.matchMedia(reducedMotionQuery);
    if (passage || motion.matches || typeof root.animate !== "function") return;
    const policy = storefrontMotion(pathname);
    if (policy === "transaction") return;
    const tracked = new Map<HTMLElement, { copy: HTMLElement; bounds: DOMRect }>();
    const currentFallbacks = () => Array.from(root.querySelectorAll<HTMLElement>(fallbackSelector))
      .filter((element) => !leaving.contains(element) && !element.parentElement?.closest(fallbackSelector));

    function reconcile() {
      if (!root || !leaving || motion.matches) return;
      const next = currentFallbacks();
      if (!next.length && !tracked.size) return;
      const position = root.getBoundingClientRect();
      for (const element of next) {
        const bounds = element.getBoundingClientRect();
        if (bounds.width && bounds.height) tracked.set(element, {
          copy: tracked.get(element)?.copy ?? captureFallback(element),
          bounds: new DOMRect(bounds.left - position.left, bounds.top - position.top, bounds.width, bounds.height),
        });
      }
      for (const [element, { copy, bounds }] of tracked) {
        if (next.includes(element)) continue;
        tracked.delete(element);
        const replacementFallback = next.some((candidate) => {
          const nextBounds = tracked.get(candidate)?.bounds;
          return nextBounds && Math.abs(nextBounds.top - bounds.top) < 2 &&
            Math.abs(nextBounds.left - bounds.left) < 2 && Math.abs(nextBounds.width - bounds.width) < 2;
        });
        if (replacementFallback) continue;
        fadeFallback(copy, leaving, bounds);
        const key = element.dataset.loadingRegion;
        if (key) root.querySelector(`[data-loaded-region="${CSS.escape(key)}"]`)
          ?.animate([{ opacity: .72 }, { opacity: 1 }], { duration: motionTiming.fast, easing: motionEasing.enter });
      }
    }

    const enter = routeChanged && !covered && !currentFallbacks().length && policy === "discovery"
      ? root.animate([{ opacity: .88 }, { opacity: 1 }], { duration: motionTiming.fast, easing: motionEasing.enter }) : undefined;
    reconcile();
    const observer = new MutationObserver((changes) => {
      if (changes.some(({ type, target: changed, addedNodes, removedNodes }) => !leaving.contains(changed) &&
        (type === "attributes" || [...addedNodes, ...removedNodes].some((node) => node instanceof Element &&
          (node.matches(fallbackSelector) || node.querySelector(fallbackSelector)))))) reconcile();
    });
    observer.observe(root, { childList: true, subtree: true, attributes: true,
      attributeFilter: ["data-route-loading", "data-catalog-loading", "data-loading-region"] });
    const resize = new ResizeObserver(() => { if (tracked.size) reconcile(); });
    resize.observe(root);
    const clearMotion = () => {
      if (!motion.matches) return;
      enter?.cancel();
      tracked.clear();
      leaving.replaceChildren();
    };
    motion.addEventListener("change", clearMotion);
    return () => {
      observer.disconnect();
      resize.disconnect();
      enter?.cancel();
      motion.removeEventListener("change", clearMotion);
      leaving.replaceChildren();
    };
  }, [covered, passage, pathname]);

  return <div ref={target} data-route-content data-route-covered={covered || undefined} className={cn("relative", className)}>
    {children}
    <div ref={layer} aria-hidden inert className="pointer-events-none absolute inset-0 z-30 overflow-hidden" />
  </div>;
}
