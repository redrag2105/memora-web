"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { payOsResumeResult } from "@/lib/pay-os-resume";
import { accountSignInHref } from "@/lib/account-destination";
import { accountOrderStatusHref } from "@/lib/account-orders";

const failure = z.object({ error: z.string().min(1).max(250) });
const unavailable = "The PayOS link is temporarily unavailable. Refresh payment status to try again.";

export function ResumePayOs({ orderId, paymentId, amount, scope, buttonClass }: {
  orderId: string; paymentId: string; amount: number; scope: "account" | "guest"; buttonClass: string;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const active = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signIn, setSignIn] = useState(false);
  useEffect(() => () => active.current?.abort(), []);

  async function resume() {
    if (active.current || writesBlocked) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setError(null);
    setSignIn(false);
    try {
      const response = await fetch(`/api/${scope}/orders/payment-resume`, {
        method: "POST", body: JSON.stringify({ orderId, paymentId, amount }), headers: { "Content-Type": "application/json" },
        signal: controller.signal, credentials: "same-origin", cache: "no-store", redirect: "error",
      });
      const payload: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        setError(failure.safeParse(payload).data?.error ?? unavailable);
        setSignIn(scope === "account" && response.status === 401);
        return;
      }
      const link = payOsResumeResult.parse(payload);
      if (Date.parse(link.expiresAt) <= Date.now()) {
        setError("This PayOS link expired. Refresh payment status.");
        return;
      }
      window.location.assign(link.url);
    } catch {
      if (!controller.signal.aborted) setError(unavailable);
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return <>
    <button type="button" className={buttonClass} disabled={pending || writesBlocked} onClick={() => void resume()}>
      {pending ? "Checking PayOS…" : "Resume PayOS payment"}
    </button>
    {error && <p role="alert" className="w-full text-sm text-red-800">{error}</p>}
    {signIn && <Link href={accountSignInHref(accountOrderStatusHref({ page: 1, orderId, paymentId }))} className={buttonClass}>Sign in again</Link>}
  </>;
}
