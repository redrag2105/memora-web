"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import {
  deliveryAppointmentResult, deliveryAppointmentView, type DeliveryAppointmentInput, type DeliveryAppointmentView,
} from "@/lib/delivery-appointment";

const failure = z.object({ error: z.string().min(1).max(250) });
const unavailable = "Delivery dates are temporarily unavailable.";
const uncertain = "We could not confirm the delivery date. Check and retry the same date to verify the booking.";
const formatDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });

export function OrderDeliveryAppointment({ orderId, scope, panelClass, buttonClass }: {
  orderId: string; scope: "account" | "guest"; panelClass: string; buttonClass: string;
}) {
  const title = useId();
  const active = useRef<AbortController | null>(null);
  const [view, setView] = useState<DeliveryAppointmentView | null>(null);
  const [retry, setRetry] = useState<DeliveryAppointmentInput | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function load(command?: DeliveryAppointmentInput) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setNotice(null);
    const path = `/api/${scope}/orders/delivery-appointment`;
    try {
      const response = await fetch(command ? path : `${path}?order=${orderId}`, {
        ...(command && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(command) }),
        signal: controller.signal, credentials: "same-origin", cache: "no-store", redirect: "error",
      });
      const payload: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        setRetry(command && (response.status === 429 || response.status >= 500) ? command : null);
        setView(null);
        setNotice({ error: true, text: failure.safeParse(payload).data?.error ?? unavailable });
      } else if (command) {
        const { date } = deliveryAppointmentResult.parse(payload);
        if (date !== command.date) throw new Error("Unexpected booking date");
        setView({ date, booking: null });
        setRetry(null);
        setNotice({ error: false, text: "Your delivery date is confirmed." });
      } else {
        setView(deliveryAppointmentView.parse(payload));
        setRetry(null);
      }
    } catch {
      if (!controller.signal.aborted) {
        setView(null);
        if (command) setRetry(command);
        setNotice({ error: true, text: command ? uncertain : unavailable });
      }
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  function book(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { booking } = view ?? {};
    const date = new FormData(event.currentTarget).get("date");
    if (booking && typeof date === "string" && booking.dates.includes(date)) {
      void load({ orderId, date, expectedAppointmentId: booking.expectedAppointmentId, snapshot: booking.snapshot, requestId: crypto.randomUUID() });
    }
  }

  return (
    <section className={panelClass} aria-labelledby={title}>
      <h3 id={title} className="text-lg font-semibold">Delivery date</h3>
      {view?.date && <p className="mt-2 text-sm">Scheduled for <time dateTime={view.date}>{formatDate.format(new Date(view.date))}</time> (Vietnam time).</p>}
      {notice && <p role={notice.error ? "alert" : "status"} className={`mt-2 text-sm${notice.error ? " text-red-800" : ""}`}>{notice.text}</p>}
      {retry ? (
        <button type="button" className={`${buttonClass} mt-3`} disabled={pending} onClick={() => void load(retry)}>
          {pending ? "Checking…" : "Check and retry the same date"}
        </button>
      ) : (
        <>
          {view?.booking ? (
            <form className="mt-3 space-y-3" key={view.booking.snapshot} onSubmit={book}>
              <label className="grid max-w-sm gap-1 text-sm font-medium">
                {view.date ? "New delivery date (Vietnam time)" : "Delivery date (Vietnam time)"}
                <select name="date" defaultValue="" required disabled={pending}
                  className="min-h-10 w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2">
                  <option value="" disabled>Choose a date</option>
                  {view.booking.dates.map((date) => <option key={date} value={date}>{formatDate.format(new Date(date))}</option>)}
                </select>
              </label>
              {view.date && <p className="text-sm">Changing the date keeps your delivery location and replaces the current schedule.</p>}
              {view.booking.redelivery && <p className="text-sm">The redelivery fee must be paid before dispatch. Use the separate redelivery fee section to check payment.</p>}
              <button type="submit" className={buttonClass} disabled={pending}>
                {pending ? "Confirming…" : view.date ? "Reschedule delivery" : view.booking.redelivery ? "Book redelivery" : "Book delivery"}
              </button>
            </form>
          ) : view && !notice && <p className="mt-2 text-sm">No delivery dates are available to book here right now.</p>}
          <button type="button" className={`${buttonClass} mt-3`} disabled={pending} onClick={() => void load()}>
            {pending && !view?.booking ? "Checking…" : view ? "Refresh delivery dates" : "Check delivery dates"}
          </button>
        </>
      )}
    </section>
  );
}
