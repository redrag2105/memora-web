"use client";

import { useRef, type RefObject } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { morphType, readType } from "./order-type-motion";

type Pose = { x: number; y: number; text: string; height: number; portrait?: HTMLElement; marks?: ReturnType<typeof readType> };

// Capture only the printed copy. Never duplicate interactive controls, live regions or WebGL.
function measure(copy: HTMLElement) {
  const origin = copy.parentElement!.getBoundingClientRect();
  const poses = new Map<HTMLElement, Pose>();
  const lines = copy.querySelectorAll<HTMLElement>(":scope > :not([data-order-actions]), [data-order-actions]:not([inert]) :is(p > span, strong, a)");
  for (const line of lines) {
    const box = line.getBoundingClientRect();
    const marks = line.matches("h2,p,strong") ? readType(line, origin) : undefined;
    const portrait = !marks && line.matches("h2,p") && !line.querySelector("[data-skeleton]")
      ? line.cloneNode(true) as HTMLElement : undefined;
    portrait?.querySelectorAll("[data-travel]").forEach(node => node.removeAttribute("data-travel"));
    portrait?.removeAttribute("data-travel");
    poses.set(line, { x: box.left - origin.left, y: box.top - origin.top, height: box.height, marks,
      text: line.textContent ?? "", portrait });
  }
  return { poses, width: copy.offsetWidth, viewport: origin.width, height: origin.height };
}

export function useOrderMotion(host: RefObject<HTMLElement | null>, rows: RefObject<HTMLDivElement | null>,
  searching: boolean, exhibit: string, results: string, pieceCount: number) {
  const last = useRef<ReturnType<typeof measure> & { searching: boolean } | null>(null);
  const list = useRef<Map<string, number> | null>(null);
  const grouping = useRef<{ x: number; y: number; size: number }[]>([]);

  // Use untransformed offsets. The whole stage can be crossing the screen at
  // the same time, and its scale must not be folded into the individual rings.
  useGSAP(() => {
    const model = host.current?.querySelector<HTMLElement>("[data-pieces]");
    if (!model || prefersReducedMotion()) { grouping.current = []; return; }
    const pieces = Array.from(model.children) as HTMLElement[];
    const old = grouping.current;
    const size = model.offsetWidth;
    const next = grouping.current = pieces.slice(0, pieceCount).map(node => ({
      x: node.offsetLeft + (node.offsetWidth - size) / 2,
      y: node.offsetTop + (node.offsetWidth - size) / 2,
      size: node.offsetWidth,
    }));
    next.forEach((pose, i) => {
      const start = old[i];
      if (!start || !pose.size) return;
      gsap.from(pieces[i], { x: start.x - pose.x, y: start.y - pose.y, scale: start.size / pose.size,
        duration: .56, ease: "power3.inOut", clearProps: "transform,scale" });
    });
  }, { scope: host, dependencies: [pieceCount], revertOnUpdate: true });

  useGSAP(() => {
    const copy = host.current?.querySelector<HTMLElement>("[data-order-copy]");
    if (!copy || prefersReducedMotion()) { last.current = null; return; }
    const old = last.current;
    const next = measure(copy);
    last.current = { ...next, searching };
    // Search has its own shared-element choreography. Its transforms also apply on reversal.
    if (!old || old.searching !== searching || old.viewport !== next.viewport || old.height !== next.height) return;
    const layer = document.createElement("div");
    layer.className = copy.className;
    layer.inert = true;
    layer.setAttribute("aria-hidden", "true");
    layer.style.cssText = "inset:0;translate:none;width:100%;pointer-events:none";
    const timeline = gsap.timeline({ defaults: { ease: "power3.out", duration: .46 } });
    let beat = 0;
    for (const [line, pose] of next.poses) {
      const prev = old.poses.get(line);
      const changed = !prev || prev.text !== pose.text;
      const dy = prev ? prev.y - pose.y : 0;
      const dx = prev ? prev.x - pose.x : 0;
      if (!changed && !dx && !dy) continue;
      if (changed && prev?.marks && pose.marks) {
        morphType(timeline, layer, line, prev.marks, pose.marks);
        continue;
      }
      if (changed && prev?.portrait) {
        const ghost = prev.portrait;
        ghost.style.cssText = `position:absolute;left:${prev.x}px;top:${prev.y}px;width:${old.width}px;margin:0`;
        if (ghost.matches("p")) ghost.style.width = "fit-content";
        layer.append(ghost);
        timeline.to(ghost, { opacity: 0, duration: .21, ease: "power1.inOut" }, 0);
        timeline.call(() => ghost.remove(), [], .22);
      }
      // Let the ring selector keep focus and animate its own label.
      if (line.querySelector('[role="combobox"]') && prev) {
        timeline.from(line, { x: dx, y: dy }, 0);
      } else if (changed) {
        timeline.from(line, { opacity: 0, duration: .4 }, .065 + beat++ * .028);
      } else {
        timeline.from(line, { x: dx, y: dy, scale: prev?.height && pose.height ? prev.height / pose.height : 1,
          transformOrigin: searching ? "center" : "left center" }, 0);
      }
    }
    if (layer.childElementCount) {
      copy.before(layer);
      timeline.call(() => layer.remove());
    }
    return () => layer.remove();
  }, { scope: host, dependencies: [exhibit, searching], revertOnUpdate: true });

  useGSAP(() => {
    if (!rows.current || !searching || prefersReducedMotion()) { list.current = null; return; }
    const previous = list.current;
    const items = Array.from(rows.current.querySelectorAll<HTMLElement>("[data-result]"));
    const positions = new Map(items.map(row => [row.dataset.result!, row.offsetTop]));
    list.current = positions;
    if (!previous) return;
    const height = rows.current.clientHeight;
    items.forEach((row, i) => {
      const id = row.dataset.result!;
      const was = previous.get(id);
      const y = positions.get(id)!;
      if (was === y) return;
      const entering = was === undefined || Math.abs(was - y) > height;
      gsap.from(row, { y: entering ? 14 : was - y, opacity: entering ? 0 : .55, delay: Math.min(i, 5) * .018,
        duration: entering ? .32 : .48, ease: "power3.out" });
    });
  }, { scope: rows, dependencies: [results, searching], revertOnUpdate: true });
}
