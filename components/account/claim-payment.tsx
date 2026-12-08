"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { claimWorkspacePath, type ClaimAudience, type ClaimStatus } from "@/lib/account-claims";
import { claimPaymentCheckout, claimPaymentReview } from "@/lib/claim-payment";
import { formatVND } from "@/lib/formatters";

const issue = z.object({ error: z.string().min(1).max(250) });
const fallback = "This service payment is temporarily unavailable.";

export function ClaimPayment({ audience, claimId, quoteId, page, listStatus, buttonClass }: {
  audience: ClaimAudience;
  claimId: string;
  quoteId: string;
  page: number;
  listStatus?: ClaimStatus;
  buttonClass: string;
}) {
  const [review, setReview] = useState<z.infer<typeof claimPaymentReview>>();
  const [message, setMessage] = useState<string>();
  const [pending, setPending] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => { active.current?.abort(); }, []);

  async function requestPayment(confirm: boolean) {
    if (active.current || (confirm && !review)) return;
    const request = new AbortController();
    active.current = request;
    setPending(true);
    setMessage(undefined);
    try {
      const endpoint = `${claimWorkspacePath(audience)}/payment`;
      const params = new URLSearchParams({ claim: claimId, quote: quoteId });
      const response = await fetch(confirm ? endpoint : `${endpoint}?${params}`, {
        ...(confirm && review && {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ claimId, quoteId, snapshot: review.snapshot, page, listStatus }),
        }),
        signal: request.signal, credentials: "same-origin", cache: "no-store", redirect: "error",
      });
      const payload: unknown = await response.json().catch(() => null);
      if (request.signal.aborted) return;
      if (!response.ok) {
        setReview(undefined);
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
        setReview(next);
      }
    } catch {
      if (!request.signal.aborted) {
        setReview(undefined);
        setMessage(confirm ? "The PayOS link could not be confirmed. Review the payment again before continuing." : fallback);
      }
    } finally {
      if (active.current === request) active.current = null;
      if (!request.signal.aborted) setPending(false);
    }
  }

  return (
    <div className="mt-3 grid min-w-0 gap-2" aria-busy={pending}>
      {review && <p role="status">Amount to pay through PayOS <strong>{formatVND(review.amount)}</strong></p>}
      <div className="flex min-w-0 flex-wrap gap-2">
        <button type="button" className={`${buttonClass} disabled:opacity-60`} disabled={pending}
          onClick={() => void requestPayment(Boolean(review))}>
          {pending ? "Checking payment…" : review ? "Continue to PayOS" : "Review service payment"}
        </button>
        {review && <button type="button" className={buttonClass} disabled={pending} onClick={() => setReview(undefined)}>Cancel</button>}
      </div>
      {message && <p role="alert" className="wrap-anywhere text-red-800">{message}</p>}
    </div>
  );
}
