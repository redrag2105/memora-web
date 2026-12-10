"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useRef } from "react";
import { z } from "zod";
import { AccountOrders } from "@/components/account/account-orders";
import { GuestOrders } from "@/components/account/guest-orders";
import { buttonVariants } from "@/components/ui/button";
import { readOrderStatusSelection } from "@/lib/account-orders";
import { deliveryNoticeOrderHref } from "@/lib/delivery-appointment";
import { upstreamOrderStatus } from "@/lib/orders/order-customer-status";
import { needsOrderHistory, readGalleryQuery } from "@/lib/orders/order-gallery-query";
import { guestClaimsReturn } from "@/lib/orders/order-return";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { customerUi } from "@/lib/ui/memora-tw";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { cn } from "@/lib/utils";
import { useOrdersLocation } from "./order-gallery-navigation";

export function OrdersWorkspace({ guestEnabled, soundwaveEnabled }: { guestEnabled: boolean; soundwaveEnabled: boolean }) {
  const params = new URLSearchParams(useOrdersLocation());
  const guest = guestEnabled && params.getAll("view").length === 1 && params.get("view") === "guest";
  const parsed = readOrderStatusSelection(Object.fromEntries(
    Array.from(params).filter(([key]) => params.getAll(key).length === 1),
  ));
  const { orderId, ringId, paymentId, transactionId, claim } = parsed;
  const notice = params.getAll("notice");
  const deliveryNoticeId = orderId && notice.length === 1 && !ringId && !paymentId && !transactionId && !claim
    ? z.uuid().safeParse(notice[0]).data?.toLowerCase() : undefined;
  const gallery = readGalleryQuery(params);
  const status = needsOrderHistory(gallery) ? undefined : upstreamOrderStatus(gallery.tab);
  const detail = useRef<HTMLDivElement>(null);
  const key = [orderId, ringId, paymentId, transactionId, claim, deliveryNoticeId].join("/");
  const taskKey = params.has("task") ? [params.get("task"), params.get("quote"), params.get("quoteVersion")].join("/") : "";
  const previousTask = useRef(taskKey);
  const returnTo = guest && !orderId && params.getAll("return").length === 1 ? guestClaimsReturn(params.get("return") ?? undefined) : undefined;
  const accessLink = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-1.5 text-sm" });

  useGSAP(() => {
    const content = detail.current;
    if (!orderId || !content) return;
    const returnScroll = window.history.state?.orderTaskScroll;
    if (previousTask.current && !taskKey && typeof returnScroll === "number") {
      window.scrollTo({ top: returnScroll, behavior: "instant" });
    } else if (taskKey || typeof window.history.state?.ordersReturn === "string") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    previousTask.current = taskKey;
    if (!prefersReducedMotion()) gsap.fromTo(content, { opacity: 0.85, y: 5 }, {
      opacity: 1, y: 0, duration: 0.22, ease: "power2.out", clearProps: "opacity,transform",
    });
  }, { scope: detail, dependencies: [guest, key, orderId, taskKey], revertOnUpdate: true });

  return (
    <main className={cn(customerUi.page, "pb-16")}>
      <div className={cn(customerUi.container, "max-w-[1160px] pt-3 sm:pt-5")}>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <nav aria-label="Breadcrumb" className="flex min-h-11 items-center gap-2.5 text-sm text-customer-muted">
            {!guest && !orderId && <>
              <Link href="/profile" className={cn(customerUi.focus, "rounded-sm hover:text-customer-ink")}>Account</Link>
              <span aria-hidden>/</span>
            </>}
            <span className={orderId || guest ? "sr-only" : "font-medium text-customer-ink"}>Orders</span>
          </nav>
          {guestEnabled && (
            <nav aria-label="Orders access" className="flex flex-wrap gap-x-2">
              <Link href={orderId && deliveryNoticeId ? deliveryNoticeOrderHref(orderId, deliveryNoticeId, !guest) :
                guest ? "/order-status" : "/order-status?view=guest"} prefetch={false} className={accessLink}>
                {guest ? "View account orders" : "Track a guest order"}
              </Link>
              {guest && <Link href="/account/claims?view=guest" prefetch={false} className={accessLink}>View guest claims</Link>}
            </nav>
          )}
        </div>
        <div ref={detail}>
          {guest ? <GuestOrders key={`guest-${orderId ?? "list"}-${deliveryNoticeId ?? ""}`} initialOrderId={orderId}
            initialStatus={status} deliveryNoticeId={deliveryNoticeId} returnTo={returnTo} /> :
            <AccountOrders key={`account-${key}`} initialSelection={orderId ? parsed : { page: 1, status }}
              guestOrdersEnabled={guestEnabled} soundwaveEnabled={soundwaveEnabled} deliveryNoticeId={deliveryNoticeId} />}
        </div>
      </div>
    </main>
  );
}
