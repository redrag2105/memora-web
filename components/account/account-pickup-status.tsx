"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { z } from "zod";
import { OrderDeliveryQr } from "@/components/account/order-delivery-qr";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { accountClient } from "@/lib/account-client";
import { accountPickupProgressSchema, type pickupAppointmentInput } from "@/lib/account-orders";
import { pickupStoreDay } from "@/lib/pickup-order-qr";

type PickupView = { state: "idle" | "loading" | "saving" } | { state: "error"; message: string } |
  { state: "ready"; result: z.infer<typeof accountPickupProgressSchema>; saved?: boolean };

const errorSchema = z.object({ error: z.string() });
const unavailable = "Store handover status is temporarily unavailable. Please try again.";
const uncertain = "We could not confirm the pickup date. Refresh Store handover status before trying again.";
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

export function AccountPickupStatus({ orderId, pickupReady, buttonClass, panelClass, onGuestAccessExpired }: {
  orderId: string; pickupReady: boolean; buttonClass: string; panelClass: string;
  onGuestAccessExpired?: () => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [view, setView] = useState<PickupView>({ state: "idle" });
  const [selectedDate, setSelectedDate] = useState("");
  const activeRequest = useRef<AbortController | null>(null);
  const initialStatus = useEffectEvent(() => { void updateStatus(); });
  useEffect(() => {
    const timer = window.setTimeout(initialStatus, 0);
    return () => { window.clearTimeout(timer); activeRequest.current?.abort(); activeRequest.current = null; };
  }, [orderId, pickupReady]);

  async function updateStatus(input?: z.infer<typeof pickupAppointmentInput>) {
    if (activeRequest.current || (input && writesBlocked)) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setSelectedDate("");
    setView({ state: input ? "saving" : "loading" });
    const query = new URLSearchParams({ order: orderId, pickup: "status" });
    const ordersPath = onGuestAccessExpired ? "/api/guest/orders" : "/api/account/orders";
    const request = () => fetch(input ? ordersPath : `${ordersPath}?${query}`, {
      signal, credentials: "same-origin", cache: "no-store", redirect: "error",
      ...(input && { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }),
    });
    const fallback = input ? uncertain : unavailable;
    try {
      let response = await request();
      if (response.status === 401 && onGuestAccessExpired) {
        signal.throwIfAborted();
        onGuestAccessExpired();
        return;
      }
      if (response.status === 401 && !input && (await accountClient.recoverSession()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setView({ state: "error", message: errorSchema.safeParse(payload).data?.error ?? fallback });
        return;
      }
      const result = accountPickupProgressSchema.parse(payload);
      if (input && (!("scheduledDate" in result) || result.scheduledDate !== input.date)) {
        setView({ state: "error", message: uncertain });
        return;
      }
      setView({ state: "ready", result, saved: Boolean(input) });
    } catch {
      if (!signal.aborted) setView({ state: "error", message: fallback });
    } finally {
      activeRequest.current = null;
    }
  }

  const current = view.state === "ready" && "scheduledDate" in view.result ? view.result.scheduledDate : undefined;
  const booking = view.state === "ready" && "booking" in view.result ? view.result.booking : undefined;
  const pending = view.state === "loading" || view.state === "saving";

  return (
    <section className={panelClass}>
      <h3 className="text-lg font-semibold">Store handover</h3>
      <div className="mt-2 text-sm">
        {view.state === "loading" && <p role="status">Checking store handover…</p>}
        {view.state === "saving" && <p role="status">Saving pickup date…</p>}
        {view.state === "error" && <CustomerNotice tone="error" appearance="panel">{view.message}</CustomerNotice>}
        {view.state === "ready" && view.saved && <CustomerNotice tone="success" appearance="panel" className="mb-2">Pickup date confirmed.</CustomerNotice>}
        {view.state === "ready" && (
          <div role="status">
            <p>{statusLabels[view.result.status]}</p>
            {"scheduledDate" in view.result && view.result.scheduledDate && (
              <p className="mt-1 text-ring-primary/75">
                Scheduled pickup <time dateTime={view.result.scheduledDate}>{formatDate.format(new Date(view.result.scheduledDate))}</time>
              </p>
            )}
            {"staffRescheduleRequired" in view.result && view.result.staffRescheduleRequired && (
              <p className="mt-1 text-ring-primary/75">Contact the Store to change this pickup date.</p>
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
      {view.state === "ready" && ["CREATED", "EXPIRED"].includes(view.result.status) && current === pickupStoreDay() && (
        <OrderDeliveryQr orderId={orderId} key={orderId} pickup scope={onGuestAccessExpired ? "guest" : "account"}
          panelClass="mt-4 min-w-0 border-t border-ring-primary/12 pt-3" buttonClass={buttonClass} onGuestAccessExpired={onGuestAccessExpired} />
      )}
      {booking && (
        <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          if (booking.dates.includes(selectedDate)) void updateStatus({ orderId, date: selectedDate, snapshot: booking.snapshot });
        }}>
          <label className="flex max-w-full flex-col gap-1 text-sm font-medium">
            {current ? "New pickup date (Vietnam time)" : "Pickup date (Vietnam time)"}
            <select value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} required
              className="min-h-10 max-w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-ring-primary">
              <option value="">Choose a date</option>
              {booking.dates.map((date) => <option key={date} value={date}>{formatDate.format(new Date(date))}</option>)}
            </select>
          </label>
          <button type="submit" className={`${buttonClass} disabled:cursor-default disabled:opacity-60`} disabled={writesBlocked || !selectedDate}>
            {current ? "Reschedule pickup" : "Book pickup"}
          </button>
        </form>
      )}
      {view.state === "error" && !pending && <button type="button" className={`${buttonClass} mt-3`}
        onClick={() => void updateStatus()}>Try loading store handover again</button>}
    </section>
  );
}
