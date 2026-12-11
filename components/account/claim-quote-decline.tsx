"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { claimWorkspacePath, type ClaimAudience } from "@/lib/account-claims";
import { claimQuoteDeclineInput, claimQuoteDeclineView } from "@/lib/claim-quote-decline";

const errorPayload = z.object({ error: z.string().min(1).max(250) });
const uncertain = "The result could not be confirmed. Check the quote status before trying again.";
const price = new Intl.NumberFormat("en-VN", { style: "currency", currency: "VND" });
type Review = Extract<z.output<typeof claimQuoteDeclineView>, { state: "review" }>;

export function ClaimQuoteDecline({ claimId, quoteId, audience, buttonClass, refresh }: {
  claimId: string; quoteId: string; audience: ClaimAudience; buttonClass: string; refresh: () => Promise<boolean>;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [review, setReview] = useState<Review>();
  const [declined, setDeclined] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string>();
  const active = useRef<AbortController | null>(null);
  const endpoint = claimWorkspacePath(audience) + "/quote-decline";
  const query = new URLSearchParams({ claim: claimId, quote: quoteId });
  useEffect(() => () => active.current?.abort(), []);

  async function send(input?: z.input<typeof claimQuoteDeclineInput>) {
    if (active.current || (input && writesBlocked)) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setMessage(undefined);
    try {
      const reply = await fetch(input ? endpoint : `${endpoint}?${query}`, {
        credentials: "same-origin", cache: "no-store", redirect: "error", signal: controller.signal,
        ...(input && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }),
      });
      const payload: unknown = await reply.json();
      controller.signal.throwIfAborted();
      if (!reply.ok) {
        setReview(undefined);
        setMessage(errorPayload.safeParse(payload).data?.error ?? uncertain);
        return;
      }
      const result = claimQuoteDeclineView.parse(payload);
      if (result.quoteId !== quoteId) throw new Error(uncertain);
      setReview(result.state === "review" ? result : undefined);
      setDeclined(result.state === "declined");
    } catch {
      if (!controller.signal.aborted) {
        setReview(undefined);
        setMessage(uncertain);
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!review) return;
    const form = new FormData(event.currentTarget);
    const reason = form.get("reason");
    const selected = claimQuoteDeclineInput.safeParse({ claimId, quoteId, snapshot: review.snapshot,
      confirmed: form.get("confirm") === "decline", reason: typeof reason === "string" ? reason.trim() || undefined : undefined });
    if (!selected.success) {
      setMessage("Confirm the decline and check the reason.");
      return;
    }
    void send(selected.data);
  }

  return (
    <div className="mt-3 grid min-w-0 gap-2" aria-busy={pending}>
      {message && <p role="alert" className="text-red-800 wrap-anywhere">{message}</p>}
      {declined ? (
        <>
          <p role="status">This service quote was declined. The claim stays open for staff follow-up.</p>
          <button type="button" className={buttonClass} onClick={() => void refresh()}>Refresh service quotes</button>
        </>
      ) : review ? (
        <form method="post" onSubmit={submit} className="grid min-w-0 gap-3 rounded-xl border border-ring-primary/15 bg-white/70 p-3">
          <p className="wrap-anywhere">Decline {review.quoteNo} for {price.format(review.totalAmount)}. The claim stays open for staff follow-up.</p>
          {!!review.servicePaymentsReceived && (
            <p className="rounded-lg bg-ring-primary/5 p-3">
              Payments received for this claim total {price.format(review.servicePaymentsReceived)}. Memora will review any refund still due.
            </p>
          )}
          <label className="grid min-w-0 gap-1 font-medium">
            Reason (optional)
            <textarea name="reason" rows={3} maxLength={1000} disabled={pending}
              className="w-full min-w-0 rounded-lg border border-ring-primary/20 bg-white px-3 py-2 text-base focus-visible:outline-2" />
          </label>
          <label className="flex items-start gap-2">
            <input name="confirm" type="checkbox" value="decline" required disabled={pending} className="mt-0.5 size-4 shrink-0 accent-ring-primary" />
            <span>Confirm that I decline this quote.</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending || writesBlocked} className={buttonClass}>{pending ? "Declining…" : "Decline service quote"}</button>
            <button type="button" disabled={pending} className={buttonClass} onClick={() => { setReview(undefined); setMessage(undefined); }}>Cancel</button>
          </div>
        </form>
      ) : (
        <button type="button" disabled={pending} className={buttonClass} onClick={() => void send()}>
          {pending ? "Checking…" : message ? "Check quote status" : "Review decline"}
        </button>
      )}
    </div>
  );
}
