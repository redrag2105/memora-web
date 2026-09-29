"use client";

import gsap from "gsap";
import { CopyPlus, Minus, Plus } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "@/components/shop/atelier/designer-types";
import type { PrototypeDesignDraft } from "@/lib/prototype/design-draft";
import { getPrototypeProduct } from "@/lib/prototype/catalog";
import { cn } from "@/lib/utils";
import { pressable } from "./constants";

type DraftRingSwitcherProps = {
  draft: PrototypeDesignDraft;
  activeRingId: string;
  onSelect: (ringId: string) => void;
  onAdd: () => void;
  onRemoveSecond: () => void;
};

type IslandLayoutSnapshot = {
  height: number;
  firstItemWidth: number;
};

type IslandTransition = "add" | "remove";

export function DraftRingSwitcher({
  draft,
  activeRingId,
  onSelect,
  onAdd,
  onRemoveSecond,
}: DraftRingSwitcherProps) {
  const islandRef = useRef<HTMLDivElement>(null);
  const pendingLayoutRef = useRef<IslandLayoutSnapshot | null>(null);
  const pendingTransitionRef = useRef<IslandTransition | null>(null);
  const animatingRef = useRef(false);
  const hasTwo = draft.items.length === 2;

  const captureLayout = (): IslandLayoutSnapshot | null => {
    const island = islandRef.current;
    const firstItem = island?.querySelector<HTMLElement>(
      "[data-ring-item='1']",
    );
    if (!island || !firstItem) return null;

    return {
      height: island.getBoundingClientRect().height,
      firstItemWidth: firstItem.getBoundingClientRect().width,
    };
  };

  const handleAdd = () => {
    if (animatingRef.current) return;
    if (prefersReducedMotion()) {
      onAdd();
      return;
    }

    pendingLayoutRef.current = captureLayout();
    pendingTransitionRef.current = "add";
    onAdd();
  };

  const handleRemove = () => {
    if (animatingRef.current) return;
    if (prefersReducedMotion()) {
      onRemoveSecond();
      return;
    }

    const island = islandRef.current;
    const secondItem = island?.querySelector<HTMLElement>(
      "[data-ring-item='2']",
    );
    if (!secondItem) {
      onRemoveSecond();
      return;
    }

    animatingRef.current = true;
    const timeline = gsap.timeline({
      defaults: { ease: "power2.inOut" },
      onComplete: () => {
        pendingLayoutRef.current = captureLayout();
        pendingTransitionRef.current = "remove";
        onRemoveSecond();
      },
    });

    timeline.to(
      secondItem,
      {
        autoAlpha: 0,
        clipPath: "inset(0 50% 0 50% round 12px)",
        width: 0,
        flexGrow: 0,
        flexBasis: 0,
        paddingLeft: 0,
        paddingRight: 0,
        borderWidth: 0,
        duration: 0.52,
      },
      0,
    );
  };

  useLayoutEffect(() => {
    const island = islandRef.current;
    const snapshot = pendingLayoutRef.current;
    const transition = pendingTransitionRef.current;
    pendingLayoutRef.current = null;
    pendingTransitionRef.current = null;

    if (!island || !snapshot || !transition || prefersReducedMotion()) {
      animatingRef.current = false;
      return;
    }

    const firstItem = island.querySelector<HTMLElement>("[data-ring-item='1']");
    const secondItem = island.querySelector<HTMLElement>(
      "[data-ring-item='2']",
    );
    const actionIcon = island.querySelector<HTMLElement>(
      "[data-ring-action-icon]",
    );
    if (!firstItem) {
      animatingRef.current = false;
      return;
    }

    animatingRef.current = true;
    const targetHeight = island.getBoundingClientRect().height;
    const targetFirstItemWidth = firstItem.getBoundingClientRect().width;
    const timeline = gsap.timeline({
      defaults: { ease: "power3.inOut" },
      onComplete: () => {
        gsap.set(island, { clearProps: "height,overflow" });
        gsap.set(firstItem, { clearProps: "width,flex" });
        animatingRef.current = false;
      },
    });

    gsap.set(island, { height: snapshot.height, overflow: "hidden" });
    gsap.set(firstItem, {
      width: snapshot.firstItemWidth,
      flex: "0 0 auto",
    });

    timeline
      .to(island, { height: targetHeight, duration: 0.78 }, 0)
      .to(firstItem, { width: targetFirstItemWidth, duration: 0.78 }, 0);

    if (transition === "add") {
      if (secondItem) {
        timeline.fromTo(
          secondItem,
          { autoAlpha: 0, clipPath: "inset(0 50% 0 50% round 12px)" },
          {
            autoAlpha: 1,
            clipPath: "inset(0 0% 0 0% round 12px)",
            duration: 0.68,
            ease: "power3.out",
            clearProps: "clipPath,opacity,visibility",
          },
          0.08,
        );
      }
    }

    if (actionIcon) {
      timeline.fromTo(
        actionIcon,
        {
          autoAlpha: 0,
          rotation: transition === "add" ? -45 : 45,
          scale: 0.8,
        },
        {
          autoAlpha: 1,
          rotation: 0,
          scale: 1,
          duration: 0.48,
          ease: "power3.out",
          clearProps: "transform,opacity,visibility",
        },
        0.2,
      );
    }

    return () => {
      timeline.kill();
      gsap.set(island, { clearProps: "height,overflow" });
      gsap.set(firstItem, { clearProps: "width,flex" });
      animatingRef.current = false;
    };
  }, [draft.items.length]);

  return (
    <div className="pointer-events-auto absolute top-24 left-1/2 z-30 w-[min(92vw,34rem)] -translate-x-1/2 md:top-7">
      <div
        ref={islandRef}
        className="rounded-2xl border border-ring-primary/10 bg-white/72 p-2 shadow-[0_14px_38px_rgba(10,21,25,0.1)] backdrop-blur-xl"
      >
        <div className="flex items-center gap-2">
          {draft.items.map((item, index) => {
            const selected = item.id === activeRingId;
            const product = getPrototypeProduct(item.design.productId);
            const packageLabel = item.design.package
              ? item.design.package === "fingerprint"
                ? "Fingerprint"
                : "Soundwave"
              : "Choose package";
            return (
              <button
                key={item.id}
                data-ring-item={index + 1}
                type="button"
                onClick={() => onSelect(item.id)}
                className={cn(
                  pressable,
                  "h-[3.75rem] min-w-0 flex-1 overflow-hidden rounded-xl border px-4 py-2.5 text-left",
                  selected
                    ? "border-ring-primary bg-ring-primary text-white"
                    : "border-ring-primary/10 bg-white/45 text-ring-primary hover:border-ring-accent/55",
                )}
              >
                <span className="block truncate font-sans text-[9px] tracking-[0.2em] whitespace-nowrap uppercase opacity-60">
                  Ring Item {index + 1} · {packageLabel}
                </span>
                <span className="mt-0.5 block truncate font-serif text-base">
                  {product?.name ?? item.name}
                </span>
              </button>
            );
          })}

          {!hasTwo ? (
            <button
              type="button"
              onClick={handleAdd}
              className={cn(
                pressable,
                "flex size-12 shrink-0 items-center justify-center rounded-xl border border-dashed border-ring-accent/55 bg-ring-accent/8 text-ring-primary hover:bg-ring-accent/15",
              )}
              aria-label="Choose a second ring"
              title="Choose a second ring"
            >
              <span data-ring-action-icon className="inline-flex">
                <Plus size={18} />
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRemove}
              className={cn(
                pressable,
                "flex size-12 shrink-0 items-center justify-center rounded-xl border border-ring-primary/10 bg-white/45 text-shop-muted hover:border-red-300 hover:text-red-700",
              )}
              aria-label="Remove Ring Item 2"
              title="Remove Ring Item 2"
            >
              <span data-ring-action-icon className="inline-flex">
                <Minus size={18} />
              </span>
            </button>
          )}
        </div>

        <div className="mt-2 overflow-hidden rounded-xl border border-ring-primary/8 bg-ring-background/72 px-3 py-2">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-ring-primary">
            <div className="flex min-w-0 items-center gap-2">
              <CopyPlus size={14} className="shrink-0 text-ring-accent" />
              <span className="truncate font-sans text-[10px] tracking-[0.1em] uppercase">
                {!hasTwo
                  ? "You can choose up to 2 rings"
                  : "Each ring will be saved as a separate cart item"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
