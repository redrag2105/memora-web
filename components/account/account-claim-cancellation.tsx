"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { withAccountSessionLock } from "@/lib/account-client";
import { claimCancellationReceipt, claimWorkspacePath, type AccountClaimView, type ClaimAudience, type ClaimCancellationReceipt, type ClaimStatus } from "@/lib/account-claims";

export type ClaimCancellationOutcome = { receipt: ClaimCancellationReceipt } | { error: string };
const errorResponse = z.object({ error: z.string() });
const uncertain = "We could not confirm whether this claim was cancelled. Try again to check.";

export function AccountClaimCancellation({ summary, cancellation, page, listStatus, className, buttonClass, onAttempt, onOutcome, audience }: {
  summary: AccountClaimView["detail"]["summary"];
  cancellation: AccountClaimView["cancellation"];
  page: number;
  listStatus?: ClaimStatus;
  className: string;
  audience: ClaimAudience;
  buttonClass: string;
  onAttempt: (active: boolean) => void;
  onOutcome: (result: ClaimCancellationOutcome) => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<string>();
  const attempt = useRef<{ requestId: string; snapshot: string } | null>(null);
  const active = useRef<AbortController | null>(null);
  const { claimId, claimNo } = summary;

  useEffect(() => () => {
    active.current?.abort();
    onAttempt(false);
  }, [onAttempt]);

  async function cancel() {
    if (active.current || writesBlocked) return;
    const confirmed = attempt.current ?? (cancellation && { requestId: crypto.randomUUID(), ...cancellation });
    if (!confirmed) return;
    attempt.current = confirmed;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    onAttempt(true);
    setPending(true);
    setFeedback(undefined);
    try {
      const response = await withAccountSessionLock(() => {
        signal.throwIfAborted();
        return fetch(claimWorkspacePath(audience), {
          method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error", signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "cancelClaim", claimId, page, listStatus, ...confirmed, confirmed: true }),
        });
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        const rejected = errorResponse.safeParse(payload);
        if ([404, 409].includes(response.status) && rejected.success) {
          onOutcome({ error: rejected.data.error });
        } else {
          setFeedback(rejected.success ? rejected.data.error : uncertain);
        }
        return;
      }
      const receipt = claimCancellationReceipt.parse(payload);
      if (response.status !== 200 || receipt.claimId !== claimId) throw new Error(uncertain);
      onOutcome({ receipt });
    } catch {
      if (!signal.aborted) setFeedback(uncertain);
    } finally {
      active.current = null;
      if (!signal.aborted) setPending(false);
    }
  }

  if (!cancellation && !pending && !feedback) return null;

  return (
    <section className={className} aria-labelledby="claim-cancellation-heading">
      <h3 id="claim-cancellation-heading" className="text-lg font-semibold">Cancel claim</h3>
      {pending ? <p role="status" className="mt-2 text-sm">Checking cancellation…</p> : feedback ? (
        <>
          <p role="alert" className="mt-2 text-sm">{feedback}</p>
          <button type="button" className={`${buttonClass} mt-3`} disabled={writesBlocked} onClick={() => void cancel()}>Try cancellation again</button>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm">You can cancel before a decision and before handing your ring over to the Store.</p>
          <AlertDialog>
            <AlertDialogTrigger className={`${buttonClass} mt-3`}>Cancel this claim</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="wrap-anywhere">Cancel claim {claimNo}?</AlertDialogTitle>
                <AlertDialogDescription>This closes the claim and ends its review.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep claim</AlertDialogCancel>
                <AlertDialogAction variant="customer-destructive" disabled={writesBlocked} onClick={() => void cancel()}>Confirm cancellation</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </section>
  );
}
