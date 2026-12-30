"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import type { deliveryAddressReview } from "@/lib/delivery-address-lookup";
import { deliveryRecipientChangeResult, deliveryRecipientChangeView, type DeliveryRecipientChangeInput } from "@/lib/delivery-recipient-change";

const statusMessage = {
  PENDING: "Your address change is waiting for review.",
  APPROVED: "Your address change was approved.",
  REJECTED: "Your address change was declined.",
};
const failure = z.object({ error: z.string().min(1).max(250), uncertain: z.boolean().optional() });
const uncertain = "We could not confirm the change. You can check and retry the same request.";
type AddressCommand = Extract<DeliveryRecipientChangeInput, { address: unknown }>;
type Appointment = NonNullable<z.infer<typeof deliveryRecipientChangeView>["appointment"]>;
type View = { state: "idle" | "checking" } | { state: "review"; appointment: Appointment } |
  { state: "sending"; command: AddressCommand } | { state: "retry"; command: AddressCommand; error: string } |
  { state: "submitted"; status: keyof typeof statusMessage } | { state: "error"; error: string; canCheckAgain?: boolean };

export function OrderDeliveryAddressChange({ orderId, scope, review, buttonClass, onSaving }: {
  orderId: string; scope: "account" | "guest"; review: z.infer<typeof deliveryAddressReview>; buttonClass: string; onSaving?: (saving: boolean) => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const active = useRef<AbortController | null>(null);
  const [view, setView] = useState<View>({ state: "idle" });
  const route = `/api/${scope}/orders/delivery-recipient`;
  useEffect(() => () => active.current?.abort(), []);

  async function perform(command?: AddressCommand) {
    if (active.current || (command && writesBlocked)) return;
    const controller = new AbortController();
    active.current = controller;
    if (command) onSaving?.(true);
    setView(command ? { state: "sending", command } : { state: "checking" });
    try {
      const response = await fetch(command ? route : `${route}?order=${encodeURIComponent(orderId)}`, {
        ...(command && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(command) }),
        cache: "no-store", credentials: "same-origin", redirect: "error", signal: controller.signal,
      });
      const payload: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        const detail = failure.safeParse(payload).data;
        const error = detail?.error ?? "Delivery change information is temporarily unavailable.";
        setView(command && (detail?.uncertain || response.status === 429 || response.status >= 500)
          ? { state: "retry", command, error } : { state: "error", error, canCheckAgain: !command });
      } else if (command) {
        setView({ state: "submitted", status: deliveryRecipientChangeResult.parse(payload).status });
      } else {
        const { appointment, change } = deliveryRecipientChangeView.parse(payload);
        setView(appointment ? { state: "review", appointment } : { state: "error", error: change?.status === "PENDING"
          ? "A delivery change is already waiting for review." : "An address change is unavailable for this delivery.", canCheckAgain: true });
      }
    } catch {
      if (!controller.signal.aborted) setView(command ? { state: "retry", command, error: uncertain }
        : { state: "error", error: "Delivery change information is temporarily unavailable.", canCheckAgain: true });
    } finally {
      if (command) onSaving?.(false);
      if (active.current === controller) active.current = null;
    }
  }

  return (
    <div className="mt-3 space-y-2" aria-busy={view.state === "checking" || view.state === "sending"}>
      {view.state === "idle" && <button type="button" className={buttonClass} onClick={() => void perform()}>Use this address for a change request</button>}
      {view.state === "checking" && <p role="status">Checking your delivery…</p>}
      {view.state === "sending" && <p role="status">Submitting the address change…</p>}
      {view.state === "review" && <>
        <p>Request this address for your {view.appointment.date} delivery. The delivery team will review the change.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass} disabled={writesBlocked} onClick={() => void perform({ orderId, expectedAppointmentId: view.appointment.appointmentId,
            attemptId: crypto.randomUUID(), address: review })}>Submit address change</button>
          <button type="button" className={buttonClass} onClick={() => setView({ state: "idle" })}>Cancel</button>
        </div>
      </>}
      {view.state === "submitted" && <p role="status">{statusMessage[view.status]}</p>}
      {(view.state === "error" || view.state === "retry") && <p role="alert" className="wrap-anywhere text-red-800">{view.error}</p>}
      {view.state === "error" && view.canCheckAgain && <button type="button" className={buttonClass} onClick={() => void perform()}>Check delivery again</button>}
      {view.state === "retry" && <button type="button" className={buttonClass} disabled={writesBlocked} onClick={() => void perform(view.command)}>Check and retry the same request</button>}
    </div>
  );
}
