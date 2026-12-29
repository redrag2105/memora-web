"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { Check, CircleAlert, Minus } from "lucide-react";
import type { PublicRingStudioStep } from "@/components/collection/public-ring-estimate";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { studioSteps } from "./studio-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { motionEasing, reducedMotionQuery } from "@/lib/motion";

export function StudioNavigation({ current, values, statuses, locked, busy, onSelect }: {
  current?: PublicRingStudioStep;
  values?: Partial<Record<PublicRingStudioStep, string>>;
  statuses?: Partial<Record<PublicRingStudioStep, StudioStepStatus>>;
  locked: boolean;
  busy: boolean;
  onSelect?: (id: PublicRingStudioStep) => void;
}) {
  return <StudioProgress current={current} steps={studioSteps} values={values} statuses={statuses}
    mobileLabels={{ material: "Metal", gemstone: "Gems", size: "Size", package: "Engraving" }}
    disabled={(id) => busy || (locked && id !== "ready")} onSelect={onSelect} />;
}

const statusLabels = { completed: "Completed", pending: "Not started", optional: "Optional", skipped: "Skipped", attention: "Needs attention",
  assessment: "Technical assessment pending", setup: "Setup incomplete" } as const;
export type StudioStepStatus = keyof typeof statusLabels;

export function StudioProgress<Step extends string>({ current, steps, values, statuses, visited, variant, mobileLabels, onSelect, disabled, chapters, architectural }: {
  current?: Step; steps: readonly { id: Step; label: string }[]; values?: Partial<Record<Step, string>>;
  statuses?: Partial<Record<Step, StudioStepStatus>>;
  visited?: readonly Step[];
  variant?: "immersive" | "workbench";
  chapters?: boolean;
  architectural?: boolean;
  mobileLabels?: Partial<Record<Step, string>>;
  onSelect?: (id: Step) => void; disabled?: (id: Step) => boolean;
}) {
  const nav = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const previous = useRef<Step>(null);
  const describesProgress = Boolean(statuses);

  useGSAP(() => {
    const rail = nav.current;
    if (!rail || variant) return;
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
        { element: copy, properties: { "--ruler-shift": active ? ".55rem" : "0rem" }, duration: describesProgress ? 0.3 : 0.26 },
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
  }, { scope: nav, dependencies: [current, describesProgress, variant] });

  useLayoutEffect(() => {
    const rail = nav.current;
    const indicator = marker.current;
    const activeControl = rail?.querySelector<HTMLElement>('[aria-current="step"]');
    const row = activeControl?.closest("li");
    if (!variant || !rail || !indicator || !row) return;
    const vertical = window.matchMedia("(min-width: 1120px)");
    const reduced = window.matchMedia(reducedMotionQuery);
    let movement: Animation | undefined;
    let destination: Keyframe | undefined;

    function positionMarker(animate: boolean) {
      if (!indicator || !row) return;
      const isVertical = !architectural && vertical.matches;
      const target = architectural && activeControl ? activeControl : row;
      const offset = architectural && row.parentElement
        ? target.getBoundingClientRect().left - row.parentElement.getBoundingClientRect().left : row.offsetLeft;
      const next = {
        transform: isVertical
          ? `translateY(${row.offsetTop + (row.offsetHeight - indicator.offsetHeight) / 2}px)`
          : `translateX(${offset}px)`,
        width: isVertical ? "48px" : `${target.getBoundingClientRect().width}px`,
      };
      if (next.transform === destination?.transform && next.width === destination.width && !reduced.matches) return;
      const style = getComputedStyle(indicator);
      const start = { transform: style.transform, width: style.width };
      movement?.cancel();
      destination = next;
      Object.assign(indicator.style, next);
      if (animate && start.transform !== "none" && !reduced.matches) {
        // Let the leading edge travel a little faster, preserving the width at both stops.
        const frames: Keyframe[] = [start, next];
        if (architectural) {
          const x = new DOMMatrixReadOnly(start.transform).m41;
          const width = parseFloat(start.width);
          const stretch = Math.min(9, Math.abs(offset - x) * .04);
          frames.splice(1, 0, { offset: .5, width: `${(width + target.offsetWidth) / 2 + stretch}px`,
            transform: `translateX(${(x + offset - stretch) / 2}px)` });
        }
        movement = indicator.animate(frames, { duration: architectural ? 440 : 320, easing: motionEasing.standard });
      }
    }

    const containActive = (animate: boolean) => {
      if ((architectural || !vertical.matches) && rail.scrollWidth > rail.clientWidth) {
        rail.scrollTo({ left: row.offsetLeft - (rail.clientWidth - row.offsetWidth) / 2,
          behavior: animate && !reduced.matches ? "smooth" : "instant" });
      }
    };
    positionMarker(true);
    containActive(true);
    const indicateOverflow = () => {
      if (!architectural) return;
      rail.toggleAttribute("data-overflow-end", rail.scrollLeft + rail.clientWidth + 2 < rail.scrollWidth);
    };
    indicateOverflow();
    rail.addEventListener("scroll", indicateOverflow, { passive: true });
    const realign = () => positionMarker(false);
    let railWidth = rail.clientWidth;
    const resize = new ResizeObserver(() => {
      realign();
      indicateOverflow();
      if (railWidth !== rail.clientWidth) {
        railWidth = rail.clientWidth;
        containActive(false);
      }
    });
    resize.observe(rail);
    resize.observe(row);
    if (architectural && activeControl) resize.observe(activeControl);
    if (row.parentElement) resize.observe(row.parentElement);
    reduced.addEventListener("change", realign);
    vertical.addEventListener("change", realign);
    return () => {
      resize.disconnect();
      rail.removeEventListener("scroll", indicateOverflow);
      reduced.removeEventListener("change", realign);
      vertical.removeEventListener("change", realign);
      if (movement?.playState === "running") {
        const style = getComputedStyle(indicator);
        Object.assign(indicator.style, { transform: style.transform, width: style.width });
      }
      movement?.cancel();
    };
  }, [current, variant, architectural]);

  const StudioProgressRow = onSelect ? "button" : "div";
  return <nav ref={nav} aria-label={chapters ? "Design chapters" : variant ? "Original design journey" : "Configuration steps"} data-lenis-prevent data-progress-variant={variant}
    data-chapter-ruler={chapters || undefined} data-studio-progress={architectural || undefined}
    data-compact-labels={mobileLabels ? "" : undefined}
    className="relative col-span-full min-w-0 overflow-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-b border-ring-primary/12 min-[1120px]:col-span-1 min-[1120px]:border-0 min-[1120px]:pt-[clamp(1rem,3.3dvh,3rem)]">
    <ol className={variant ? "relative flex w-max min-w-full min-[1120px]:w-full min-[1120px]:flex-col" : "flex w-max min-w-full min-[1120px]:w-full min-[1120px]:flex-col"}>
      {variant && <li aria-hidden className="pointer-events-none absolute inset-0"><span ref={marker} data-journey-marker /></li>}
      {steps.map(({ id, label }, index) => {
        const status = statuses?.[id] ?? "pending";
        const visitedOnly = id !== current && visited?.includes(id) && (status === "pending" || status === "optional");
        return <li key={id} data-ruler-step={id} data-ruler-status={statuses && status} data-ruler-visited={visitedOnly || undefined}
        data-ruler-divider={architectural && id === "ready" && steps.length === 6 || undefined}
        className="relative min-w-max flex-[1_0_auto] min-[1120px]:min-h-[clamp(4.15rem,10dvh,6.4rem)] min-[1120px]:min-w-0 min-[1120px]:flex-none">
        {index < steps.length - 1 && <span data-ruler-subticks aria-hidden="true" className="pointer-events-none hidden min-[1120px]:block">
          <span className="absolute top-3/4 left-0 h-px w-2 bg-ring-primary/25" />
          <span className="absolute top-full left-0 h-px w-4 bg-ring-primary/25" />
          <span className="absolute top-[125%] left-0 h-px w-2 bg-ring-primary/25" />
        </span>}
        <StudioProgressRow aria-current={id === current ? "step" : undefined}
          data-ruler-control="" title={status === "setup" ? statusLabels.setup : undefined}
          aria-label={statuses ? [...new Set([label, id === current && "Current step",
            id === current && status === "pending" ? "In progress" : visitedOnly ? "Visited"
              : chapters && status === "completed" ? "Ready"
                : chapters && status === "pending" ? "Selection pending" : statusLabels[status], values?.[id]].filter(Boolean))].join(", ") : undefined}
          {...(onSelect && { type: "button", disabled: disabled?.(id), onClick: () => onSelect(id) })}
          className={`group/ruler relative grid size-full select-none grid-cols-[auto_minmax(0,1fr)] items-center gap-x-1.5 border-b-2 border-transparent px-2 py-2 text-left text-shop-muted transition-colors duration-200 enabled:hover:text-ring-primary focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-ring-primary aria-[current=step]:border-ring-primary aria-[current=step]:text-ring-primary disabled:cursor-default disabled:[&:not([aria-current])]:text-shop-muted motion-reduce:transition-none min-[768px]:px-3 min-[1120px]:min-h-[inherit] min-[1120px]:border-0 min-[1120px]:py-2 min-[1120px]:pr-2 min-[1120px]:pl-10 min-[1120px]:focus-visible:outline-none ${onSelect ? "cursor-pointer min-[1120px]:block" : "cursor-default min-[1120px]:flex"}`}>
          {!variant && <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-0 hidden h-px w-9 -translate-y-1/2 bg-ring-primary/55 opacity-0 transition-opacity duration-150 group-hover/ruler:opacity-100 group-disabled/ruler:opacity-0 group-aria-[current=step]/ruler:opacity-0 motion-reduce:transition-none min-[1120px]:block xl:w-10" />}
          <span data-ruler-tick aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-0 hidden h-0.5 w-8 origin-left -translate-y-1/2 transform-[scaleX(.46)] group-aria-[current=step]/ruler:transform-[scaleX(1)] min-[1120px]:block">
            <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-ring-primary/45" />
            {!variant && <span data-ruler-ink className="absolute inset-0 bg-ring-accent opacity-0 group-aria-[current=step]/ruler:opacity-100" />}
          </span>
          <span data-ruler-index aria-hidden="true" className="text-[0.68rem] tabular-nums min-[1120px]:hidden">{String(index + 1).padStart(2, "0")}</span>
          <span data-ruler-copy className="block min-w-0 rounded-sm min-[1120px]:[transform:translateX(var(--ruler-shift,0rem))] min-[1120px]:group-focus-visible/ruler:outline-2 min-[1120px]:group-focus-visible/ruler:outline-offset-4 min-[1120px]:group-focus-visible/ruler:outline-ring-primary">
            <span data-ruler-index aria-hidden="true" className="hidden text-xs leading-none tracking-[0.09em] tabular-nums min-[1120px]:mb-1 min-[1120px]:block">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span data-ruler-label className={`${statuses ? "flex items-center gap-1.5" : "block"} wrap-anywhere text-sm font-semibold min-[1120px]:font-serif min-[1120px]:text-[clamp(1.3125rem,1.5vw,1.625rem)] min-[1120px]:leading-[1.08] min-[1120px]:font-normal min-[1120px]:group-aria-[current=step]/ruler:font-semibold`}>
              {mobileLabels?.[id] ? <><span className="hidden min-[768px]:inline">{label}</span>
                <span aria-hidden className="min-[768px]:hidden">{mobileLabels[id]}</span></> : label}
              {statuses && status !== "assessment" && !visitedOnly && <span aria-hidden data-ruler-mark className="shrink-0">
                {statuses[id] === "completed" && <Check size={14} strokeWidth={1.65} />}
                {statuses[id] === "skipped" && <Minus size={14} />}
                {statuses[id] === "attention" && <CircleAlert size={14} />}
                {statuses[id] === "setup" && <span data-ruler-setup="" />}
              </span>}
            </span>
            {(!chapters || values?.[id]) && <span data-ruler-value title={values?.[id]} className="sr-only min-[1120px]:not-sr-only min-[1120px]:mt-1 min-[1120px]:block min-[1120px]:text-[.8125rem] min-[1120px]:leading-snug">
              {values || id === "ready" ? <span className="min-[1120px]:line-clamp-2 min-[1120px]:wrap-anywhere">{values?.[id] ?? (!variant && id === "ready" ? "Check your design" : "")}</span>
                : <Skeleton className="mt-1 h-2.5 w-20 rounded-full" />}
            </span>}
          </span>
        </StudioProgressRow>
      </li>;
      })}
    </ol>
  </nav>;
}
