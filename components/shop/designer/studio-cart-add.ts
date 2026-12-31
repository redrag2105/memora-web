"use client";

import { AccountRequestError, withCurrentAccountSession } from "@/lib/account-client";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import { AccountCartAddError, addAccountCartItem, previewAccountCheckout } from "@/lib/catalog/account-cart-client";
import { GuestCartRequestError, addGuestCartItem, loadGuestCart, reviewGuestCart } from "@/lib/catalog/guest-cart-client";
import { studioCartSettled } from "@/lib/catalog/guest-cart-concurrency";
import { cartMutationScope, confirmCartIds, notifyCartChanged } from "@/lib/catalog/studio-picker-cart";
import { studioReturnDestination } from "@/lib/catalog/studio-retail";
import { ensureGuestSession, GuestSessionError } from "@/lib/guest-session-client";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { z } from "zod";
import { sameStudioOwner, type StudioOwner } from "./use-studio-owner";

export type StudioCartReceipt = { draftId: string; price: number };
type StudioCartLifecycle = {
  owner?: StudioOwner;
  beforeSend?: (id: string) => void;
  saved?: (id: string, receipt: StudioCartReceipt) => void;
  rejected?: (id: string, uncertain: boolean) => void;
};
export { studioCartSettled } from "@/lib/catalog/guest-cart-concurrency";
let pendingWrite: Promise<void> | undefined;
const handoffKey = "memora:studio-checkout";
const ownerChanged = "The account changed. Reopen Studio to continue.";
const checkoutHandoff = z.object({
  id: z.uuid(),
  draftIds: z.array(z.uuid()).max(2),
  expectedCount: z.int().min(1).max(2),
  expires: z.int(),
  error: z.string().optional(),
  studioHref: z.string().transform(studioReturnDestination).optional(),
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
  onFailure: (message: string, uncertain: boolean, code?: string, ringId?: string) => void, lifecycle?: StudioCartLifecycle,
) {
  if (pendingWrite) {
    onFailure("Wait for the previous cart update to finish.", false);
    return Promise.resolve();
  }
  lastError = undefined;
  let sent: string | undefined;
  pendingWrite = withCurrentAccountSession(async (session) => {
    if (lifecycle?.owner && !sameStudioOwner(lifecycle.owner, session)) {
      lastError = ownerChanged;
      onFailure(ownerChanged, false);
      return;
    }
    const signal = AbortSignal.timeout(80_000);
    const guest = session.state === "signed-out";
    if (guest && items.some(({ selection }) => selection.personalizationPackage !== "NONE")) {
      lastError = "Sign in to order a ring with Fingerprint or SoundWave engraving.";
      onFailure(lastError, false, "sign-in-required");
      return;
    }
    const guestOwner = guest ? await ensureGuestSession(signal) : undefined;
    const actor = session.state === "signed-in" ? cartMutationScope("account", session.account.id) : cartMutationScope("guest", guestOwner);
    for (const { id, selection } of items) {
      signal.throwIfAborted();
      lifecycle?.beforeSend?.(id);
      sent = id;
      const receipt = guest ? await addGuestCartItem(selection, signal) : await addAccountCartItem(selection, signal);
      const confirmed = { draftId: receipt.draftId, price: receipt.estimatedPrice ?? selection.estimatedPrice };
      sent = undefined;
      confirmCartIds(actor, { add: [confirmed.draftId] });
      lifecycle?.saved?.(id, confirmed);
      onSaved(id, confirmed);
    }
  }).catch((cause: unknown) => {
    const uncertain = sent !== undefined && ((cause instanceof AccountCartAddError && cause.inspectCart) ||
      (cause instanceof GuestCartRequestError && ["uncertain", "guest-expired", "cart-expired"].includes(cause.code)) ||
      !(cause instanceof AccountCartAddError || cause instanceof GuestCartRequestError));
    if (sent) lifecycle?.rejected?.(sent, uncertain);
    if (uncertain) notifyCartChanged();
    const cartError = cause instanceof AccountCartAddError || cause instanceof GuestCartRequestError ? cause : undefined;
    const accountExpired = cause instanceof AccountRequestError && cause.status === 401;
    lastError = cartError?.message ?? (accountExpired ? "Your account session ended. Sign in again to use your account cart."
      : cause instanceof GuestSessionError ? cause.message : "We couldn't prepare your cart. Try again to keep shopping.");
    onFailure(lastError, uncertain, cartError?.code ?? (accountExpired ? "account-session" : undefined), sent);
  }).finally(() => {
    pendingWrite = undefined;
    window.dispatchEvent(new Event(studioCartSettled));
  });
  return pendingWrite;
}

export async function prepareStudioCheckout(items: { id: string; selection?: AccountCartAddSelection; receipt?: StudioCartReceipt }[],
  lifecycle: StudioCartLifecycle, onFailure: (message: string, uncertain: boolean, code?: string, editDraftIds?: string[], editRingId?: string) => void) {
  if (items.length !== 1) {
    onFailure("Buy one ring here. To buy several, select them in your shopping bag.", false);
    return;
  }
  const handoff = {
    id: crypto.randomUUID(), draftIds: items.flatMap(({ receipt }) => receipt ? [receipt.draftId] : []),
    expectedCount: items.length, expires: Date.now() + 15 * 60_000, error: undefined as string | undefined,
    studioHref: studioReturnDestination(window.location.pathname + window.location.search),
  };
  const remember = () => {
    try { window.sessionStorage.setItem(handoffKey, JSON.stringify(handoff)); } catch { /* Storage is optional. */ }
  };
  const missing = items.flatMap(({ id, selection, receipt }) => !receipt && selection ? [{ id, selection }] : []);
  if (missing.length) {
    await addStudioCartRings(missing, (id, { draftId, price }) => {
      handoff.draftIds.push(draftId);
      if (price !== missing.find((item) => item.id === id)?.selection.estimatedPrice) {
        handoff.error = "The price changed while preparing checkout.";
      }
    }, (message, uncertain, code, ringId) => {
      handoff.error = message;
      const editRingId = !uncertain && (code === "out-of-stock" || code === "invalid-selection") ? ringId : undefined;
      onFailure(handoff.draftIds.length ? `Your previously saved ring is retained. ${message}` : message, uncertain, code, undefined, editRingId);
    }, lifecycle);
  }
  if (handoff.error) {
    if (handoff.draftIds.length === items.length) onFailure("The price changed while preparing checkout.", false, "price-changed", handoff.draftIds);
    return;
  }
  if (new Set(handoff.draftIds).size !== items.length) { onFailure("The Studio selection could not be verified.", false); return; }
  try {
    const signal = AbortSignal.timeout(35_000);
    const review = await withCurrentAccountSession(async (session) => {
      if (lifecycle.owner && !sameStudioOwner(lifecycle.owner, session)) throw new Error(ownerChanged);
      if (session.state === "signed-in") return previewAccountCheckout(handoff.draftIds, signal);
      const cart = await loadGuestCart(signal);
      if (!handoff.draftIds.every((draftId) => cart.items.some((item) => item.draftId === draftId))) {
        throw new Error("A ring is no longer available in your cart. Check it before continuing.");
      }
      return reviewGuestCart(cart, handoff.draftIds, signal, true);
    });
    if (!review.isValid) {
      const unavailable = review.issues.some(({ code }) => code === "OUT_OF_STOCK");
      const price = review.issues.some(({ code }) => code === "PRICE_CHANGED");
      onFailure(unavailable ? "A selected material or gemstone is out of stock."
        : price ? "The price changed while preparing checkout."
          : "The selected rings could not be verified.", false, price ? "price-changed" : "review-cart",
        review.issues.filter(({ code }) => code === "OUT_OF_STOCK" || code === "PRICE_CHANGED").map(({ draftId }) => draftId));
      return;
    }
  } catch (error) {
    onFailure(error instanceof AccountCartAddError || error instanceof GuestCartRequestError ? error.message
      : "Availability could not be checked. Try again from Studio.", false,
    error instanceof AccountCartAddError || error instanceof GuestCartRequestError ? error.code : undefined);
    return;
  }
  handoff.expires = Date.now() + 15 * 60_000;
  checkout = handoff;
  remember();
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
