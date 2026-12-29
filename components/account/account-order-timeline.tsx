"use client";

import type { AccountOrderView } from "@/lib/account-orders";
import { CreditCard, ClipboardCheck, PackageCheck, Store, Ban } from "lucide-react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { accountClient } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { accountOrderStatusHref } from "@/lib/account-orders";
import { accountOrderTimelineSchema, type AccountOrderTimeline } from "@/lib/account-order-timeline";
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./orders/order-detail.module.css";

type ActivityView = { state: "idle" | "loading" } | { state: "error"; message: string; signIn?: boolean } |
  { state: "ready"; result: AccountOrderTimeline };

const unavailable = "Order activity is temporarily unavailable. Please try again.";
const labels = {
  PRE_P1_ACKNOWLEDGED: ["Deposit terms acknowledged", ClipboardCheck],
  DEPOSIT_P1: ["Deposit received", CreditCard],
  FINAL_P3: ["Balance received", CreditCard],
  FULL_PAYMENT: ["Payment received", CreditCard],
  ORDER_CREATED: ["Order placed", PackageCheck],
  ORDER_CANCELLED: ["Order cancelled", Ban],
  STORE_PICKUP: ["Changed to store pickup", Store],
} as const;
const formatTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

export function AccountOrderTimelinePanel({ orderId, buttonClass, payments }: {
  orderId: string; buttonClass: string; payments?: AccountOrderView["payments"];
}) {
  const [view, setView] = useState<ActivityView>({ state: "idle" });
  const panel = useRef<HTMLDivElement>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const load = useEffectEvent(() => void readActivity());
  useEffect(() => {
    if (!panel.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
      observer.disconnect();
      load();
    }, { rootMargin: "160px 0px" });
    observer.observe(panel.current);
    return () => {
      observer.disconnect();
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, [orderId]);

  async function readActivity() {
    if (activeRequest.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setView({ state: "loading" });
    const query = new URLSearchParams({ order: orderId, timeline: "activity" });
    const request = () => fetch("/api/account/orders?" + query, {
      signal, credentials: "same-origin", cache: "no-store", redirect: "error",
    });

    try {
      let response = await request();
      if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      if (response.ok) {
        const payload: unknown = await response.json();
        signal.throwIfAborted();
        setView({ state: "ready", result: accountOrderTimelineSchema.parse(payload) });
        return;
      }

      const message = response.status === 401 ? "Sign in to view order activity."
        : response.status === 404 ? "Activity for this order is unavailable." : unavailable;
      setView({ state: "error", message, signIn: response.status === 401 });
    } catch {
      if (!signal.aborted) setView({ state: "error", message: unavailable });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }

  // Only include settled payments that have their own completion timestamp.
  const paid = payments?.state === "ready" ? payments.value.flatMap(payment => {
    const code = payment.paymentStage;
    if (payment.transactionType !== "PAYMENT" || payment.status !== "SUCCEEDED" || !payment.completedAt ||
      (code !== "DEPOSIT_P1" && code !== "FINAL_P3" && code !== "FULL_PAYMENT")) return [];
    return [{ code, occurredAt: payment.completedAt, id: payment.id } as const];
  }) : [];

  return (
        <div ref={panel} className={styles.activityContent} aria-busy={view.state === "idle" || view.state === "loading"}>
          {(view.state === "idle" || view.state === "loading") && <div role="status" data-loading-region>
            <span className="sr-only">Checking order activity…</span>
            <Skeleton className="h-5 w-48 max-w-full" />
          </div>}
          {view.state === "error" && <>
            <p role="alert">{view.message}</p>
            {view.signIn ? <Link className={`${buttonClass} mt-3`}
              href={accountSignInHref(accountOrderStatusHref({ orderId, page: 1 }))}>Sign in</Link>
              : <button type="button" className={`${buttonClass} mt-3`} onClick={() => void readActivity()}>Try again</button>}
          </>}
          {view.state === "ready" && <RecordedEvents events={[...paid, ...view.result.events]}
            change={view.result.fulfillmentModeChange} />}
        </div>
  );
}

type RecordedEvent = { code: keyof typeof labels; occurredAt: string; id?: string };

function RecordedEvents({ events, change }: {
  events: RecordedEvent[]; change?: AccountOrderTimeline["fulfillmentModeChange"];
}) {
  const ordered = [...events];
  if (change) ordered.push({ code: "STORE_PICKUP", occurredAt: change.changedAt });
  if (!ordered.length) return <p role="status">There’s no recorded activity for this order yet.</p>;
  ordered.sort((left, right) => Date.parse(right.occurredAt) - Date.parse(left.occurredAt));
  return <>
    <p className={styles.localTime}>Vietnam time</p>
    <ol className={styles.activityEvents} aria-label="Recorded order events" aria-live="polite">
      {ordered.map(({ code, occurredAt, id }) => {
        const [label, Icon] = labels[code];
        return <li key={id ?? code} className={styles.activityEvent}>
          <span className={styles.eventIcon}><Icon size={20} aria-hidden /></span>
          <p>{label}</p>
          <p className={styles.activityDate}>
            <time dateTime={occurredAt}>{formatTime.format(new Date(occurredAt))}</time>
          </p>
        </li>;
      })}
    </ol>
  </>;
}

export function GuestOrderActivity({ order }: {
  order: { createdAt: string; fulfillmentModeChange?: AccountOrderTimeline["fulfillmentModeChange"] };
}) {
  return <div className={styles.activityContent}>
    <RecordedEvents events={[{ code: "ORDER_CREATED", occurredAt: order.createdAt }]} change={order.fulfillmentModeChange} />
  </div>;
}
