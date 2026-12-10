"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { z } from "zod";
import { claimWorkspacePath, type ClaimAudience, type ClaimStatus } from "@/lib/account-claims";
import { claimPaymentCheckout, claimPaymentReview } from "@/lib/claim-payment";
import { formatVND } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { secondaryAction } from "./orders/order-actions";
import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { useVisibleStatusCheck } from "./use-visible-status-check";

const issue = z.object({ error: z.string().min(1).max(250) });
const fallback = "This service payment is temporarily unavailable.";

export function ClaimPayment({ audience, claimId, quoteId, page, listStatus, onSettled }: {
  audience: ClaimAudience;
  claimId: string;
  quoteId: string;
  page: number;
  listStatus?: ClaimStatus;
  onSettled: () => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [review, setReview] = useState<z.infer<typeof claimPaymentReview>>();
  const [message, setMessage] = useState<string>();
  const [pending, setPending] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const active = useRef<AbortController | null>(null);
  const announcedSettlement = useRef<string>(undefined);

  async function requestPayment(previous?: z.infer<typeof claimPaymentReview>) {
    if (active.current || (previous && writesBlocked)) return;
    const snapshot = previous?.snapshot;
    const confirm = Boolean(snapshot);
    const request = new AbortController();
    active.current = request;
    setPending(true);
    setMessage(undefined);
    try {
      const endpoint = `${claimWorkspacePath(audience)}/payment`;
      const params = new URLSearchParams({ claim: claimId, quote: quoteId });
      const response = await fetch(confirm ? endpoint : `${endpoint}?${params}`, {
        ...(snapshot && {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ claimId, quoteId, snapshot, page, listStatus }),
        }),
        signal: request.signal, credentials: "same-origin", cache: "no-store", redirect: "error",
      });
      const payload: unknown = await response.json().catch(() => null);
      if (request.signal.aborted) return;
      if (!response.ok) {
        if (confirm || review?.attempt?.status !== "PENDING" || (response.status < 500 && response.status !== 429)) {
          setReview(undefined);
          setConfirmed(false);
        }
        setMessage(issue.safeParse(payload).data?.error ?? fallback);
        return;
      }
      if (confirm) {
        const checkout = claimPaymentCheckout.parse(payload);
        if (Date.parse(checkout.expiresAt) <= Date.now()) throw new Error(fallback);
        window.location.assign(checkout.url);
      } else {
        const next = claimPaymentReview.parse(payload);
        if (next.quoteId !== quoteId) throw new Error(fallback);
        if (next.snapshot !== review?.snapshot) setConfirmed(false);
        setReview(next);
        if (next.attempt?.status === "SUCCEEDED" && announcedSettlement.current !== quoteId) {
          announcedSettlement.current = quoteId;
          onSettled();
        }
      }
    } catch {
      if (!request.signal.aborted) {
        if (confirm || review?.attempt?.status !== "PENDING") {
          setReview(undefined);
          setConfirmed(false);
        }
        setMessage(confirm ? "The PayOS link could not be confirmed. Review the payment again before continuing." : fallback);
      }
    } finally {
      if (active.current === request) active.current = null;
      if (!request.signal.aborted) setPending(false);
    }
  }

  const readPayment = useEffectEvent(() => { void requestPayment(); });

  useEffect(() => {
    const start = new AbortController();
    void Promise.resolve().then(() => { if (!start.signal.aborted) readPayment(); });
    const restore = () => readPayment();
    window.addEventListener("pageshow", restore);
    window.addEventListener("focus", restore);
    return () => {
      start.abort();
      active.current?.abort();
      active.current = null;
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("focus", restore);
    };
  }, [audience, claimId, quoteId]);

  const resumable = review?.attempt?.checkout;
  const settled = review?.amount === 0 || review?.attempt?.status === "SUCCEEDED";
  useVisibleStatusCheck(`${audience}/${claimId}/${quoteId}`, review?.attempt?.status === "PENDING" && !confirmed,
    () => requestPayment(), { delay: 6000, interval: 6000, maximum: 20_000 });

  function resume() {
    if (writesBlocked) return;
    if (!resumable || Date.parse(resumable.expiresAt) <= Date.now()) {
      setConfirmed(false);
      void requestPayment();
      return;
    }
    window.location.assign(resumable.url);
  }

  return (
    <div className="mt-3 grid min-w-0 gap-2" aria-busy={pending}>
      {review && confirmed && !settled && <p role="status">Amount to pay through PayOS <strong>{formatVND(review.amount)}</strong></p>}
      {settled && <p role="status">{review?.amount === 0 ? "No balance is due for this quote."
        : "PayOS recorded the payment."}</p>}
      {review?.attempt?.status === "PENDING" && !resumable && <p role="status">The previous payment is pending. We’ll update its status here.</p>}
      {review?.attempt?.status === "EXPIRED" && <p role="status">The previous PayOS link expired.</p>}
      {(review?.attempt?.status === "FAILED" || review?.attempt?.status === "CANCELLED") && <p role="status">The previous payment did not complete.</p>}
      <div className="flex min-w-0 flex-wrap gap-2">
        {!settled && <Button type="button" variant={review ? "customer-primary" : "customer-secondary"} size="customer"
          disabled={Boolean(review && writesBlocked)} pending={pending} pendingLabel="Checking payment…"
          onClick={() => {
            if (resumable) resume();
            else if (!review) void requestPayment();
            else if (confirmed) void requestPayment(review);
            else setConfirmed(true);
          }}>
          {resumable ? "Resume PayOS payment" : confirmed ? "Continue to PayOS"
            : review ? "Review service payment" : "Check payment status"}
        </Button>}
        {confirmed && <button type="button" className={secondaryAction} disabled={pending} onClick={() => setConfirmed(false)}>Cancel</button>}
      </div>
      {message && <p role="alert" className="wrap-anywhere text-red-800">{message}</p>}
    </div>
  );
}
