"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { z } from "zod";
import type { consentWithdrawalReviewSchema } from "@/lib/account-orders";

const action = buttonVariants({ variant: "customer-danger-link", size: "customer", className: "w-fit" });
const fallback = "Withdrawal could not be confirmed. Refresh the order to check the latest consent status.";

export function ConsentWithdrawal({ orderId, review, refresh }: {
  orderId: string; review: z.infer<typeof consentWithdrawalReviewSchema>; refresh: () => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const active = useRef<AbortController | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLParagraphElement>(null);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => { if (open) heading.current?.focus(); }, [open]);

  async function withdraw() {
    if (active.current || writesBlocked) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    try {
      const response = await fetch("/api/account/orders/consent", {
        method: "POST", credentials: "same-origin", cache: "no-store", signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, proof: review.proof }),
      });
      const payload: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok || !z.object({ state: z.literal("revoked") }).safeParse(payload).success) {
        setError(z.object({ error: z.string() }).safeParse(payload).data?.error ?? fallback);
        return;
      }
      refresh();
    } catch {
      if (!controller.signal.aborted) setError(fallback);
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return <div className="mt-3 min-w-0 space-y-2" aria-busy={pending}>
    <button ref={toggle} type="button" aria-expanded={open} disabled={pending} className={action} onClick={() => setOpen(!open)}>
      {open ? "Close withdrawal" : "Withdraw consent"}
    </button>
    {open && <div className="space-y-2">
      <p ref={heading} tabIndex={-1} className="wrap-anywhere">
        Withdraw personalization consent for {review.ringNumbers.length === 1 ? "ring" : "rings"} {review.ringNumbers.join(" and ")}?
        These rings will need active consent for further personalization. The order stays in place.
      </p>
      {pending && <p role="status">Checking withdrawal…</p>}
      {error && <p role="alert" className="wrap-anywhere text-red-800">{error}</p>}
      {error ? <button type="button" className={action} onClick={refresh}>Refresh order</button>
        : <div className="flex flex-wrap gap-2">
          <button type="button" disabled={pending || writesBlocked} className={`${action} text-red-800`} onClick={() => void withdraw()}>Confirm withdrawal</button>
          <button type="button" disabled={pending} className={action} onClick={() => { setOpen(false); toggle.current?.focus(); }}>Keep consent</button>
        </div>}
    </div>}
  </div>;
}
