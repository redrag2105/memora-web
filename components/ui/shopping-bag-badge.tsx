"use client";

import { useEffect, useRef } from "react";
import { ShoppingBag } from "lucide-react";
import { cartBadgeLabel } from "@/lib/ui/cart-badge";
import { useCartSnapshot } from "./use-cart-badge";

export function ShoppingBagBadge({ iconClassName }: { iconClassName?: string }) {
  const { ids, change, status } = useCartSnapshot();
  const count = ids?.length;
  const badge = useRef<HTMLSpanElement>(null);
  const previous = useRef(change);
  useEffect(() => {
    if (previous.current === change) return;
    previous.current = change;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const motion = badge.current?.animate([{ scale: ".88" }, { scale: "1" }], { duration: 200, easing: "ease-out" });
    return () => motion?.cancel();
  }, [change]);
  return <>
    <ShoppingBag className={iconClassName} size={18} strokeWidth={1.6} aria-hidden />
    {count !== undefined && count > 0 && <span ref={badge} aria-hidden
      className="pointer-events-none absolute end-px top-[5px] grid min-h-[18px] min-w-[18px] place-items-center rounded-full bg-(--luminous-solid-gold) px-[3px] text-[11px] leading-none font-semibold whitespace-nowrap text-(--luminous-ocean) tabular-nums">
      {cartBadgeLabel(count)}
    </span>}
    <span role="status" className="sr-only">{count === undefined
      ? status === "unavailable" ? "Shopping bag count unavailable" : "Shopping bag"
      : `${count} ${count === 1 ? "ring" : "rings"} in shopping bag`}</span>
  </>;
}
