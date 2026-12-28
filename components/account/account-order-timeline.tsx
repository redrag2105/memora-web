"use client";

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
  PRE_P1_ACKNOWLEDGED: "Pre-deposit notice acknowledged",
  ORDER_CREATED: "Order placed",
  ORDER_CANCELLED: "Order cancelled",
};
const formatTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

export function AccountOrderTimelinePanel({ orderId, buttonClass }: {
  orderId: string; buttonClass: string;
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
          {view.state === "ready" && (view.result.events.length || view.result.fulfillmentModeChange ? (
            <ol className={styles.activityEvents} aria-label="Recorded order events" aria-live="polite">
              {[...view.result.events, ...(view.result.fulfillmentModeChange ? [{ code: "STORE_PICKUP" as const,
                occurredAt: view.result.fulfillmentModeChange.changedAt }] : [])]
                .sort((left, right) => Date.parse(right.occurredAt) - Date.parse(left.occurredAt)).map(({ code, occurredAt }) => (
                <li key={code} className={styles.activityEvent}>
                  <p>{code === "STORE_PICKUP" ? "Changed to Store pickup" : labels[code]}</p>
                  <p className={styles.activityDate}>
                    <time dateTime={occurredAt}>{formatTime.format(new Date(occurredAt))}</time> (Vietnam time)
                  </p>
                </li>
              ))}
            </ol>
          ) : <p role="status">There’s no recorded activity for this order yet.</p>)}
        </div>
  );
}
