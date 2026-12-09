"use client";

import Link from "next/link";
import { useRef } from "react";
import { AccountOrders } from "@/components/account/account-orders";
import { GuestOrders } from "@/components/account/guest-orders";
import { buttonVariants } from "@/components/ui/button";
import { readOrderStatusSelection } from "@/lib/account-orders";
import { upstreamOrderStatus } from "@/lib/orders/order-customer-status";
import { needsOrderHistory, readGalleryQuery } from "@/lib/orders/order-gallery-query";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { customerUi } from "@/lib/ui/memora-tw";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { cn } from "@/lib/utils";
import { OrdersHeading } from "./order-gallery-controls";
import { useOrdersLocation } from "./order-gallery-navigation";

export function OrdersWorkspace({ guestEnabled, soundwaveEnabled }: { guestEnabled: boolean; soundwaveEnabled: boolean }) {
  const params = new URLSearchParams(useOrdersLocation());
  const guest = guestEnabled && params.getAll("view").length === 1 && params.get("view") === "guest";
  const parsed = readOrderStatusSelection(Object.fromEntries(
    Array.from(params).filter(([key]) => params.getAll(key).length === 1),
  ));
  const { orderId, ringId, paymentId, transactionId, claim } = parsed;
  const gallery = readGalleryQuery(params);
  const status = needsOrderHistory(gallery) ? undefined : upstreamOrderStatus(gallery.tab);
  const detail = useRef<HTMLDivElement>(null);
  const breadcrumb = useRef<HTMLElement>(null);
  const key = [orderId, ringId, paymentId, transactionId, claim].join("/");
  const accessLink = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-1.5 text-sm" });

  useGSAP(() => {
    const content = detail.current;
    if (!orderId || !content) return;
    if (typeof window.history.state?.ordersReturn === "string") {
      window.scrollTo({ top: 0, behavior: "instant" });
      breadcrumb.current?.focus({ preventScroll: true });
    }
    if (!prefersReducedMotion()) gsap.fromTo(content, { opacity: 0.85, y: 5 }, {
      opacity: 1, y: 0, duration: 0.22, ease: "power2.out", clearProps: "opacity,transform",
    });
  }, { scope: detail, dependencies: [guest, key, orderId], revertOnUpdate: true });

  return (
    <main className={cn(customerUi.page, "pb-16")}>
      <div className={cn(customerUi.container, orderId ? "max-w-4xl" : "max-w-[1240px]", "pt-5 sm:pt-8")}>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <nav ref={breadcrumb} tabIndex={-1} aria-label="Breadcrumb" className="flex min-h-11 items-center gap-2.5 text-sm text-customer-muted">
            <Link href="/profile" className={cn(customerUi.focus, "rounded-sm hover:text-customer-ink")}>Account</Link>
            <span aria-hidden>/</span>
            <span aria-current="page" className="font-medium text-customer-ink">Orders</span>
          </nav>
          {guestEnabled && (
            <nav aria-label="Orders access" className="flex flex-wrap gap-x-2">
              <Link href={guest ? "/order-status" : "/order-status?view=guest"} prefetch={false} className={accessLink}>
                {guest ? "View account orders" : "View guest orders"}
              </Link>
              {guest && <Link href="/account/claims?view=guest" prefetch={false} className={accessLink}>View guest claims</Link>}
            </nav>
          )}
        </div>
        {orderId && <OrdersHeading />}
        <div ref={detail}>
          {guest ? <GuestOrders key={`guest-${orderId ?? "list"}`} initialOrderId={orderId} initialStatus={status} /> :
            <AccountOrders key={`account-${key}`} initialSelection={orderId ? parsed : { page: 1, status }}
              guestOrdersEnabled={guestEnabled} soundwaveEnabled={soundwaveEnabled} />}
        </div>
      </div>
    </main>
  );
}
