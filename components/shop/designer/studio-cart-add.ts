"use client";

import { withCurrentAccountSession } from "@/lib/account-client";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import { AccountCartAddError, addAccountCartItem } from "@/lib/catalog/account-cart-client";
import { GuestCartRequestError, addGuestCartItem } from "@/lib/catalog/guest-cart-client";
import { ensureGuestSession } from "@/lib/guest-session-client";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { z } from "zod";

export type StudioCartReceipt = { draftId: string; price: number };
export const studioCartSettled = "memora:studio-cart-settled";
let pendingWrite: Promise<void> | undefined;
const handoffKey = "memora:studio-checkout";
const checkoutHandoff = z.object({
  id: z.uuid(),
  draftIds: z.array(z.uuid()).max(2),
  expectedCount: z.int().min(1).max(2),
  expires: z.int(),
  error: z.string().optional(),
});
let checkout: z.infer<typeof checkoutHandoff> | undefined;
let lastError: string | undefined;

export function readStudioCheckout() {
  if (typeof window === "undefined") return;
  const id = new URLSearchParams(window.location.search).get("purchase");
  if (!id) return;
  if (checkout?.id === id && checkout.expires > Date.now()) return checkout;
  try {
    const stored = checkoutHandoff.safeParse(JSON.parse(window.sessionStorage.getItem(handoffKey) ?? "null")).data;
    if (stored?.id === id && stored.expires > Date.now()) return stored;
  } catch {
    // Storage may be disabled. The current tab can still finish its background request.
  }
}

export function studioCartError() {
  return lastError;
}

export async function waitForStudioCart() {
  await pendingWrite;
}

export function addStudioCartRings(items: { id: string; selection: AccountCartAddSelection }[],
  onSaved: (id: string, receipt: StudioCartReceipt) => void,
  onFailure: (message: string, uncertain: boolean, code?: string) => void,
) {
  if (pendingWrite) {
    onFailure("Wait for the previous cart update to finish.", false);
    return Promise.resolve();
  }
  lastError = undefined;
  pendingWrite = withCurrentAccountSession(async (session) => {
    const signal = AbortSignal.timeout(80_000);
    const guest = session.state === "signed-out";
    if (guest) await ensureGuestSession(signal);
    for (const { id, selection } of items) {
      const receipt = guest ? await addGuestCartItem(selection, signal) : await addAccountCartItem(selection, signal);
      onSaved(id, { draftId: receipt.draftId, price: receipt.estimatedPrice ?? selection.estimatedPrice });
    }
  }).catch((cause: unknown) => {
    const uncertain = (cause instanceof AccountCartAddError && cause.inspectCart) ||
      (cause instanceof GuestCartRequestError && ["uncertain", "guest-expired", "cart-expired"].includes(cause.code));
    lastError = cause instanceof Error ? cause.message : "The cart is temporarily unavailable.";
    onFailure(lastError, uncertain, cause instanceof AccountCartAddError ? cause.code : undefined);
  }).finally(() => {
    pendingWrite = undefined;
    window.dispatchEvent(new Event(studioCartSettled));
  });
  return pendingWrite;
}

export function prepareStudioCheckout(items: { id: string; selection?: AccountCartAddSelection; receipt?: StudioCartReceipt }[]) {
  const handoff = {
    id: crypto.randomUUID(), draftIds: items.flatMap(({ receipt }) => receipt ? [receipt.draftId] : []),
    expectedCount: items.length, expires: Date.now() + 15 * 60_000, error: undefined as string | undefined,
  };
  const remember = () => {
    try { window.sessionStorage.setItem(handoffKey, JSON.stringify(handoff)); } catch { /* Storage is optional. */ }
  };
  checkout = handoff;
  const missing = items.flatMap(({ id, selection, receipt }) => !receipt && selection ? [{ id, selection }] : []);
  if (missing.length) {
    void addStudioCartRings(missing, (id, { draftId, price }) => {
      handoff.draftIds.push(draftId);
      if (price !== missing.find((item) => item.id === id)?.selection.estimatedPrice) {
        handoff.error = "The price changed while preparing checkout. Review the new estimate in your cart.";
      }
    }, (message) => { handoff.error = message; }).finally(remember);
  } else remember();
  return `/checkout?purchase=${handoff.id}`;
}

export function flyToStudioCart(button: HTMLElement, cart: HTMLElement) {
  if (prefersReducedMotion()) return;
  const from = button.getBoundingClientRect();
  const to = cart.getBoundingClientRect();
  const x = to.left + (to.width - from.width) / 2 - from.left;
  const y = to.top + (to.height - from.height) / 2 - from.top;
  const token = document.createElement("span");
  token.className = "pointer-events-none fixed z-[70] size-5 rounded-full border-2 border-ring-accent bg-ring-background shadow-sm";
  token.style.left = `${from.left + from.width / 2 - 10}px`;
  token.style.top = `${from.top + from.height / 2 - 10}px`;
  token.setAttribute("aria-hidden", "true");
  document.body.append(token);
  token.animate([
    { transform: "translate(0,0) scale(1)", opacity: 1 },
    { transform: `translate(${x * 0.32}px,${y * 0.42}px) scale(.9)`, opacity: 1, offset: 0.4 },
    { transform: `translate(${x}px,${y}px) scale(.35)`, opacity: 0 },
  ], { duration: 280, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }).finished.then(() => {
    if (cart.isConnected) cart.animate([{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], { duration: 150, easing: "ease-out" });
  }).catch(() => {}).finally(() => token.remove());
}
