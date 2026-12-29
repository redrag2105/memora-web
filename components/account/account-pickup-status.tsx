"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { z } from "zod";
import { OrderDeliveryQr } from "@/components/account/order-delivery-qr";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { accountClient } from "@/lib/account-client";
import { accountPickupProgressSchema } from "@/lib/account-orders";
import { pickupStoreDay } from "@/lib/pickup-order-qr";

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

export function AccountPickupStatus({ orderId, pickupReady, buttonClass, panelClass, onGuestAccessExpired }: {
  orderId: string; pickupReady: boolean; buttonClass: string; panelClass: string;
  onGuestAccessExpired?: () => void;
}) {
  const [view, setView] = useState<PickupView>({ state: "idle" });
  const activeRequest = useRef<AbortController | null>(null);
  const initialStatus = useEffectEvent(() => { void updateStatus(); });
  useEffect(() => {
    const timer = window.setTimeout(initialStatus, 0);
    return () => { window.clearTimeout(timer); activeRequest.current?.abort(); activeRequest.current = null; };
  }, [orderId, pickupReady]);

  async function updateStatus() {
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
      if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setView({ state: "error", message: errorSchema.safeParse(payload).data?.error ?? unavailable });
        return;
      }
      const result = accountPickupProgressSchema.parse(payload);
      setView({ state: "ready", result });
    } catch {
      if (!signal.aborted) setView({ state: "error", message: unavailable });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }

  const current = view.state === "ready" && "scheduledDate" in view.result ? view.result.scheduledDate : undefined;
  const pending = view.state === "loading";

  return (
    <section className={panelClass}>
      <h3 className="text-lg font-semibold">Store handover</h3>
      <div className="mt-2 text-sm">
        {view.state === "loading" && <p role="status">Checking store handover…</p>}
        {view.state === "error" && <CustomerNotice tone="error" appearance="panel">{view.message}</CustomerNotice>}
        {view.state === "ready" && (
          <div role="status">
            <p>{statusLabels[view.result.status]}</p>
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
      {view.state === "ready" && ["CREATED", "EXPIRED"].includes(view.result.status) && current === pickupStoreDay() && (
        <OrderDeliveryQr orderId={orderId} key={orderId} pickup scope={onGuestAccessExpired ? "guest" : "account"}
          panelClass="mt-4 min-w-0 border-t border-ring-primary/12 pt-3" buttonClass={buttonClass} onGuestAccessExpired={onGuestAccessExpired} />
      )}
      {view.state === "error" && !pending && <button type="button" className={`${buttonClass} mt-3`}
        onClick={() => void updateStatus()}>Try loading store handover again</button>}
    </section>
  );
}
