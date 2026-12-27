"use client";

import { useEffectEvent, useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { motionEasing, motionTiming, reducedMotionQuery, storefrontMotion } from "@/lib/motion";

const fallbackSelector = '[data-loading-region]:not([data-loading-region="true"])';
const routeFallback = "[data-route-loading], [data-catalog-loading]";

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

export function RouteReveal({ pathname, screenKey, children, className, covered, passage = false }: {
  pathname: string;
  screenKey: string;
  children: ReactNode;
  className?: string;
  covered: boolean;
  passage?: boolean;
}) {
  const target = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const previousScreen = useRef(screenKey);
  const usesDedicatedReveal = useEffectEvent(() => covered || passage);

  // A pending cover, the Collection curtain and a bare route arrival each own their reveal.
  // Keep the arrival tied to the route identity, outside the streamed content boundary.
  useLayoutEffect(() => {
    const screenChanged = previousScreen.current !== screenKey;
    previousScreen.current = screenKey;
    const root = target.current;
    const motion = window.matchMedia(reducedMotionQuery);
    if (!root?.animate || !screenChanged || usesDedicatedReveal() || motion.matches || root.querySelector(routeFallback)) return;
    const policy = storefrontMotion(pathname);
    const enter = root.animate([{ opacity: policy === "discovery" || policy === "showcase" ? .88 : .68 }, { opacity: 1 }], {
      duration: motionTiming.fast, easing: motionEasing.enter,
    });
    const reduce = () => { if (motion.matches) enter.cancel(); };
    motion.addEventListener("change", reduce);
    return () => { motion.removeEventListener("change", reduce); enter.cancel(); };
  }, [pathname, screenKey]);

  useLayoutEffect(() => {
    const root = target.current;
    const leaving = layer.current;
    if (!root || !leaving) return;
    const motion = window.matchMedia(reducedMotionQuery);
    if (passage || covered || motion.matches || typeof root.animate !== "function") return;
    const tracked = new Map<HTMLElement, { copy: HTMLElement; bounds: DOMRect }>();
    const currentFallbacks = () => Array.from(root.querySelectorAll<HTMLElement>(fallbackSelector))
      .filter((element) => !leaving.contains(element) && !element.closest(routeFallback) &&
        !element.parentElement?.closest(fallbackSelector));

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
        const key = element.dataset.loadingRegion;
        if (key && root.querySelector(`[data-loaded-region="${CSS.escape(key)}"]`)) fadeFallback(copy, leaving, bounds);
      }
    }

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
      tracked.clear();
      leaving.replaceChildren();
    };
    motion.addEventListener("change", clearMotion);
    return () => {
      observer.disconnect();
      resize.disconnect();
      motion.removeEventListener("change", clearMotion);
      leaving.replaceChildren();
    };
  }, [covered, passage, pathname, screenKey]);

  return <div ref={target} data-route-content data-route-covered={covered || undefined} className={cn("relative", className)}>
    {children}
    <div ref={layer} aria-hidden inert className="pointer-events-none absolute inset-0 z-30 overflow-hidden" />
  </div>;
}
