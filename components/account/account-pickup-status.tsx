"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import { accountPickupProgressSchema } from "@/lib/account-orders";

type PickupView = { state: "idle" | "loading" } | { state: "error"; message: string } |
  { state: "ready"; result: z.infer<typeof accountPickupProgressSchema> };

const errorSchema = z.object({ error: z.string() });
const unavailable = "Store handover status is temporarily unavailable. Please try again.";
const statusLabels = {
  NOT_STARTED: "No store handover is currently recorded.",
  CREATED: "A store handover session is open.",
  VERIFIED: "The store verified the recipient. Handover has not been recorded yet.",
  EXPIRED: "The store handover session expired.",
  COMPLETED: "Store handover recorded.",
};
const formatTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

export function AccountPickupStatus({ orderId, buttonClass, panelClass }: {
  orderId: string; buttonClass: string; panelClass: string;
}) {
  const [view, setView] = useState<PickupView>({ state: "idle" });
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => activeRequest.current?.abort(), []);

  async function readStatus() {
    if (activeRequest.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setView({ state: "loading" });
    const query = new URLSearchParams({ order: orderId, pickup: "status" });
    const request = () => fetch(`/api/account/orders?${query}`, {
      signal, credentials: "same-origin", cache: "no-store", redirect: "error",
    });
    try {
      let response = await request();
      if (response.status === 401 && (await accountClient.session()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setView({ state: "error", message: errorSchema.safeParse(payload).data?.error ?? unavailable });
        return;
      }
      setView({ state: "ready", result: accountPickupProgressSchema.parse(payload) });
    } catch {
      if (!signal.aborted) setView({ state: "error", message: unavailable });
    } finally {
      activeRequest.current = null;
    }
  }

  return (
    <section className={panelClass}>
      <h3 className="text-lg font-semibold">Store handover</h3>
      <div className="mt-2 text-sm" aria-busy={view.state === "loading"}>
        {view.state === "loading" && <p role="status">Checking store handover…</p>}
        {view.state === "error" && <p role="alert">{view.message}</p>}
        {view.state === "ready" && (
          <div role="status">
            <p>{statusLabels[view.result.status]}</p>
            {view.result.status === "COMPLETED" && (
              <p className="mt-1 text-ring-primary/75">
                <time dateTime={view.result.completedAt}>{formatTime.format(new Date(view.result.completedAt))}</time> (Vietnam time)
              </p>
            )}
          </div>
        )}
      </div>
      <button type="button" className={`${buttonClass} mt-3 disabled:cursor-default disabled:opacity-60`}
        disabled={view.state === "loading"} onClick={() => void readStatus()}>
        {view.state === "ready" ? "Refresh store handover status" : "View store handover status"}
      </button>
    </section>
  );
}
