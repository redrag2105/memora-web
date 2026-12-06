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
  RECOVERY_IN_PROGRESS: "The store is restoring handover access. Check again for an update.",
};
const formatTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const formatDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

export function AccountPickupStatus({ orderId, buttonClass, panelClass, onGuestAccessExpired }: {
  orderId: string; buttonClass: string; panelClass: string;
  onGuestAccessExpired?: () => void;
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
    const ordersPath = onGuestAccessExpired ? "/api/guest/orders" : "/api/account/orders";
    const request = () => fetch(`${ordersPath}?${query}`, {
      signal, credentials: "same-origin", cache: "no-store", redirect: "error",
    });
    try {
      let response = await request();
      if (response.status === 401 && onGuestAccessExpired) {
        signal.throwIfAborted();
        onGuestAccessExpired();
        return;
      }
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
            {"scheduledDate" in view.result && view.result.scheduledDate && (
              <p className="mt-1 text-ring-primary/75">
                Scheduled pickup <time dateTime={view.result.scheduledDate}>{formatDate.format(new Date(view.result.scheduledDate))}</time>
              </p>
            )}
            {view.result.status === "COMPLETED" && (
              <p className="mt-1 text-ring-primary/75">
                <time dateTime={view.result.completedAt}>{formatTime.format(new Date(view.result.completedAt))}</time> (Vietnam time)
              </p>
            )}
            {"sessionDetails" in view.result && view.result.sessionDetails && (
              <dl className="mt-2 space-y-1 text-ring-primary/75">
                <div className="flex flex-wrap gap-x-2">
                  <dt>Session expiry</dt>
                  <dd>
                    <time dateTime={view.result.sessionDetails.expiresAt}>
                      {formatTime.format(new Date(view.result.sessionDetails.expiresAt))}
                    </time> (Vietnam time)
                  </dd>
                </div>
                {view.result.sessionDetails.verifiedAt && (
                  <div className="flex flex-wrap gap-x-2">
                    <dt>Recipient verified</dt>
                    <dd>
                      <time dateTime={view.result.sessionDetails.verifiedAt}>
                        {formatTime.format(new Date(view.result.sessionDetails.verifiedAt))}
                      </time> (Vietnam time)
                    </dd>
                  </div>
                )}
                {view.result.sessionDetails.verificationExpiresAt && (
                  <div className="flex flex-wrap gap-x-2">
                    <dt>Verification valid until</dt>
                    <dd>
                      <time dateTime={view.result.sessionDetails.verificationExpiresAt}>
                        {formatTime.format(new Date(view.result.sessionDetails.verificationExpiresAt))}
                      </time> (Vietnam time)
                    </dd>
                  </div>
                )}
              </dl>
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
