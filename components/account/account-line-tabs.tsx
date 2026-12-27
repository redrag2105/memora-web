"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export function AccountLineTabs<Value extends string>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [Value, string])[]; value: Value; onChange: (value: Value) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const initialized = useRef(false);
  const tween = useRef<gsap.core.Tween | null>(null);
  const measureTab = useRef<(animate: boolean) => void>(() => {});
  const { contextSafe } = useGSAP({ scope: strip });

  useGSAP(() => {
    const bar = strip.current;
    const slider = indicator.current;
    const viewport = scroller.current;
    if (!bar || !slider || !viewport) return;
    let geometry = { viewport: 0, x: 0, width: 0 };
    const measure = contextSafe((animate: boolean) => {
      const label = bar.querySelector<HTMLElement>("[aria-pressed=true] span");
      if (!label) return;
      const rect = label.getBoundingClientRect();
      const x = rect.left - bar.getBoundingClientRect().left;
      const visible = viewport.getBoundingClientRect();
      const next = { viewport: visible.width, x, width: rect.width };
      const changed = next.viewport !== geometry.viewport || next.x !== geometry.x || next.width !== geometry.width;
      geometry = next;
      const edge = rect.left < visible.left ? rect.left - visible.left - 3 :
        rect.right > visible.right ? rect.right - visible.right + 3 : 0;
      const reduced = prefersReducedMotion();
      const moving = animate && initialized.current && !reduced;
      if (edge) viewport.scrollBy({ left: edge, behavior: moving ? "smooth" : "instant" });
      if (initialized.current && !changed && !(reduced && tween.current?.isActive())) return;
      tween.current?.kill();
      const position = { x, width: rect.width, opacity: 1 };
      if (moving) tween.current = gsap.to(slider, { ...position, ease: "power3.out", duration: 0.32, overwrite: true });
      else {
        tween.current = null;
        gsap.set(slider, position);
      }
      initialized.current = true;
    });
    measureTab.current = measure;
    const resize = () => measure(false);
    const observer = new ResizeObserver(resize);
    observer.observe(viewport);
    observer.observe(bar);
    bar.querySelectorAll("button").forEach((button) => observer.observe(button));
    document.fonts.addEventListener("loadingdone", resize);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotion.addEventListener("change", resize);
    return () => {
      tween.current?.kill();
      initialized.current = false;
      measureTab.current = () => {};
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", resize);
      reducedMotion.removeEventListener("change", resize);
    };
  }, { scope: strip });
  useGSAP(() => { measureTab.current(true); }, { dependencies: [value], scope: strip });

  return (
    <div ref={scroller} data-lenis-prevent className="min-w-0 overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
      <div ref={strip} role="group" aria-label={label} className="relative flex w-max items-center gap-5 px-1 sm:gap-7">
        {options.map(([tab, label]) => (
          <button key={tab} type="button" aria-pressed={value === tab} onClick={() => onChange(tab)}
            className={cn(customerUi.focus, "min-h-12 shrink-0 rounded-sm px-0.5 text-sm text-customer-muted -outline-offset-2 hover:text-customer-ink aria-pressed:font-bold aria-pressed:text-customer-ink")}>
            <span>{label}</span>
          </button>
        ))}
        <span ref={indicator} aria-hidden className="pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-customer-ink opacity-0" />
      </div>
    </div>
  );
}
