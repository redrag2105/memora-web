"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { actionClass } from "./orders/order-actions";
import { customerUi } from "@/lib/ui/memora-tw";
import { claimQuoteAcceptanceReceipt, claimWorkspacePath, type AccountClaimView, type ClaimAudience, type ClaimStatus } from "@/lib/account-claims";
import { withAccountSessionLock } from "@/lib/account-client";

type ReadyQuotes = Extract<AccountClaimView["quotes"], { state: "ready" }>;
const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: "VND" });
const errorResponse = z.object({ error: z.string() });
const uncertain = "We could not confirm the acceptance. Refresh your service quotes to check its status.";

export function AccountClaimQuoteAcceptance({ claimId, page, listStatus, review, total, refresh, audience }: {
  claimId: string;
  page: number;
  listStatus?: ClaimStatus;
  review: NonNullable<ReadyQuotes["review"]>;
  total: number;
  refresh: () => Promise<boolean>;
  audience: ClaimAudience;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const { terms, snapshot } = review;
  const [confirmed, setConfirmed] = useState(false);
  const [state, setState] = useState<"ready" | "pending" | "recheck" | "accepted">("ready");
  const [feedback, setFeedback] = useState<string>();
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);

  async function accept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (writesBlocked || active.current || !confirmed || state !== "ready") return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setState("pending");
    setFeedback(undefined);
    setConfirmed(false);
    try {
      const response = await withAccountSessionLock(() => {
        signal.throwIfAborted();
        return fetch(claimWorkspacePath(audience), {
          method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error", signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "acceptQuote", claimId, page, listStatus, quoteId: terms.quoteId, snapshot, confirmed: true }),
        });
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        const error = errorResponse.safeParse(payload);
        setState("recheck");
        setFeedback(error.success ? error.data.error : uncertain);
        return;
      }
      const receipt = claimQuoteAcceptanceReceipt.parse(payload);
      if (response.status !== 200 || receipt.quoteId !== terms.quoteId) throw new Error(uncertain);
      setState("accepted");
      setFeedback("Service quote accepted.");
      void refresh();
    } catch {
      if (signal.aborted) return;
      setState("recheck");
      setFeedback(uncertain);
    } finally {
      active.current = null;
    }
  }

  async function recheck() {
    if (state !== "recheck") return;
    setState("pending");
    const ready = await refresh();
    setFeedback(ready ? undefined : uncertain);
    setState(ready ? "ready" : "recheck");
  }

  return (
    <details className="mt-3 rounded-xl border border-ring-primary/15 p-3 sm:p-4">
      <summary className="cursor-pointer font-semibold focus-visible:outline-2">Review and accept quote</summary>
      <div className="mt-4">
        <p className="wrap-anywhere"><span className="font-medium">Ring reference</span> {terms.ringItemId}</p>
        <ul aria-label="Service quote items" className="mt-2 divide-y divide-ring-primary/12">
          {terms.items.map((line) => (
            <li key={line.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2">
              <div className="min-w-0">
                <p className="font-medium whitespace-pre-wrap wrap-anywhere">{line.description}</p>
                <p>{line.quantity} × {money.format(line.unitAmount)}</p>
              </div>
              <p>{money.format(line.lineAmount)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-ring-primary/15 pt-3">
          <div className="flex flex-wrap justify-between gap-x-2"><dt>Subtotal</dt><dd>{money.format(terms.subtotalAmount)}</dd></div>
          <div className="flex flex-wrap justify-between gap-x-2"><dt>Delivery</dt><dd>{money.format(terms.deliveryAmount)}</dd></div>
          <div className="flex flex-wrap justify-between gap-x-2"><dt>Adjustments</dt><dd>{money.format(terms.adjustmentAmount)}</dd></div>
          <div className="flex flex-wrap justify-between gap-x-2 font-semibold"><dt>Service quote total</dt><dd>{money.format(total)}</dd></div>
          {terms.balance && terms.balance.carriedOverAmount > 0 && <>
            <div className="flex flex-wrap justify-between gap-x-2"><dt>Credit from earlier quotes</dt><dd>{money.format(terms.balance.carriedOverAmount)}</dd></div>
            <div className="flex flex-wrap justify-between gap-x-2 font-semibold"><dt>Balance if accepted</dt><dd>{money.format(terms.balance.amountDue)}</dd></div>
          </>}
        </dl>
        <p className="mt-3">{terms.balance?.amountDue === 0 ? "The credit covers this quote." : "Payment is a separate step."}</p>
        {feedback && <p className="mt-3 font-medium" role={state === "accepted" ? "status" : "alert"}>{feedback}</p>}
        {(state === "ready" || state === "pending") && (
          <form className="mt-3 grid gap-3" onSubmit={accept} aria-busy={state === "pending"}>
            <label className="flex items-start gap-2">
              <input className={customerUi.choice} type="checkbox" checked={confirmed} required disabled={state === "pending"}
                onChange={(event) => setConfirmed(event.target.checked)} />
              <span>I accept the listed services for {money.format(total)}.</span>
            </label>
            <Button type="submit" variant="customer-primary" size="customer" className="justify-self-start"
              disabled={writesBlocked || !confirmed} pending={state === "pending"} pendingLabel="Checking quote…">Accept service quote</Button>
          </form>
        )}
        {(state === "recheck" || state === "accepted") && (
          <button type="button" className={`${actionClass} mt-3`}
            onClick={() => void (state === "accepted" ? refresh() : recheck())}>
            Refresh service quotes
          </button>
        )}
      </div>
    </details>
  );
}
