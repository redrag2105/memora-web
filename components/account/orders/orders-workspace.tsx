"use client";

import { useEffect, useRef } from "react";
import { z } from "zod";
import { AccountOrders } from "@/components/account/account-orders";
import { GuestOrders } from "@/components/account/guest-orders";
import { readOrderStatusSelection } from "@/lib/account-orders";
import { depositCartHref } from "@/lib/orders/mainflow";
import { guestClaimsReturn } from "@/lib/orders/order-return";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { useOrdersLocation } from "./order-gallery-navigation";
import { OrderMessage } from "./order-access";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { AccountPageShell } from "../account-page-shell";

export function OrdersWorkspace({ guestEnabled }: { guestEnabled: boolean }) {
  const params = new URLSearchParams(useOrdersLocation());
  const guest = guestEnabled && params.getAll("view").length === 1 && params.get("view") === "guest";
  const parsed = readOrderStatusSelection(Object.fromEntries(
    Array.from(params).filter(([key]) => params.getAll(key).length === 1),
  ));
  const { orderId, ringId, paymentId, transactionId, claim } = parsed;
  const notice = params.getAll("notice");
  const deliveryNoticeId = orderId && notice.length === 1 && !ringId && !paymentId && !transactionId && !claim
    ? z.uuid().safeParse(notice[0]).data?.toLowerCase() : undefined;
  const detail = useRef<HTMLDivElement>(null);
  const ringViewKey = ringId && !claim ? "ring" : ringId;
  const key = [orderId, ringViewKey, claim, deliveryNoticeId].join("/");
  const paymentRequested = Boolean(orderId && params.getAll("task").length === 1 && params.get("task") === "payment");
  const returnTo = guest && !orderId && params.getAll("return").length === 1 ? (params.get("return") === "deposit" ? depositCartHref(true) : guestClaimsReturn(params.get("return") ?? undefined)) : undefined;

  useGSAP(() => {
    const content = detail.current;
    if (!orderId || !content) return;
    if (typeof window.history.state?.ordersReturn === "string") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    if (!prefersReducedMotion()) gsap.fromTo(content, { opacity: 0.85, y: 5 }, {
      opacity: 1, y: 0, duration: 0.22, ease: "power2.out", clearProps: "opacity,transform",
    });
  }, { scope: detail, dependencies: [guest, key, orderId], revertOnUpdate: true });

  useEffect(() => {
    if (!paymentRequested || !detail.current) return;
    let frame = 0;
    const content = detail.current;
    const observer = new MutationObserver(place);
    function place() {
      const payment = content.querySelector<HTMLElement>("#order-payment-due");
      if (!payment) return;
      observer.disconnect();
      frame = window.requestAnimationFrame(() => {
        payment.focus({ preventScroll: true });
        payment.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "instant" : "smooth" });
      });
    }
    observer.observe(content, { childList: true, subtree: true });
    place();
    const timeout = window.setTimeout(() => observer.disconnect(), 8000);
    return () => { window.clearTimeout(timeout); window.cancelAnimationFrame(frame); observer.disconnect(); };
  }, [orderId, paymentRequested]);

  if (params.has("order") && !orderId) return <AccountPageShell>
    <OrderMessage scene="access" guest={guest} detail title={<>Invalid order <em>link</em></>}
      description="This link is incomplete. Find the order by its number or ring name.">
      <StorefrontLink href={guest ? "/orders?view=guest" : "/orders"}>Back to orders</StorefrontLink>
    </OrderMessage>
  </AccountPageShell>;

  return (
    <AccountPageShell className={orderId ? "max-w-[1160px]" : guest ? "group/orders pt-0! has-[[data-search]]:max-w-none! has-[[data-search]]:px-0!" : "group/orders pt-0! max-w-none! px-0!"}>
        <div ref={detail}>
          {guest ? <GuestOrders key={`guest-${orderId ?? "list"}-${deliveryNoticeId ?? ""}`} initialOrderId={orderId}
            deliveryNoticeId={deliveryNoticeId} returnTo={returnTo} /> :
            <AccountOrders key={`account-${key}`} initialSelection={orderId ? { ...parsed, paymentId: undefined, transactionId: undefined } : { page: 1 }}
              paymentId={paymentId} transactionId={transactionId}
              guestOrdersEnabled={guestEnabled} deliveryNoticeId={deliveryNoticeId} />}
        </div>
    </AccountPageShell>
  );
}
