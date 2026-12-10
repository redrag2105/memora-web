"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { orderPaymentView, type OrderPaymentView } from "@/lib/order-payment";
import { actionClass, orderTime, label } from "./orders/account-order-records";
import { orderMoney } from "./orders/order-detail-layout";
import { useOrderWritesBlocked } from "./orders/order-write-scope";

const failure = z.object({ error: z.string().min(1).max(250) });
const unavailable = "Payment is temporarily unavailable. Check the latest payment status.";

export function OrderPayOsPayment({ orderId, scope, buttonClass, dedicated, deadline, onAccessExpired, onWriting }: {
  orderId: string; scope: "account" | "guest"; buttonClass: string; dedicated?: boolean;
  deadline?: { stage: string; amountDue: number; expiresAt?: string; currency: string }; onAccessExpired?: () => void;
  onWriting?: (pending: boolean) => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const active = useRef<AbortController | null>(null);
  const leavingForCheckout = useRef(false);
  const [view, setView] = useState<Exclude<OrderPaymentView, { state: "checkout" }> | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const begin = useEffectEvent(() => { if (dedicated) void load(); });
  useEffect(() => {
    begin();
    const focus = () => begin();
    const restore = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      if (leavingForCheckout.current) {
        leavingForCheckout.current = false;
        active.current = null;
        setView(null);
        setPending(false);
        onWriting?.(false);
      }
      begin();
    };
    window.addEventListener("focus", focus);
    window.addEventListener("pageshow", restore);
    const visibility = () => { if (document.visibilityState === "visible") begin(); };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("focus", focus);
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("visibilitychange", visibility);
      active.current?.abort();
      active.current = null;
    };
  }, [onWriting]);

  async function load(snapshot?: string) {
    if (active.current || (snapshot && (stale || writesBlocked))) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    if (snapshot) { setStale(true); onWriting?.(true); }
    setError(null);
    const path = `/api/${scope}/orders/payment`;
    try {
      const result = await fetch(snapshot ? path : `${path}?order=${orderId}`, {
        ...(snapshot && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, snapshot }) }),
        signal: controller.signal, credentials: "same-origin", redirect: "error", cache: "no-store",
      });
      const payload: unknown = await result.json().catch(() => undefined);
      controller.signal.throwIfAborted();
      if (!result.ok) {
        setStale(true);
        if ([401, 403, 404, 410].includes(result.status)) {
          setView(null);
          onAccessExpired?.();
        }
        setError(failure.safeParse(payload).data?.error ?? unavailable);
        return;
      }
      const next = orderPaymentView.parse(payload);
      if (next.state === "checkout") {
        if (!snapshot) throw new Error("Unexpected PayOS link");
        if (Date.parse(next.expiresAt) <= Date.now()) {
          setView(null);
          setError("This checkout link expired. Review the current payment again.");
          return;
        }
        leavingForCheckout.current = true;
        window.location.assign(next.url);
      } else {
        if (snapshot) throw new Error("Unexpected payment result");
        setView(next);
        setStale(false);
      }
    } catch {
      if (!controller.signal.aborted) {
        leavingForCheckout.current = false;
        setStale(true);
        setError(snapshot ? "The PayOS link could not be confirmed. Check the current payment before continuing." : unavailable);
      }
    } finally {
      if (!leavingForCheckout.current) {
        if (active.current === controller) active.current = null;
        if (!controller.signal.aborted) setPending(false);
        if (snapshot) onWriting?.(false);
      }
    }
  }

  const expiresAt = view?.state === "review" && deadline?.stage === view.stage && deadline.amountDue === view.amount &&
    deadline.currency === "VND" ? deadline.expiresAt : undefined;
  return <div className={dedicated ? "grid gap-3" : "mt-3 grid w-fit max-w-full gap-2"} aria-busy={pending}>
    {dedicated && pending && !view && <div role="status" className="grid gap-3 border-b border-customer-border/35 pb-5">
      <span className="text-sm text-customer-muted">Checking the current payment…</span>
      <Skeleton className="h-10 w-40" />
      <Skeleton className="mt-2 h-11 w-48 rounded-(--radius-action)" />
    </div>}
    {view?.state === "review" && <>
      {dedicated ? <div className="grid gap-2 border-b border-customer-border/35 pb-5" aria-live="polite">
        <p className="text-sm font-semibold">{view.pending ? "Payment in progress" : label(view.stage)}</p>
        <p className="font-serif text-4xl font-semibold tabular-nums">{orderMoney(view.amount, "VND")}</p>
        <p className="text-sm text-customer-muted">Amount due · PayOS</p>
        {expiresAt && <p className="text-sm">Due <time dateTime={expiresAt}>{orderTime.format(new Date(expiresAt))}</time> (Vietnam time)</p>}
      </div> : <p role="status" className="text-sm">{label(view.stage)} · {orderMoney(view.amount, "VND")}</p>}
      <Button type="button" variant="customer-primary" size="customer" className="w-fit" pending={pending}
        disabled={stale || writesBlocked} pendingLabel="Checking PayOS…" onClick={() => void load(view.snapshot)}>
        {view.pending ? "Resume PayOS payment" : "Continue to PayOS"}
      </Button>
    </>}
    {view?.state === "unavailable" && <p role="status" className="text-sm">There is no online payment available for this order right now.</p>}
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    {(!dedicated || !pending || view) && <button type="button" className={view || dedicated ? actionClass : buttonClass} disabled={pending}
      onClick={() => void load()}>
      {pending && view?.state !== "review" ? "Checking…" : view?.state === "review" ? "Refresh payment amount" : dedicated || view ? "Check current payment" : "Review PayOS payment"}
    </button>}
  </div>;
}
