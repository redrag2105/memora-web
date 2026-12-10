"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useEffectEvent, useId, useRef, useState, type FormEvent } from "react";
import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { z } from "zod";
import { CustomerLoading } from "@/components/ui/customer-feedback";
import {
  deliveryAppointmentResult, deliveryAppointmentView, deliveryNoticeOrderHref, deliveryWindowResult,
  type DeliveryAppointmentInput, type DeliveryAppointmentView, type DeliveryWindowInput,
} from "@/lib/delivery-appointment";

const failure = z.object({ error: z.string().min(1).max(250), code: z.string().optional() });
const unavailable = "Delivery dates are temporarily unavailable.";
const uncertain = "We could not confirm the delivery date. Check and retry the same date to verify the booking.";
const formatDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });
const formatDeadline = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
type Command = DeliveryAppointmentInput | DeliveryWindowInput;

export function OrderDeliveryAppointment({ orderId, scope, panelClass, buttonClass, noticeId, onOrderUpdated, onGuestAccessExpired }: {
  orderId: string; scope: "account" | "guest"; panelClass: string; buttonClass: string;
  noticeId?: string; onOrderUpdated?: () => void; onGuestAccessExpired?: () => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const title = useId();
  const dateField = `${title}-date`;
  const active = useRef<AbortController | null>(null);
  const [view, setView] = useState<DeliveryAppointmentView | null>(null);
  const [retry, setRetry] = useState<Command | null>(null);
  const [pending, setPending] = useState(Boolean(noticeId));
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const [homeDeliveryClosed, setHomeDeliveryClosed] = useState(false);
  const firstRead = useEffectEvent(() => void load());
  useEffect(() => {
    if (noticeId) firstRead();
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [noticeId, orderId, scope]);

  async function load(command?: Command) {
    if (active.current || (command && writesBlocked)) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setNotice(null);
    const path = `/api/${scope}/orders/delivery-appointment`;
    const windowCommand = command && "response" in command ? command : undefined;
    const readLatest = async () => {
      const latest = await fetch(`${path}?order=${orderId}`, {
        signal: controller.signal, credentials: "same-origin", cache: "no-store", redirect: "error",
      });
      if (!latest.ok) return;
      const result = deliveryAppointmentView.safeParse(await latest.json());
      controller.signal.throwIfAborted();
      if (result.success) setView(result.data);
    };
    try {
      const response = await fetch(command ? path : `${path}?order=${orderId}`, {
        ...(command && { method: windowCommand ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" }, body: JSON.stringify(command) }),
        signal: controller.signal, credentials: "same-origin", cache: "no-store", redirect: "error",
      });
      const payload: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        const error = failure.safeParse(payload).data;
        setRetry(command && (response.status === 429 || response.status >= 500) ? command : null);
        setView(null);
        setNotice({ error: true, text: error?.error ?? unavailable });
        if (response.status === 401) onGuestAccessExpired?.();
        if (error?.code === "DELIVERY_DECLINE_LIMIT_REACHED") setHomeDeliveryClosed(true);
        if (error?.code === "WINDOW_NOTICE_CHANGED") await readLatest().catch(() => undefined);
      } else if (windowCommand) {
        const reply = deliveryWindowResult.parse(payload);
        if (reply.response !== windowCommand.response || reply.windowNoticeId !== windowCommand.expectedNoticeId) {
          throw new Error("Unexpected delivery window response");
        }
        setView((current) => reply.deliveryUnscheduled ? null : current?.window ? {
          ...current, window: { ...current.window, review: undefined },
        } : current);
        setRetry(null);
        setHomeDeliveryClosed(Boolean(reply.homeDeliveryClosed));
        const text = reply.response === "OK"
          ? "Reply recorded. Someone will be available to receive your order."
          : reply.homeDeliveryClosed ? "This was your second decline. Your order will switch to Store pickup, and we’ll let you know when it’s ready."
          : reply.deliveryUnscheduled ? "Your delivery slot was released. Choose a new date at no charge. You can decline one more proposed window before the order switches to Store pickup."
          : "Reply recorded. Your currently scheduled delivery has been kept.";
        setNotice({ error: false, text });
        if (reply.deliveryUnscheduled && !reply.homeDeliveryClosed) await readLatest().catch(() => undefined);
      } else if (command && "date" in command) {
        const { date, payBy } = deliveryAppointmentResult.parse(payload);
        if (date !== command.date) throw new Error("Unexpected booking date");
        setView({ date, payBy, booking: null });
        setRetry(null);
        setNotice({ error: false, text: payBy ? "Your delivery date is held pending final payment." : "Your delivery date is confirmed." });
      } else {
        setView(deliveryAppointmentView.parse(payload));
        setRetry(null);
      }
    } catch {
      if (!controller.signal.aborted) {
        setView(null);
        if (command) setRetry(command);
        setNotice({ error: true, text: windowCommand ? "We could not confirm your reply. Retry the same response or check the latest schedule."
          : command ? uncertain : unavailable });
      }
    } finally {
      if (active.current === controller) active.current = null;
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

  function respondToWindow(response: DeliveryWindowInput["response"]) {
    const window = view?.window;
    const review = window?.review;
    if (window && review) void load({ orderId, response, requestId: crypto.randomUUID(), expectedAppointmentId: review.appointmentId,
      expectedNoticeId: window.noticeId, snapshot: review.snapshot });
  }

  return (
    <section className={panelClass} aria-labelledby={title} aria-busy={pending}>
      <h3 id={title} className="text-lg font-semibold">{noticeId ? "Confirm your delivery window" : "Delivery date"}</h3>
      {noticeId && pending && !view && !notice && <CustomerLoading>Checking your delivery schedule…</CustomerLoading>}
      {view?.date && <p className="mt-2 text-sm">Scheduled for <time dateTime={view.date}>{formatDate.format(new Date(view.date))}</time> (Vietnam time).</p>}
      {view?.payBy && <p className="mt-2 text-sm">Complete final payment by <time dateTime={view.payBy}>{formatDeadline.format(new Date(view.payBy))}</time> (Vietnam time) to keep this date.</p>}
      {view?.window && <div className="mt-3 space-y-2 rounded-xl border border-ring-primary/12 px-3 py-3 text-sm">
        {noticeId && noticeId !== view.window.noticeId && <p>The window in your message changed. Review the latest window below.</p>}
        <p>Expected delivery window <strong className="wrap-anywhere">{view.window.timeWindow}</strong> (Vietnam time)</p>
        {view.window.review && <>
          <p>Can someone receive your order? Reply by <time dateTime={view.window.respondBy}>{formatDeadline.format(new Date(view.window.respondBy))}</time>.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} disabled={pending || writesBlocked} onClick={() => respondToWindow("OK")}>Someone can receive it</button>
            <button type="button" className={buttonClass} disabled={pending || writesBlocked} onClick={() => respondToWindow("NOT_AVAILABLE")}>No one can receive it</button>
          </div>
          <p>If nobody is available, we’ll release the date at no charge. After two declines, your order switches to Store pickup.</p>
        </>}
      </div>}
      {noticeId && view && !view.window && !notice && <p className="mt-2 text-sm">No delivery window is awaiting your reply.</p>}
      {notice && <p role={notice.error ? "alert" : "status"} className={`mt-2 text-sm${notice.error ? " text-red-800" : ""}`}>{notice.text}</p>}
      {homeDeliveryClosed ? (
        onOrderUpdated ? <button type="button" className={`${buttonClass} mt-3`} onClick={onOrderUpdated}>Check Store pickup</button> :
          <Link className={`${buttonClass} mt-3`} href={deliveryNoticeOrderHref(orderId, undefined, scope === "guest")}>View order</Link>
      ) : retry ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={buttonClass} disabled={pending || writesBlocked} onClick={() => void load(retry)}>
            {pending ? "Checking…" : "response" in retry ? "Retry the same reply" : "Check and retry the same date"}
          </button>
          {"response" in retry && <button type="button" className={buttonClass} disabled={pending} onClick={() => void load()}>
            Check latest schedule
          </button>}
        </div>
      ) : (
        <>
          {view?.booking ? (
            <form className="mt-3 space-y-3" key={view.booking.snapshot} onSubmit={book}>
              <div className="grid max-w-sm gap-1 text-sm font-medium">
                <label htmlFor={dateField}>{view.date ? "New delivery date (Vietnam time)" : "Delivery date (Vietnam time)"}</label>
                <select id={dateField} name="date" defaultValue="" required disabled={pending}
                  className="min-h-10 w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2">
                  <option value="" disabled>Choose a date</option>
                  {view.booking.dates.map((date) => <option key={date} value={date}>{formatDate.format(new Date(date))}</option>)}
                </select>
              </div>
              {view.date && <p className="text-sm">Changing the date keeps your delivery location and replaces the current schedule.</p>}
              {view.booking.redelivery && <p className="text-sm">The redelivery fee must be paid before dispatch. Use the separate redelivery fee section to check payment.</p>}
              {view.booking.freeRebook && <p className="text-sm">There is no fee for booking a new date for this delivery.</p>}
              {view.booking.holdForPayment && <p className="text-sm">You can hold a delivery date now and complete final payment before the booking deadline.</p>}
              <button type="submit" className={buttonClass} disabled={pending || writesBlocked}>
                {pending ? "Confirming…" : view.date ? "Reschedule delivery" : view.booking.holdForPayment ? "Hold delivery date" : "Book delivery"}
              </button>
            </form>
          ) : view && !notice && <p className="mt-2 text-sm">No delivery dates are available to book here right now.</p>}
          <button type="button" className={`${buttonClass} mt-3`} disabled={pending} onClick={() => void load()}>
            {pending && !view?.booking ? "Checking…" : view ? "Refresh delivery schedule" : "Check delivery schedule"}
          </button>
        </>
      )}
    </section>
  );
}
