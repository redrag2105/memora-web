"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useRef, useState } from "react";
import { accountClient } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { accountOrderStatusHref } from "@/lib/account-orders";
import { accountOrderTimelineSchema, type AccountOrderTimeline } from "@/lib/account-order-timeline";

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

export function AccountOrderTimelinePanel({ orderId, buttonClass, panelClass }: {
  orderId: string; buttonClass: string; panelClass: string;
}) {
  const [view, setView] = useState<ActivityView>({ state: "idle" });
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => activeRequest.current?.abort(), []);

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
      activeRequest.current = null;
    }
  }

  return (
    <section className={panelClass}>
      <h3 className="text-lg font-semibold">Order activity</h3>
      <div className="mt-2 text-sm" aria-busy={view.state === "loading"}>
        {view.state === "loading" && <p role="status">Checking order activity…</p>}
        {view.state === "error" && <p role="alert">{view.message}</p>}
        {view.state === "error" && view.signIn && <Link className={`${buttonClass} mt-3`}
          href={accountSignInHref(accountOrderStatusHref({ orderId, page: 1 }))}>Sign in</Link>}
        {view.state === "ready" && (
          <ol className="divide-y divide-ring-primary/12" aria-label="Recorded order events" aria-live="polite">
            {[...view.result.events, ...(view.result.fulfillmentModeChange ? [{ code: "STORE_PICKUP" as const,
              occurredAt: view.result.fulfillmentModeChange.changedAt }] : [])]
              .sort((left, right) => Date.parse(left.occurredAt) - Date.parse(right.occurredAt)).map(({ code, occurredAt }) => (
              <li key={code} className="py-2">
                <p className="font-semibold">{code === "STORE_PICKUP" ? "Changed to Store pickup" : labels[code]}</p>
                <p className="mt-1 text-ring-primary/75">
                  <time dateTime={occurredAt}>{formatTime.format(new Date(occurredAt))}</time> (Vietnam time)
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
      <button type="button" className={buttonClass + " mt-3 disabled:cursor-default disabled:opacity-60"}
        disabled={view.state === "loading"} onClick={() => void readActivity()}>
        {view.state === "ready" ? "Refresh order activity" : "View order activity"}
      </button>
    </section>
  );
}
