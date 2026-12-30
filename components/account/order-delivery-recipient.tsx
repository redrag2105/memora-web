"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { useVisibleStatusCheck } from "./use-visible-status-check";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import {
  deliveryRecipient, deliveryRecipientChangeResult, deliveryRecipientChangeView,
  type DeliveryRecipientChangeInput, type DeliveryRecipientChangeView,
} from "@/lib/delivery-recipient-change";

const failure = z.object({ error: z.string().min(1).max(250), uncertain: z.boolean().optional() });
const unavailable = "The delivery change status is temporarily unavailable.";
const uncertain = "We could not confirm your request. You can safely check and retry the same request.";
const statusMessage = {
  PENDING: "The latest delivery change request is waiting for review.",
  APPROVED: "The latest delivery change request was approved.",
  REJECTED: "The latest delivery change request was declined.",
};

export function OrderDeliveryRecipient({ orderId, scope, panelClass, buttonClass, onSaving, recipientLabel }: {
  recipientLabel?: string; orderId: string; scope: "account" | "guest"; panelClass: string; buttonClass: string; onSaving?: (saving: boolean) => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const id = useId();
  const active = useRef<AbortController | null>(null);
  const [view, setView] = useState<DeliveryRecipientChangeView | null>(null);
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState<DeliveryRecipientChangeInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string>();
  const [loaded, setLoaded] = useState(false);
  useEffect(() => () => active.current?.abort(), []);
  useVisibleStatusCheck(`${scope}/${orderId}`, (!loaded || view?.change?.status === "PENDING") && !retry,
    () => perform(), { interval: 6000, maximum: 25_000 });

  async function perform(command?: DeliveryRecipientChangeInput) {
    if (active.current || (command && writesBlocked)) return;
    const controller = new AbortController();
    active.current = controller;
    if (command) onSaving?.(true);
    setPending(true);
    setError(null);
    const path = `/api/${scope}/orders/delivery-recipient`;
    try {
      const response = await fetch(command ? path : `${path}?order=${encodeURIComponent(orderId)}`, {
        ...(command && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(command) }),
        cache: "no-store", credentials: "same-origin", redirect: "error", signal: controller.signal,
      });
      const data: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        const detail = failure.safeParse(data).data;
        if (command && (detail?.uncertain || response.status >= 500)) setRetry(command);
        else if (response.status < 500 && response.status !== 429) {
          setRetry(null);
          setView(null);
        }
        setError(detail?.error ?? (command ? uncertain : unavailable));
      } else if (command) {
        const change = deliveryRecipientChangeResult.parse(data);
        setRetry(null);
        setEditingId(undefined);
        setView({ appointment: null, change });
      } else {
        setView(deliveryRecipientChangeView.parse(data));
      }
    } catch {
      if (!controller.signal.aborted) {
        if (command) setRetry(command);
        setError(command ? uncertain : unavailable);
      }
    } finally {
      if (command) onSaving?.(false);
      active.current = null;
      if (!controller.signal.aborted) { setPending(false); setLoaded(true); }
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!view?.appointment || editingId !== view.appointment.appointmentId || retry) return;
    const form = new FormData(event.currentTarget);
    const recipient = deliveryRecipient.safeParse({ name: form.get("recipientName"), phone: form.get("recipientPhone") });
    if (!recipient.success) {
      setError("Enter a valid recipient name and phone number.");
      return;
    }
    void perform({ orderId, expectedAppointmentId: view.appointment.appointmentId, attemptId: crypto.randomUUID(), recipient: recipient.data });
  }

  return (
    <section className={panelClass} aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="text-lg font-semibold">Delivery recipient</h3>
      {recipientLabel && !view?.change && <p className="text-sm">{recipientLabel}</p>}
      {view?.change && <p role="status" className="mt-2 text-sm">{statusMessage[view.change.status]}</p>}
      {error && <p role="alert" className="mt-2 wrap-anywhere text-sm text-red-800">{error}</p>}
      {retry ? (
        <button type="button" className={`${buttonClass} mt-3`} disabled={pending || writesBlocked} onClick={() => void perform(retry)}>
          {pending ? "Checking…" : "Check and retry the same request"}
        </button>
      ) : view?.appointment && editingId !== view.appointment.appointmentId ? (
        <button type="button" className={`${buttonClass} mt-3`} disabled={pending || writesBlocked}
          onClick={() => setEditingId(view.appointment?.appointmentId)}>Change recipient</button>
      ) : view?.appointment ? (
        <form className="mt-3 space-y-3" onSubmit={submit} key={view.appointment.appointmentId}>
          <p className="text-sm">Request a new recipient for delivery on {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(view.appointment.date))}. The delivery team must approve the change.</p>
          <label className="grid max-w-sm gap-1 text-sm font-medium">
            New recipient name
            <input name="recipientName" autoComplete="off" maxLength={150} required disabled={pending}
              className="min-w-0 w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2.5" />
          </label>
          <label className="grid max-w-sm gap-1 text-sm font-medium">
            New recipient phone
            <input name="recipientPhone" type="tel" autoComplete="off" maxLength={30} required disabled={pending}
              className="min-w-0 w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2.5" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={buttonClass} disabled={pending || writesBlocked}>{pending ? "Submitting…" : "Submit recipient change"}</button>
            <button type="button" className={buttonClass} disabled={pending} onClick={() => { setEditingId(undefined); setError(null); }}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          {view && !view.change && <p className="mt-2 text-sm">A recipient change is unavailable for the current delivery.</p>}
          {!view && !pending && loaded && <button type="button" className={`${buttonClass} mt-3`} onClick={() => void perform()}>
            {error ? "Try loading the recipient again" : "Check recipient change"}
          </button>}
        </>
      )}
    </section>
  );
}
