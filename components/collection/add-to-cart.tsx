"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { accountSessionChanged, getAccountSessionChannel, withCurrentAccountSession } from "@/lib/account-client";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import { AccountCartAddError, addAccountCartItem } from "@/lib/catalog/account-cart-client";
import { guestCartAddSchema } from "@/lib/catalog/guest-cart";
import { addGuestCartItem, GuestCartRequestError } from "@/lib/catalog/guest-cart-client";
import { formatVND } from "@/lib/formatters";
import { ensureGuestSession, getGuestSessionChannel, guestSessionChanged } from "@/lib/guest-session-client";
import { useStorefrontMode } from "@/components/shared/storefront-mode-provider";

type Status = { phase: "idle" | "pending" | "sign-in" } | { phase: "added"; newEstimate?: number }
  | { phase: "error"; message: string; inspectCart: boolean };

export function AddToCart({ templateCode, templateId, variantId, targetSize, personalizationPackage, gemstone, carePlan, estimatedPrice }:
  Omit<AccountCartAddSelection, "memoryEnabled">) {
  const { accountEnabled, guestCartEnabled } = useStorefrontMode();
  const memoryInfo = useId();
  const request = useRef<AbortController | null>(null);
  const [state, setState] = useState<Status>({ phase: "idle" });
  const [includeMemory, setIncludeMemory] = useState(false);
  const canIncludeMemory = accountEnabled && personalizationPackage !== "NONE";
  useEffect(() => {
    const guest = getGuestSessionChannel();
    const account = getAccountSessionChannel();
    function onSessionChange(event: MessageEvent<unknown>) {
      if (event.data === guestSessionChanged || event.data === accountSessionChanged) {
        request.current?.abort();
        request.current = null;
        setState({ phase: "idle" });
      }
    }
    guest?.addEventListener("message", onSessionChange);
    account?.addEventListener("message", onSessionChange);
    return () => {
      guest?.removeEventListener("message", onSessionChange);
      account?.removeEventListener("message", onSessionChange);
      request.current?.abort();
      request.current = null;
    };
  }, []);

  async function add() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setState({ phase: "pending" });
    const { signal } = controller;
    const selection = { templateCode, variantId, targetSize };
    try {
      async function addAsGuest(): Promise<Status> {
        const guestSelection = guestCartAddSchema.safeParse({ ...selection, ...(carePlan && { carePlan: { ...carePlan, estimatedTotal: estimatedPrice } }) });
        if (!guestCartEnabled || gemstone || personalizationPackage !== "NONE" || !guestSelection.success) return { phase: "sign-in" };
        await ensureGuestSession(signal);
        const saved = await addGuestCartItem(guestSelection.data, signal);
        return { phase: "added", newEstimate: saved.estimatedPrice && saved.estimatedPrice !== estimatedPrice ? saved.estimatedPrice : undefined };
      }

      const result = accountEnabled ? await withCurrentAccountSession(async (session): Promise<Status> => {
        signal.throwIfAborted();
        if (session.state === "signed-out") return addAsGuest();
        const saved = await addAccountCartItem({ ...selection, templateId, personalizationPackage, gemstone, carePlan, estimatedPrice,
          memoryEnabled: canIncludeMemory && includeMemory }, signal);
        return { phase: "added", newEstimate: saved.estimatedPrice === estimatedPrice ? undefined : saved.estimatedPrice };
      }) : await addAsGuest();
      if (request.current === controller) setState(result);
    } catch (error) {
      if (request.current !== controller || signal.aborted) return;
      setState({
        phase: "error",
        message: error instanceof Error ? error.message : "Your cart is temporarily unavailable.",
        inspectCart: error instanceof AccountCartAddError ? error.inspectCart : error instanceof GuestCartRequestError &&
          ["uncertain", "guest-expired", "cart-expired"].includes(error.code),
      });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return (
    <div className="mt-4">
      {canIncludeMemory && (
        <div className="mb-4 w-fit max-w-full rounded-xl border border-ring-primary/15 bg-white/60 px-4 py-3">
          <label className="flex cursor-pointer items-start gap-3 text-sm font-semibold">
            <input type="checkbox" aria-describedby={memoryInfo} checked={includeMemory}
              disabled={state.phase === "pending" || state.phase === "added" || (state.phase === "error" && state.inspectCart)}
              className="mt-0.5 size-4 shrink-0 accent-ring-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary"
              onChange={(event) => setIncludeMemory(event.currentTarget.checked)} />
            Include Digital Memory
          </label>
          <p id={memoryInfo} className="mt-1 pl-7 text-xs text-ring-primary/75">Included with this personalization package.</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-4">
        {state.phase === "added" ? (
          <span role="status" className="text-sm font-semibold">{state.newEstimate
            ? `Ring added with an updated estimate of ${formatVND(state.newEstimate)}.` : "Ring added to your cart."}</span>
        ) : state.phase === "sign-in" ? (
          <Link href="/profile" className="text-sm font-semibold underline underline-offset-4">Sign in to save this ring</Link>
        ) : state.phase !== "error" || !state.inspectCart ? (
          <button
            type="button"
            onClick={add}
            disabled={state.phase === "pending"}
            className="rounded-full border border-ring-primary/25 bg-white px-5 py-2.5 text-sm font-semibold hover:bg-ring-background focus-visible:outline-2 focus-visible:outline-ring-primary disabled:opacity-60"
          >
            {state.phase === "pending" ? "Adding ring…" : "Add to cart"}
          </button>
        ) : null}
        <Link href="/cart" className="text-sm font-semibold underline decoration-ring-primary/35 underline-offset-4">
          View cart
        </Link>
      </div>
      {state.phase === "error" && <p className="mt-3 text-sm text-red-800" role="alert">{state.message}</p>}
    </div>
  );
}
