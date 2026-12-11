"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { History } from "lucide-react";
import { accountClient } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { accountOrderStatusHref } from "@/lib/account-orders";
import { accountOrderTimelineSchema, type AccountOrderTimeline } from "@/lib/account-order-timeline";
import { OrderRecordGroup } from "./orders/account-order-records";
import { Skeleton } from "@/components/ui/skeleton";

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
  const section = useRef<HTMLDivElement>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const load = useEffectEvent(() => { void readActivity(); });
  useEffect(() => {
    if (!section.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
      observer.disconnect();
      load();
    }, { rootMargin: "240px 0px" });
    observer.observe(section.current);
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
    <div ref={section}>
      <OrderRecordGroup title="Order activity" icon={History}>
      <div className="text-sm" aria-busy={view.state === "idle" || view.state === "loading"}>
        {(view.state === "idle" || view.state === "loading") && <div role="status" data-loading-region><span className="sr-only">Checking order activity…</span>
          <Skeleton className="mt-2 h-5 w-48 max-w-full" />
        </div>}
        {view.state === "error" && <p role="alert">{view.message}</p>}
        {view.state === "error" && view.signIn && <Link className={`${buttonClass} mt-3`}
          href={accountSignInHref(accountOrderStatusHref({ orderId, page: 1 }))}>Sign in</Link>}
        {view.state === "ready" && (
          <ol className="mt-2 grid gap-2" aria-label="Recorded order events" aria-live="polite">
            {[...view.result.events, ...(view.result.fulfillmentModeChange ? [{ code: "STORE_PICKUP" as const,
              occurredAt: view.result.fulfillmentModeChange.changedAt }] : [])]
              .sort((left, right) => Date.parse(right.occurredAt) - Date.parse(left.occurredAt)).map(({ code, occurredAt }) => (
              <li key={code} className="relative border-l border-ring-accent/45 pl-4 before:absolute before:top-2 before:-left-[3px] before:size-1.5 before:rounded-full before:bg-customer-secondary">
                <p className="font-medium">{code === "STORE_PICKUP" ? "Changed to Store pickup" : labels[code]}</p>
                <p className="text-customer-muted">
                  <time dateTime={occurredAt}>{formatTime.format(new Date(occurredAt))}</time> (Vietnam time)
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
      {view.state === "error" && !view.signIn && <button type="button" className={buttonClass} onClick={() => void readActivity()}>Try again</button>}
      </OrderRecordGroup>
    </div>
  );
}
