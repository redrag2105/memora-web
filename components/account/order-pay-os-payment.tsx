"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { orderPaymentView, type OrderPaymentView } from "@/lib/order-payment";

const failure = z.object({ error: z.string().min(1).max(250) });
const money = new Intl.NumberFormat("en-VN", { style: "currency", currency: "VND" });
const labels = { DEPOSIT_P1: "Deposit (P1)", MILESTONE_P2: "Milestone payment (P2)", FINAL_P3: "Final balance (P3)", FULL_PAYMENT: "Full payment" };
const unavailable = "Payment is temporarily unavailable. Check the latest payment status.";

export function OrderPayOsPayment({ orderId, scope, buttonClass }: { orderId: string; scope: "account" | "guest"; buttonClass: string }) {
  const active = useRef<AbortController | null>(null);
  const [view, setView] = useState<Exclude<OrderPaymentView, { state: "checkout" }> | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function load(snapshot?: string) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setError(null);
    const path = `/api/${scope}/orders/payment`;
    try {
      const result = await fetch(snapshot ? path : `${path}?order=${orderId}`, {
        ...(snapshot && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, snapshot }) }),
        signal: controller.signal, credentials: "same-origin", redirect: "error", cache: "no-store",
      });
      const payload: unknown = await result.json();
      controller.signal.throwIfAborted();
      if (!result.ok) {
        setView(null);
        setError(failure.safeParse(payload).data?.error ?? unavailable);
        return;
      }
      const next = orderPaymentView.parse(payload);
      if (next.state === "checkout") {
        if (!snapshot || Date.parse(next.expiresAt) <= Date.now()) throw new Error("Unexpected PayOS link");
        window.location.assign(next.url);
      } else {
        if (snapshot) throw new Error("Unexpected payment result");
        setView(next);
      }
    } catch {
      if (!controller.signal.aborted) {
        setView(null);
        setError(snapshot ? "The PayOS link could not be confirmed. Check the current payment before continuing." : unavailable);
      }
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return <div className="mt-3 grid w-fit max-w-full gap-2">
    {view?.state === "review" && <>
      <p role="status" className="text-sm">{labels[view.stage]} · {money.format(view.amount)}</p>
      <button type="button" className={buttonClass} disabled={pending} onClick={() => void load(view.snapshot)}>
        {pending ? "Checking PayOS…" : view.pending ? "Resume PayOS payment" : "Continue to PayOS"}
      </button>
    </>}
    {view?.state === "unavailable" && <p role="status" className="text-sm">There is no online payment available for this order right now.</p>}
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    <button type="button" className={buttonClass} disabled={pending} onClick={() => void load()}>
      {pending && view?.state !== "review" ? "Checking…" : view ? "Refresh payment amount" : "Review PayOS payment"}
    </button>
  </div>;
}
