"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { accountPrimaryButton } from "@/components/account/account-form";
import { withAccountSessionLock } from "@/lib/account-client";
import { matchesNewClaim, newClaimInput, newClaimReceipt } from "@/lib/account-claim-submission";
import { claimPageHref, claimWorkspacePath, type ClaimAudience } from "@/lib/account-claims";

type Attempt = z.output<typeof newClaimInput>;
type Receipt = z.output<typeof newClaimReceipt>;
const unavailable = "We could not confirm whether your claim was submitted. Retry with the same details.";
const field = "mt-1 w-full min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-ring-primary";
const errorResponse = z.object({ error: z.string().max(250) });

export function AccountOrderClaim({ orderId, ringItemId, versionId, buttonClass, audience = "account" }: {
  orderId: string; ringItemId: string; versionId: string; buttonClass: string; audience?: ClaimAudience;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [state, setState] = useState<"editing" | "pending" | "retry" | "blocked">("editing");
  const [message, setMessage] = useState<string>();
  const [receipt, setReceipt] = useState<Receipt>();
  const active = useRef<AbortController | null>(null);
  const attempt = useRef<Attempt | null>(null);

  useEffect(() => () => active.current?.abort(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (writesBlocked || active.current || state === "blocked" || receipt) return;
    if (!attempt.current) {
      const fields = new FormData(event.currentTarget);
      const resolution = String(fields.get("requestedResolution") ?? "").trim();
      const parsed = newClaimInput.safeParse({ orderId, ringItemId, versionId, requestId: crypto.randomUUID(),
        claimType: fields.get("claimType"), issueCategory: fields.get("issueCategory"), description: fields.get("description"),
        requestedResolution: resolution || undefined });
      if (!parsed.success) {
        setMessage("Choose the claim type and describe the issue.");
        return;
      }
      attempt.current = parsed.data;
    }
    const sent = attempt.current;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setState("pending");
    setMessage(undefined);

    try {
      const response = await withAccountSessionLock(() => {
        signal.throwIfAborted();
        return fetch(`${claimWorkspacePath(audience)}/submit`, {
          method: "POST", signal, credentials: "same-origin", cache: "no-store", redirect: "error",
          headers: { "Content-Type": "application/json" }, body: JSON.stringify(sent),
        });
      });
      const payload: unknown = await response.json().catch(() => null);
      signal.throwIfAborted();
      if (response.status === 201) {
        const value = newClaimReceipt.parse(payload);
        if (!matchesNewClaim(value, sent.requestId)) throw new Error(unavailable);
        setReceipt(value);
        attempt.current = null;
        return;
      }
      setMessage(errorResponse.safeParse(payload).data?.error ?? unavailable);
      if (response.status === 400 && state === "editing") {
        attempt.current = null;
        setState("editing");
      } else {
        setState([400, 403, 404, 409].includes(response.status) ? "blocked" : "retry");
      }
    } catch {
      if (!signal.aborted) {
        setState("retry");
        setMessage(unavailable);
      }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  if (receipt) return (
    <section className="mt-5 rounded-xl border border-ring-primary/12 bg-white p-4" aria-labelledby="new-claim-sent">
      <h3 id="new-claim-sent" className="font-semibold" role="status">Claim submitted</h3>
      <p className="mt-2 wrap-anywhere text-sm">Claim {receipt.claimNo} is awaiting review.</p>
      <Link className={`${buttonClass} mt-4`} href={claimPageHref(audience)}>View claims</Link>
    </section>
  );

  return (
    <form className="mt-5 grid min-w-0 gap-4" onSubmit={submit} aria-busy={state === "pending"}>
      <fieldset className="grid min-w-0 gap-4 text-sm" disabled={state !== "editing"}>
        <label className="font-medium">Claim type
          <select className={field} name="claimType" defaultValue="" required>
            <option value="" disabled>Choose a claim type</option>
            <option value="WARRANTY">Warranty</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="RETURN">Return</option>
          </select>
        </label>
        <label className="font-medium">Issue summary
          <input className={field} name="issueCategory" maxLength={80} required />
        </label>
        <label className="font-medium">Describe the issue
          <textarea className={`${field} min-h-28`} name="description" maxLength={2000} required />
        </label>
        <label className="font-medium">Preferred outcome (optional)
          <input className={field} name="requestedResolution" maxLength={80} />
        </label>
      </fieldset>
      {message && <p className="text-sm" role="alert">{message}</p>}
      {state === "blocked" ? <Link className={buttonClass} href={claimPageHref(audience)}>View claims</Link> : (
        <button type="submit" className={`${accountPrimaryButton} justify-self-start`} disabled={writesBlocked || state === "pending"}>
          {state === "pending" ? "Submitting…" : state === "retry" ? "Retry same claim" : "Submit claim"}
        </button>
      )}
    </form>
  );
}
