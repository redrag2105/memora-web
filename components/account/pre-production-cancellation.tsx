"use client";

import { Button } from "@/components/ui/button";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { canReviewDirectCancellation, directCancellationResult, directCancellationReview } from "@/lib/pre-production-cancellation";

const problem = z.object({ error: z.string().min(1).max(250) });
const uncertain = "We could not confirm the cancellation. Check the latest order status before trying again.";

export function PreProductionCancellation({ audience, orderId, orderNo, orderStatus, panelClass, buttonClass, onCheckOrder }: {
  audience: "account" | "guest";
  orderId: string; orderNo: string; orderStatus: string; panelClass: string; buttonClass: string; onCheckOrder: () => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [lastReview, setReview] = useState<{ status: string; snapshot: string } | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; error?: true } | null>(null);
  const [pending, setPending] = useState(false);
  const active = useRef<AbortController | null>(null);
  const endpoint = `/api/${audience}/orders/cancel`;
  const eligibleStatus = canReviewDirectCancellation(orderStatus, audience);
  const review = lastReview?.status === orderStatus ? lastReview.snapshot : undefined;

  useEffect(() => {
    if (!eligibleStatus) return;
    const controller = new AbortController();
    void fetch(`${endpoint}?${new URLSearchParams({ order: orderId })}`, {
      credentials: "same-origin", cache: "no-store", redirect: "error", signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) return;
      const result = directCancellationReview.parse(await response.json());
      if (!controller.signal.aborted) setReview(result.review ? { status: orderStatus, snapshot: result.review } : null);
    }).catch(() => undefined);
    return () => controller.abort();
  }, [eligibleStatus, endpoint, orderId, orderStatus]);

  useEffect(() => () => active.current?.abort(), []);

  async function cancelOrder() {
    if (writesBlocked || !review || active.current || !eligibleStatus) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setReview(null);
    setFeedback(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error", signal: controller.signal,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, snapshot: review, confirmed: true }),
      });
      const payload: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        setFeedback({ error: true, message: problem.safeParse(payload).data?.error ?? uncertain });
      } else {
        if (directCancellationResult.parse(payload).orderId !== orderId) throw new Error(uncertain);
        setFeedback({ message: "Order cancelled." });
        onCheckOrder();
      }
    } catch {
      if (!controller.signal.aborted) setFeedback({ error: true, message: uncertain });
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  if (!eligibleStatus || (!review && !pending && !feedback)) return null;
  return (
    <section className={panelClass} aria-label="Cancel order before production" aria-busy={pending}>
      {pending && <p role="status" className="text-sm">Cancelling order…</p>}
      {feedback && <p role={feedback.error ? "alert" : "status"} className="text-sm">{feedback.message}</p>}
      {feedback?.error && <button type="button" className={`${buttonClass} mt-3`} onClick={onCheckOrder}>Check order status</button>}
      {review && <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button type="button" variant="customer-secondary" size="customer" disabled={writesBlocked}
            className="border-customer-error/45 text-customer-error hover:bg-customer-error/5 active:bg-customer-error/10">Cancel order</Button>
        </AlertDialogTrigger>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel order {orderNo}?</AlertDialogTitle>
            <AlertDialogDescription>{orderStatus === "AWAITING_P1"
              ? "Your first deposit is unpaid. Cancelling will end this order."
              : "This will end the order before production."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep order</AlertDialogCancel>
            <AlertDialogAction variant="customer-destructive" disabled={writesBlocked} onClick={() => void cancelOrder()}>Cancel order</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>}
    </section>
  );
}
