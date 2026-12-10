"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { OrderCancellationStatus } from "@/components/account/order-cancellation-status";
import { secondaryAction } from "./orders/order-actions";
import { Button } from "@/components/ui/button";
import type { AccountOrderView } from "@/lib/account-orders";
import {
  cancellationCommandResponse, cancellationReason, cancellationReviewResponse, paidPreLockCancellationStatus, postLockCancellationOrderStatus,
} from "@/lib/order-cancellation";

type Cancellation = NonNullable<AccountOrderView["cancellation"]>;

export function OrderCancellationRequest({ actor, orderId, orderStatus, current, panelClass }: {
  actor: "account" | "guest";
  orderId: string;
  orderStatus: string;
  current?: Cancellation;
  panelClass: string;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const reasonId = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const request = useRef<AbortController | null>(null);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [refundChoices, setRefundChoices] = useState<NonNullable<ReturnType<typeof cancellationReviewResponse.parse>["refundChoices"]>>();
  const [refundDestination, setRefundDestination] = useState("");
  const [preLock, setPreLock] = useState(false);
  const [opened, setOpened] = useState(false);
  const [reason, setReason] = useState("");
  const [outcome, setOutcome] = useState<Cancellation>();
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const eligible = (postLockCancellationOrderStatus.safeParse(orderStatus).success ||
    (actor === "account" && paidPreLockCancellationStatus.safeParse(orderStatus).success)) && (!current || current.status === "REJECTED");
  const endpoint = `/api/${actor}/orders/cancellation`;

  useEffect(() => {
    if (!eligible) return;
    const controller = new AbortController();
    void fetch(`${endpoint}?${new URLSearchParams({ order: orderId })}`, {
      cache: "no-store", credentials: "same-origin", signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) return;
      const result = cancellationReviewResponse.safeParse(await response.json()).data;
      if (!controller.signal.aborted) {
        setRefundChoices(result?.refundChoices);
        setRefundDestination("");
        setPreLock(result?.preLock === true);
        setSnapshot(result?.review ?? null);
      }
    }).catch(() => undefined);
    return () => controller.abort();
  }, [eligible, endpoint, orderId]);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (opened) textarea.current?.focus(); }, [opened]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validReason = cancellationReason.safeParse(reason).data;
    if (writesBlocked || !validReason || !eligible || !snapshot || request.current || (refundChoices?.selectionRequired && !refundDestination)) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST", credentials: "same-origin", cache: "no-store", signal: controller.signal,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, snapshot, reason: validReason,
          ...(refundDestination && { refundDestinationTransactionId: refundDestination }),
        }),
      });
      const payload: unknown = await response.json();
      if (controller.signal.aborted) return;
      const result = cancellationCommandResponse.safeParse(payload).data;
      if (response.ok && result?.orderId === orderId) {
        setOutcome(result.cancellation);
        setReason("");
        return;
      }
      setProblem(response.status === 409 ? "This order changed. Reopen it to review the current options."
        : response.status === 401 ? "Renew access and reopen this order to check the cancellation status."
          : "We could not verify the request. Reopen this order to check its cancellation status.");
    } catch {
      if (!controller.signal.aborted) setProblem("We could not verify the request. Reopen this order to check its cancellation status.");
    } finally {
      if (!controller.signal.aborted) {
        setSnapshot(null);
        setBusy(false);
      }
      request.current = null;
    }
  }

  const recorded = outcome ?? current;
  return (
    <>
      {recorded && <OrderCancellationStatus record={recorded} className={panelClass} />}
      {problem && <p role="alert" className={`${panelClass} text-sm`}>{problem}</p>}
      {eligible && snapshot && !outcome && (
        <section className={panelClass} aria-label="Request order cancellation">
          {opened ? (
            <form onSubmit={submit}>
              <h3 className="text-lg font-semibold">Request cancellation</h3>
              <p className="mt-2 text-sm leading-relaxed">The Memora team will review your request. {preLock
                ? "If approved, any deduction is limited to the amount you paid."
                : "Production can continue during the review. Any deduction is based on work and materials already used, up to the amount you paid."}</p>
              <label htmlFor={reasonId} className="mt-4 block text-sm font-medium">Reason for cancellation</label>
              <textarea id={reasonId} ref={textarea} value={reason} disabled={busy} onChange={(event) => setReason(event.target.value)}
                rows={4} maxLength={1000} required className="mt-2 w-full resize-y rounded-xl border border-ring-primary/25 bg-white/80 px-3 py-2 text-sm" />
              {refundChoices?.selectionRequired && <fieldset disabled={busy} className="mt-3 grid gap-2">
                <legend className="mb-2 text-sm font-medium">Choose the payment account for any refund</legend>
                {refundChoices.destinations.map((item) => <label key={item.sourceTransactionId}
                  className="flex cursor-pointer flex-wrap items-baseline gap-x-2 rounded-lg border border-ring-primary/20 bg-white/70 p-3 text-sm">
                  <input type="radio" name="refundDestination" required value={item.sourceTransactionId}
                    checked={refundDestination === item.sourceTransactionId} onChange={() => setRefundDestination(item.sourceTransactionId)} />
                  <span className="wrap-anywhere">{item.bankName ?? item.paymentStage.replaceAll("_", " ")}{item.accountLast4 && ` · ending ${item.accountLast4}`}
                    {" · " + new Intl.NumberFormat("vi-VN", { style: "currency", currency: item.currency }).format(item.amount)}</span>
                </label>)}
              </fieldset>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="submit" variant="customer-primary" size="customer"
                  pending={busy} pendingLabel="Sending request…"
                  disabled={writesBlocked || !reason.trim() || Boolean(refundChoices?.selectionRequired && !refundDestination)}>Send request</Button>
                <button type="button" className={secondaryAction} disabled={busy} onClick={() => setOpened(false)}>Keep order</button>
              </div>
            </form>
          ) : <Button type="button" variant="customer-secondary" size="customer" disabled={writesBlocked}
            className="border-customer-error/45 text-customer-error hover:bg-customer-error/5 active:bg-customer-error/10"
            onClick={() => setOpened(true)}>
            Request cancellation
          </Button>}
        </section>
      )}
    </>
  );
}
