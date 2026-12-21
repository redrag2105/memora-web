"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Check, CircleAlert, Minus } from "lucide-react";
import type { PublicRingStudioStep } from "@/components/collection/public-ring-estimate";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { studioSteps } from "./studio-layout";
import { Skeleton } from "@/components/ui/skeleton";

gsap.registerPlugin(useGSAP);

export function StudioNavigation({ current, values, locked, busy, onSelect }: {
  current: PublicRingStudioStep;
  values?: Record<PublicRingStudioStep, string>;
  locked: boolean;
  busy: boolean;
  onSelect?: (id: PublicRingStudioStep) => void;
}) {
  return <StudioProgress current={current} steps={studioSteps} values={values}
    disabled={(id) => busy || (locked && id !== "ready")} onSelect={onSelect} />;
}

const statusLabels = { completed: "Completed", pending: "Pending", optional: "Optional", skipped: "Skipped", attention: "Needs attention" } as const;
export type StudioStepStatus = keyof typeof statusLabels;

export function StudioProgress<Step extends string>({ current, steps, values, statuses, variant, onSelect, disabled }: {
  current?: Step; steps: readonly { id: Step; label: string }[]; values?: Partial<Record<Step, string>>;
  statuses?: Partial<Record<Step, StudioStepStatus>>;
  variant?: "immersive" | "workbench";
  onSelect?: (id: Step) => void; disabled?: (id: Step) => boolean;
}) {
  const nav = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const previous = useRef<Step>(null);
  const describesProgress = Boolean(statuses);

  useGSAP(() => {
    const rail = nav.current;
    if (!rail) return;
    const reduce = prefersReducedMotion();
    const prior = previous.current;
    previous.current = current ?? null;

    for (const row of rail.querySelectorAll<HTMLElement>("[data-ruler-step]")) {
      const active = row.dataset.rulerStep === current;
      if (prior && !active && row.dataset.rulerStep !== prior) continue;
      const tick = row.querySelector("[data-ruler-tick]");
      const ink = row.querySelector("[data-ruler-ink]");
      const copy = row.querySelector("[data-ruler-copy]");
      const targets = [
        { element: tick, properties: { scaleX: active ? 1 : 0.46 }, duration: 0.32 },
        { element: ink, properties: { opacity: active ? 1 : 0 }, duration: describesProgress ? 0.3 : 0.21 },
        { element: copy, properties: { "--ruler-shift": active ? describesProgress ? ".55rem" : "1.25rem" : "0rem" }, duration: describesProgress ? 0.3 : 0.26 },
      ];
      targets.forEach(({ element, properties, duration }) => {
        if (!element) return;
        if (reduce || !prior) {
          gsap.killTweensOf(element);
          gsap.set(element, properties);
        } else {
          gsap.to(element, { ...properties, duration, ease: "power3.out", overwrite: "auto" });
        }
      });
    }

    const activeButton = rail.querySelector<HTMLElement>('[aria-current="step"]');
    if (activeButton && rail.scrollWidth > rail.clientWidth) {
      const offset = describesProgress ? activeButton.getBoundingClientRect().left - rail.getBoundingClientRect().left + rail.scrollLeft : activeButton.offsetLeft;
      rail.scrollTo({ left: offset - (rail.clientWidth - activeButton.offsetWidth) / 2,
        behavior: reduce ? "instant" : "smooth" });
    }
    const indicator = marker.current;
    const row = activeButton?.closest("li");
    if (!indicator || !row) return;
    const markerPosition = () => {
      const vertical = window.matchMedia("(min-width: 1120px)").matches;
      return vertical ? { x: 0, y: row.offsetTop + row.offsetHeight / 2, width: 54 }
        : { x: row.offsetLeft, y: 0, width: row.offsetWidth };
    };
    let position = markerPosition();
    const placeMarker = (animate: boolean) => {
      const properties = position;
      if (animate) gsap.to(indicator, { ...properties, duration: .32, ease: "power3.out", overwrite: true });
      else {
        gsap.killTweensOf(indicator);
        gsap.set(indicator, properties);
      }
    };
    placeMarker(Boolean(prior && prior !== current && !reduce));
    const resize = new ResizeObserver(() => {
      const next = markerPosition();
      if (next.x === position.x && next.y === position.y && next.width === position.width) return;
      position = next;
      placeMarker(false);
    });
    resize.observe(rail);
    return () => resize.disconnect();
  }, { scope: nav, dependencies: [current, describesProgress, variant] });

  const StudioProgressRow = onSelect ? "button" : "div";
  return <nav ref={nav} aria-label={variant ? "Original design journey" : "Configuration steps"} data-lenis-prevent data-progress-variant={variant}
    className="relative col-span-full min-w-0 overflow-x-auto border-b border-ring-primary/12 min-[1120px]:col-span-1 min-[1120px]:overflow-y-auto min-[1120px]:border-0 min-[1120px]:pt-[clamp(1rem,3.3dvh,3rem)]">
    <ol className={variant ? "relative flex w-max min-w-full min-[1120px]:w-full min-[1120px]:flex-col" : "flex w-max min-w-full min-[1120px]:w-full min-[1120px]:flex-col"}>
      {variant && <li aria-hidden className="pointer-events-none absolute inset-0"><span ref={marker} data-journey-marker /></li>}
      {steps.map(({ id, label }, index) => <li key={id} data-ruler-step={id} data-ruler-status={statuses && (statuses[id] ?? "pending")}
        className="relative min-w-max flex-[1_0_auto] min-[1120px]:h-[clamp(5.1rem,13.3dvh,7.5rem)] min-[1120px]:min-w-0 min-[1120px]:flex-none">
        {index < steps.length - 1 && <span aria-hidden="true" className="pointer-events-none hidden min-[1120px]:block">
          <span className="absolute top-3/4 left-0 h-px w-2 bg-ring-primary/25" />
          <span className="absolute top-full left-0 h-px w-4 bg-ring-primary/25" />
          <span className="absolute top-[125%] left-0 h-px w-2 bg-ring-primary/25" />
        </span>}
        <StudioProgressRow aria-current={id === current ? "step" : undefined}
          aria-label={statuses ? [...new Set([label, id === current && "Current step", statusLabels[statuses[id] ?? "pending"], values?.[id]].filter(Boolean))].join(", ") : undefined}
          {...(onSelect && { type: "button", disabled: disabled?.(id), onClick: () => onSelect(id) })}
          className={`group/ruler relative grid h-full w-full select-none grid-cols-[auto_1fr] items-center gap-x-2 border-b-2 border-transparent px-3 py-3 text-left text-shop-muted transition-colors duration-200 enabled:hover:text-ring-primary focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-ring-primary aria-[current=step]:border-ring-primary aria-[current=step]:text-ring-primary disabled:cursor-default disabled:text-shop-muted motion-reduce:transition-none min-[1120px]:border-0 min-[1120px]:py-0 min-[1120px]:pr-7 min-[1120px]:pl-[3.375rem] min-[1120px]:focus-visible:outline-none xl:pl-[3.75rem] ${onSelect ? "cursor-pointer min-[1120px]:block" : "cursor-default min-[1120px]:flex"}`}>
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-0 hidden h-px w-9 -translate-y-1/2 bg-ring-primary/55 opacity-0 transition-opacity duration-150 group-hover/ruler:opacity-100 group-disabled/ruler:opacity-0 group-aria-[current=step]/ruler:opacity-0 motion-reduce:transition-none min-[1120px]:block xl:w-10" />
          <span data-ruler-tick aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-0 hidden h-0.5 w-15 origin-left -translate-y-1/2 transform-[scaleX(.46)] group-aria-[current=step]/ruler:transform-[scaleX(1)] min-[1120px]:block xl:w-17">
            <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-ring-primary/45" />
            <span data-ruler-ink className="absolute inset-0 bg-ring-accent opacity-0 group-aria-[current=step]/ruler:opacity-100" />
          </span>
          <span aria-hidden="true" className="text-[0.68rem] tabular-nums min-[1120px]:hidden">{String(index + 1).padStart(2, "0")}</span>
          <span data-ruler-copy className="block min-w-0 rounded-sm min-[1120px]:[transform:translateX(var(--ruler-shift,0rem))] min-[1120px]:group-focus-visible/ruler:outline-2 min-[1120px]:group-focus-visible/ruler:outline-offset-4 min-[1120px]:group-focus-visible/ruler:outline-ring-primary">
            <span aria-hidden="true" className="hidden text-[0.67rem] leading-none tracking-[0.14em] tabular-nums min-[1120px]:mb-1 min-[1120px]:block">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className={`${statuses ? "flex items-center gap-2" : "block"} text-sm font-semibold min-[1120px]:font-serif min-[1120px]:text-[clamp(1.45rem,1.64vw,1.85rem)] min-[1120px]:leading-none min-[1120px]:font-normal`}>
              {label}
              {statuses && <span aria-hidden data-ruler-mark>
                {statuses[id] === "completed" && <Check size={14} />}
                {statuses[id] === "skipped" && <Minus size={14} />}
                {statuses[id] === "attention" && <CircleAlert size={14} />}
              </span>}
            </span>
            <span title={values?.[id]} className="sr-only min-[1120px]:not-sr-only min-[1120px]:mt-1.5 min-[1120px]:block min-[1120px]:h-8 min-[1120px]:overflow-hidden min-[1120px]:text-xs min-[1120px]:leading-4">
              {values || id === "ready" ? <span className="min-[1120px]:line-clamp-2 min-[1120px]:wrap-anywhere">{values?.[id] ?? (!variant && id === "ready" ? "Check your design" : "")}</span>
                : <Skeleton className="mt-1 h-2.5 w-20 rounded-full" />}
            </span>
          </span>
        </StudioProgressRow>
      </li>)}
    </ol>
  </nav>;
}
