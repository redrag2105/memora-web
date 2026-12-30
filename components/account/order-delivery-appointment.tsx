"use client";

import { DeliveryCalendar, windowLabel } from "./orders/delivery-calendar";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from "react";
import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { z } from "zod";
import { CustomerLoading, CustomerNotice } from "@/components/ui/customer-feedback";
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

export function OrderDeliveryAppointment({ orderId, orderNo, scope, panelClass, buttonClass, noticeId, onOrderUpdated, onGuestAccessExpired, onHold, renderDetails }: {
  orderId: string; orderNo?: string; scope: "account" | "guest"; panelClass: string; buttonClass: string;
  onHold?: (hold?: { orderId: string; date: string; payBy: string }) => void;
  renderDetails?: (schedule: ReactNode, saving: boolean, view: DeliveryAppointmentView | null) => ReactNode;
  noticeId?: string; onOrderUpdated?: () => void; onGuestAccessExpired?: () => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const title = useId();
  const active = useRef<AbortController | null>(null);
  const [view, setView] = useState<DeliveryAppointmentView | null>(null);
  const [retry, setRetry] = useState<Command | null>(null);
  const [pending, setPending] = useState(true);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const [homeDeliveryClosed, setHomeDeliveryClosed] = useState(false);
  useEffect(() => {
    onHold?.(view?.date && view.payBy ? { orderId, date: view.date, payBy: view.payBy } : undefined);
    return () => onHold?.(undefined);
  }, [onHold, orderId, view?.date, view?.payBy]);
  const firstRead = useEffectEvent(() => void load());
  useEffect(() => {
    const task = window.setTimeout(firstRead, 0);
    return () => {
      window.clearTimeout(task);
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
    const readLatest = async (confirmed?: { date: string; timeWindow?: string }) => {
      const latest = await fetch(`${path}?order=${orderId}`, {
        signal: controller.signal, credentials: "same-origin", cache: "no-store", redirect: "error",
      });
      if (!latest.ok) return;
      const result = deliveryAppointmentView.safeParse(await latest.json());
      controller.signal.throwIfAborted();
      if (result.success && (!confirmed || (result.data.date === confirmed.date &&
          (!confirmed.timeWindow || result.data.timeWindow === confirmed.timeWindow)))) setView(result.data);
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
          : reply.homeDeliveryClosed ? "Your order will switch to store pickup, and we’ll let you know when it’s ready."
          : reply.deliveryUnscheduled ? "Your delivery slot was released. Choose a new date at no charge."
          : "Reply recorded. Your currently scheduled delivery has been kept.";
        setNotice({ error: false, text });
        if (reply.homeDeliveryClosed) onOrderUpdated?.();
        if (reply.deliveryUnscheduled && !reply.homeDeliveryClosed) await readLatest().catch(() => undefined);
      } else if (command && "date" in command) {
        const { date, payBy, timeWindow } = deliveryAppointmentResult.parse(payload);
        if (date !== command.date || (command.timeWindow && timeWindow !== command.timeWindow)) throw new Error("Unexpected booking date");
        setView({ date, payBy, timeWindow, booking: null });
        setRetry(null);
        await readLatest({ date, timeWindow }).catch(() => undefined);
        setNotice({ error: false, text: payBy ? "Your delivery date is held until you pay the balance." : "Your delivery date is confirmed." });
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

  function respondToWindow(response: DeliveryWindowInput["response"]) {
    const window = view?.window;
    const review = window?.review;
    if (window && review) void load({ orderId, response, requestId: crypto.randomUUID(), expectedAppointmentId: review.appointmentId,
      expectedNoticeId: window.noticeId, snapshot: review.snapshot });
  }

  const calendar = view?.booking && !homeDeliveryClosed && !retry ? (
    <DeliveryCalendar orderNo={orderNo} key={view.booking.snapshot} booking={view.booking} current={view.date}
      pending={pending} disabled={writesBlocked} onConfirm={(date, timeWindow) => {
        if (!view.booking?.dates.includes(date)) return;
        void load({ orderId, date, timeWindow, expectedAppointmentId: view.booking.expectedAppointmentId,
          snapshot: view.booking.snapshot, requestId: crypto.randomUUID() });
      }} />
  ) : null;
  return <>
    <section className={panelClass} aria-labelledby={title} aria-busy={pending}>
      <h3 id={title} className="text-lg font-semibold">{noticeId ? "Confirm your delivery window" : "Delivery date"}</h3>
      {pending && !view && !notice && <CustomerLoading>Checking your delivery schedule…</CustomerLoading>}
      {view?.date && <p className="mt-2 text-sm"><time dateTime={view.date}>{formatDate.format(new Date(view.date))}</time>{view.timeWindow && !view.window && <> · {windowLabel(view.timeWindow)}</>} · Vietnam time</p>}
      {view?.payBy && <p className="mt-2 text-sm">Pay the balance by <time dateTime={view.payBy}>{formatDeadline.format(new Date(view.payBy))}</time> (Vietnam time) to keep this date.</p>}
      {view?.window && <div className="mt-3 space-y-2 rounded-xl border border-ring-primary/12 px-3 py-3 text-sm">
        {noticeId && noticeId !== view.window.noticeId && <p>The window in your message changed. Review the latest window below.</p>}
        <p>Expected delivery window <strong className="wrap-anywhere">{view.window.timeWindow}</strong> (Vietnam time)</p>
        {view.window.review && <>
          <p>Can someone receive your order? Reply by <time dateTime={view.window.respondBy}>{formatDeadline.format(new Date(view.window.respondBy))}</time>.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} disabled={pending || writesBlocked} onClick={() => respondToWindow("OK")}>Someone can receive it</button>
            <button type="button" className={buttonClass} disabled={pending || writesBlocked} onClick={() => respondToWindow("NOT_AVAILABLE")}>No one can receive it</button>
          </div>
          <p>If nobody is available, we’ll release the date at no charge. We’ll ask you to choose a new delivery date.</p>
        </>}
      </div>}
      {noticeId && view && !view.window && !notice && <p className="mt-2 text-sm">No delivery window is awaiting your reply.</p>}
      {notice && <CustomerNotice appearance="panel" tone={notice.error ? "error" : view?.payBy ? "warning" : "success"} className="mt-2">{notice.text}</CustomerNotice>}
      {homeDeliveryClosed ? (
        onOrderUpdated ? null :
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
            calendar
          ) : view && !notice && !view.window && <p className="mt-2 text-sm">{view.scheduleLocked
            ? "The 16:00 cutoff has passed. Contact Memora for help with changes."
            : view.date ? "There are no alternative dates available right now."
            : "No delivery dates are available to book here right now."}</p>}
          {notice?.error && !pending && <button type="button" className={`${buttonClass} mt-3`} onClick={() => void load()}>Try loading the schedule again</button>}
        </>
      )}
    </section>
    {!homeDeliveryClosed && renderDetails?.(<>
      <h3>Delivery date</h3>
      {view?.date && <p>{formatDate.format(new Date(view.date))}{(view.window || view.timeWindow) && <> · {view.window?.timeWindow ?? windowLabel(view.timeWindow ?? "")}</>} · Vietnam time</p>}
      {notice && <p role="status">{notice.text}</p>}
      {calendar ?? <p>{pending ? "Checking the schedule…" : view?.scheduleLocked ? "The 16:00 cutoff has passed." : "No alternative dates are available right now."}</p>}
    </>, pending, view)}
  </>;
}
