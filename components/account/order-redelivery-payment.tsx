"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { useVisibleStatusCheck } from "./use-visible-status-check";

import { useEffect, useId, useRef, useState } from "react";
import { z } from "zod";
import { redeliveryPaymentView, type RedeliveryPaymentView } from "@/lib/redelivery-payment";

const failure = z.object({ error: z.string().min(1).max(250) });
const unavailable = "Redelivery fee details are temporarily unavailable.";
const amountFormat = new Intl.NumberFormat("en-VN", { style: "currency", currency: "VND" });

export function OrderRedeliveryPayment({ orderId, scope, panelClass, buttonClass, onSettled }: {
  orderId: string; scope: "account" | "guest"; panelClass: string; buttonClass: string;
  onSettled?: () => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const title = useId();
  const active = useRef<AbortController | null>(null);
  const [view, setView] = useState<RedeliveryPaymentView | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const settlementSeen = useRef(false);
  useEffect(() => () => active.current?.abort(), []);
  useVisibleStatusCheck(`${scope}/${orderId}`, !loaded || view?.state === "pending",
    () => load(), { interval: 6000, maximum: 20_000 });

  async function load(snapshot?: string) {
    if (active.current || (snapshot && writesBlocked)) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setError(null);
    const path = `/api/${scope}/orders/redelivery-payment`;
    try {
      const response = await fetch(snapshot ? path : `${path}?order=${orderId}`, {
        ...(snapshot && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, snapshot }) }),
        signal: controller.signal, credentials: "same-origin", cache: "no-store", redirect: "error",
      });
      const payload: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        if (snapshot || (response.status < 500 && response.status !== 429)) setView(null);
        setError(failure.safeParse(payload).data?.error ?? unavailable);
        return;
      }
      const next = redeliveryPaymentView.parse(payload);
      if (next.state === "checkout") {
        if (!snapshot || Date.parse(next.expiresAt) <= Date.now()) throw new Error("This payment link expired.");
        setView(null);
        window.location.assign(next.checkoutUrl);
      } else {
        setView(next);
        if (next.state === "paid" && !settlementSeen.current) {
          settlementSeen.current = true;
          onSettled?.();
        }
      }
    } catch {
      if (!controller.signal.aborted) {
        if (snapshot) setView(null);
        setError(snapshot ? "We could not confirm the PayOS link. Check the fee status before continuing." : unavailable);
      }
    } finally {
      active.current = null;
      if (!controller.signal.aborted) { setPending(false); setLoaded(true); }
    }
  }

  return (
    <section className={panelClass} aria-labelledby={title}>
      <h3 id={title} className="text-lg font-semibold">Redelivery fee</h3>
      {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
      {view?.state === "unavailable" && <p role="status" className="mt-2 text-sm">There is no redelivery fee available to pay for this order.</p>}
      {view?.state === "paid" && <p role="status" className="mt-2 text-sm">Payment of {amountFormat.format(view.amount)} for the current redelivery was confirmed.</p>}
      {(view?.state === "due" || view?.state === "pending") && (
        <div className="mt-2 space-y-2 text-sm">
          <p>{amountFormat.format(view.amount)} for the current redelivery, paid separately through PayOS.</p>
          {view.state === "pending" && <p role="status">A payment attempt is in progress. You can check its status or continue to PayOS.</p>}
          <button type="button" className={buttonClass} disabled={pending || writesBlocked} onClick={() => void load(view.snapshot)}>
            {pending ? "Checking…" : "Continue to PayOS"}
          </button>
        </div>
      )}
      {pending && !view && <p role="status" className="mt-2 text-sm">Checking the redelivery fee…</p>}
      {error && !pending && !view && <button type="button" className={`${buttonClass} mt-3`} onClick={() => void load()}>Try checking the fee again</button>}
    </section>
  );
}
