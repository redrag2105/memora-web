"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { finalQuoteAwaitingConfirmation, finalQuoteReceiptSchema } from "@/lib/account-final-confirmation";

type Receipt = z.output<typeof finalQuoteReceiptSchema>;
const guestResponse = z.object({ confirmation: finalQuoteReceiptSchema });
const errorResponse = z.object({ error: z.string() });
const uncertain = "We couldn't verify production authorization. Refresh the quote to check its status.";

export function RetryProductionAuthorization({ scope, receipt, quoteVersion, snapshot, buttonClass, onAuthorized, onCheckStatus }: {
  scope: "account" | "guest"; receipt: Receipt; quoteVersion: number; snapshot: string; buttonClass: string;
  onAuthorized: (receipt: Receipt) => void;
  onCheckStatus: () => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const request = useRef<AbortController | null>(null);
  const [feedback, setFeedback] = useState<{ state: "sending" | "waiting" | "check"; message: string }>();
  useEffect(() => () => request.current?.abort(), []);

  async function retry() {
    if (writesBlocked || request.current || feedback?.state === "check") return;
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setFeedback({ state: "sending", message: "Checking production authorization…" });
    try {
      const { orderId, quoteId, confirmationId } = receipt;
      const response = await fetch(scope === "account" ? "/api/account/orders" : "/api/guest/orders/confirmation", {
        method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error", signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, quoteId, quoteVersion, snapshot, acknowledged: true, retryConfirmationId: confirmationId }),
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setFeedback({ state: "check", message: errorResponse.safeParse(payload).data?.error ?? uncertain });
        return;
      }
      const record = scope === "account" ? finalQuoteReceiptSchema.parse(payload) : guestResponse.parse(payload).confirmation;
      if (record.orderId !== orderId || record.quoteId !== quoteId || record.confirmationId !== confirmationId) throw new Error(uncertain);
      if (record.orderStatus === finalQuoteAwaitingConfirmation) {
        setFeedback({ state: "waiting", message: "Authorization is still pending. Try again in a moment." });
        return;
      }
      setFeedback(undefined);
      onAuthorized(record);
    } catch {
      if (!signal.aborted) setFeedback({ state: "check", message: uncertain });
    } finally {
      request.current = null;
    }
  }

  return (
    <div className="mt-2 grid min-w-0 justify-items-start gap-2 text-sm" aria-busy={feedback?.state === "sending"}>
      <button type="button" className={`${buttonClass} disabled:cursor-default disabled:opacity-60`}
        disabled={writesBlocked || feedback?.state === "sending" || feedback?.state === "check"} onClick={() => void retry()}>
        Retry production authorization
      </button>
      {feedback && <p className="wrap-anywhere" role={feedback.state === "check" ? "alert" : "status"}>{feedback.message}</p>}
      {feedback?.state === "check" && <button type="button" className={buttonClass} onClick={onCheckStatus}>Refresh quote status</button>}
    </div>
  );
}
