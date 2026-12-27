"use client";

import { useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";

const forward = "linear-gradient(90deg, black 33%, transparent 67%)";
const reverse = "linear-gradient(90deg, transparent 33%, black 67%)";
function sweep(element: HTMLElement, mask: string, duration: number) {
  return element.animate([
    { maskImage: mask, maskSize: "300% 100%", maskPosition: "100% 0%" },
    { maskImage: mask, maskSize: "300% 100%", maskPosition: "0% 0%" },
  ], { duration, easing: "cubic-bezier(.45,0,.25,1)", fill: "both" });
}

// A smaller set unmounts the surplus renderers immediately. Let their last
// frames leave the stage independently of the new slot layout.
function retireFrame(source: HTMLElement, frame: Node) {
  const stage = source.closest<HTMLElement>("[data-search]");
  if (!stage) return;
  const origin = stage.getBoundingClientRect();
  const box = source.getBoundingClientRect();
  const exit = document.createElement("div");
  exit.inert = true;
  exit.setAttribute("aria-hidden", "true");
  exit.dataset.ringExit = "";
  exit.style.cssText = `position:absolute;pointer-events:none;z-index:1;left:${box.left - origin.left}px;top:${box.top - origin.top}px;width:${box.width}px;height:${box.height}px`;
  exit.append(frame);
  stage.append(exit);
  const animation = sweep(exit, reverse, 360);
  animation.onfinish = animation.oncancel = () => exit.remove();
}

// Only the outgoing frame is frozen. The new ring stays live beneath the moving
// edge, including when the user starts turning it before the handoff finishes.
export function useRingHandoff(visual: string | undefined, poster: boolean) {
  const live = useRef<HTMLDivElement>(null);
  const still = useRef<HTMLDivElement>(null);
  const frameRef = useRef<(() => HTMLCanvasElement | undefined) | null>(null);
  const leaving = useRef(false);

  useLayoutEffect(() => {
    leaving.current = false;
    return () => { leaving.current = true; };
  }, []);

  useLayoutEffect(() => {
    const incoming = live.current;
    const outgoing = still.current;
    if (!incoming || !outgoing) return;
    const clear = () => {
      outgoing.replaceChildren();
      incoming.style.removeProperty("visibility");
    };
    if (prefersReducedMotion()) { clear(); return; }
    // The requested descriptor or GLB is still loading. Keep the last painted
    // pose until either the new model or its timeout fallback is ready.
    if (!visual) return;
    const photo = poster ? incoming.querySelector("img") : null;
    const photoFrame = photo?.parentElement;
    const capture = frameRef.current;
    const extra = incoming.closest("[data-pieces] > :not(:first-child)");
    let animation: Animation | undefined;
    let previous: Animation | undefined;
    let pending = 0;
    const reveal = () => {
      pending = requestAnimationFrame(() => {
        incoming.style.removeProperty("visibility");
        animation = sweep(incoming, forward, 560);
        previous = sweep(outgoing, reverse, 560);
        animation.onfinish = () => {
          clear();
          previous?.cancel();
          animation?.cancel();
        };
      });
    };
    if (outgoing.hasChildNodes() || extra) {
      if (photo && !photo.complete) {
        photo.addEventListener("load", reveal);
        photo.addEventListener("error", reveal);
      } else reveal();
    }
    return () => {
      cancelAnimationFrame(pending);
      photo?.removeEventListener("load", reveal);
      photo?.removeEventListener("error", reveal);
      const progress = animation?.effect?.getComputedTiming().progress ?? 0;
      if (animation) animation.onfinish = null;
      animation?.cancel();
      previous?.cancel();
      if (prefersReducedMotion() || (leaving.current && !extra)) { clear(); return; }
      // Skip transient requests that barely reached the screen during fast scrubbing.
      if (!outgoing.hasChildNodes() || progress > .5) {
        const frame = poster ? photoFrame?.cloneNode(true) : capture?.();
        if (!frame) { clear(); return; }
        outgoing.replaceChildren(frame);
      }
      if (leaving.current && outgoing.firstChild) retireFrame(incoming, outgoing.firstChild);
      else incoming.style.visibility = "hidden";
    };
  }, [visual, poster]);

  return { live, still, frameRef };
}
