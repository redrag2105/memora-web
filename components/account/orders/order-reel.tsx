"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import type { AccountOrdersPage, OrderDesignSnapshot } from "@/lib/account-orders";
import type { GuestOrderArtwork } from "@/lib/guest-orders";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { OrderRingThumbnail } from "./order-journal-row";
import s from "./orders-theatre.module.css";

type Order = AccountOrdersPage["orders"][number];

function keepSelectedVisible(node: HTMLDivElement, animate: boolean) {
  const item = node.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (!item || node.scrollWidth - node.clientWidth < 2) return;
  const width = item.getBoundingClientRect().width;
  if (item.offsetLeft < node.scrollLeft + width * .55 || item.offsetLeft + width > node.scrollLeft + node.clientWidth - width * .55) {
    node.scrollTo({ left: item.offsetLeft + (width - node.clientWidth) / 2,
      behavior: animate && !prefersReducedMotion() ? "smooth" : "instant" });
  }
}

export function OrderReel({ orders, designs, current, select, loadThrough, previousPage, nextPage }: {
  orders: Order[]; designs?: ReadonlyMap<string, GuestOrderArtwork | OrderDesignSnapshot>; current: number; select: (index: number) => void;
  loadThrough: (index: number) => void; previousPage?: () => void; nextPage?: () => void;
}) {
  const reel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  useLayoutEffect(() => {
    const node = reel.current!;
    function update() {
      const max = node.scrollWidth - node.clientWidth;
      node.dataset.edge = max < 2 ? "none" : node.scrollLeft < 2 ? "right" : node.scrollLeft >= max - 2 ? "left" : "both";
      const width = node.firstElementChild?.getBoundingClientRect().width;
      if (width) loadThrough(Math.ceil((node.scrollLeft + node.clientWidth) / width));
    }
    const resize = new ResizeObserver(() => {
      keepSelectedVisible(node, false);
      update();
    });
    resize.observe(node);
    node.addEventListener("scroll", update, { passive: true });
    update();
    return () => { resize.disconnect(); node.removeEventListener("scroll", update); };
  }, [orders.length, loadThrough]);

  useLayoutEffect(() => {
    keepSelectedVisible(reel.current!, true);
  }, [current, orders.length]);

  function step(delta: number) {
    const index = current + delta;
    if (index < 0) previousPage?.();
    else if (index >= orders.length) nextPage?.();
    else select(index);
  }

  return <div className={s.deck} aria-label="Select order" role="group" data-paged={previousPage || nextPage ? "" : undefined}>
    <button aria-label="Previous order" disabled={!current && !previousPage} onClick={() => step(-1)}><ArrowLeft /></button>
    <div className={s.reel} ref={reel} data-count={orders.length}
      onPointerDown={event => {
        drag.current = null;
        if (event.pointerType === "mouse" && event.button === 0)
          drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft, moved: false };
      }}
      onPointerMove={event => {
        const start = drag.current;
        if (!start || !event.buttons || event.currentTarget.scrollWidth <= event.currentTarget.clientWidth) return;
        const delta = start.x - event.clientX;
        if (!start.moved && Math.abs(delta) < 5) return;
        start.moved = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.scrollLeft = start.left + delta;
      }}
      onClickCapture={event => { if (event.detail && drag.current?.moved) event.stopPropagation(); drag.current = null; }}
      onKeyDown={event => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? orders.length - 1 : current + (event.key === "ArrowRight" ? 1 : -1);
        if (orders[next]) {
          select(next);
          (event.currentTarget.children[next] as HTMLElement).focus({ preventScroll: true });
        }
      }}>
      {orders.map((order, i) => {
        const pieces = designs?.get(order.id.toLowerCase())?.rings.slice(0, 3) ?? [];
        const ring = pieces[0];
        const more = order.itemsCount - pieces.length;
        return <button key={order.id} type="button" aria-pressed={current === i} tabIndex={current === i ? 0 : -1}
          onClick={() => select(i)} title={ring?.templateName}>
          <div className={s.miniature} data-pieces={pieces.length} aria-hidden>
            {pieces.length ? pieces.map((piece, index) => <OrderRingThumbnail key={"id" in piece ? piece.id : piece.itemNo ?? index} exhibition design={piece.preview}
              materialName={piece.materialName} className={s.mini} />) : <OrderRingThumbnail className={s.mini} />}
            {pieces.length > 0 && more > 0 && <strong>+{more}</strong>}
          </div>
          <span><b>{ring?.templateName || order.orderNo}</b><small>{ring?.templateName ? order.orderNo : ""}</small>
            {order.itemsCount > 1 && <em>{order.itemsCount} rings</em>}</span>
        </button>;
      })}
    </div>
    <button aria-label="Next order" disabled={current === orders.length - 1 && !nextPage} onClick={() => step(1)}><ArrowRight /></button>
  </div>;
}
