"use client";

import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { guestPaymentHistorySchema } from "@/lib/guest-payments";
import { actionClass, PaymentActivityRows } from "./account-order-records";
import { OrderDisclosure } from "./order-detail-layout";
import { fetchOrderView } from "./order-gallery-client";
import type { z } from "zod";

type Result = { state: "loading" | "error" } |
  { state: "ready"; payments: z.output<typeof guestPaymentHistorySchema>["payments"]; readAt: number };

export function GuestPaymentActivity({ orderId, openPayment, accessExpired }: {
  orderId: string; openPayment: (id: string) => void; accessExpired: () => void;
}) {
  const [result, setResult] = useState<Result>();
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => { request.current?.abort(); request.current = null; }, []);

  async function load() {
    if (request.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    if (result?.state !== "ready") setResult({ state: "loading" });
    try {
      const response = await fetchOrderView(true, new URLSearchParams({ order: orderId, payments: "history" }), signal);
      if ([401, 403, 410].includes(response.status)) {
        signal.throwIfAborted();
        setResult(undefined);
        accessExpired();
        return;
      }
      if (!response.ok) throw new Error("Could not load payment activity");
      const data = guestPaymentHistorySchema.parse(await response.json());
      signal.throwIfAborted();
      if (data.orderId !== orderId) throw new Error("Unexpected payment activity");
      setResult({ state: "ready", payments: data.payments, readAt: Date.now() });
    } catch {
      if (!signal.aborted) setResult({ state: "error" });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return <OrderDisclosure title="Transactions" flush onOpen={() => {
      if (result?.state !== "ready" || Date.now() - result.readAt > 30_000) void load();
    }}>
      {result?.state === "loading" && <div role="status" className="grid gap-2">
        <span className="sr-only">Loading transactions…</span>
        <Skeleton className="h-14 rounded-md" /><Skeleton className="h-14 rounded-md" />
      </div>}
      {result?.state === "error" && <div role="status" className="text-sm">Payment activity is temporarily unavailable.
        <button type="button" className={actionClass} onClick={() => void load()}>Retry</button>
      </div>}
      {result?.state === "ready" && (result.payments.length ? <PaymentActivityRows payments={result.payments} openPayment={openPayment} /> :
        <p className="text-sm">This order has no payment activity yet.</p>)}
    </OrderDisclosure>;
}
