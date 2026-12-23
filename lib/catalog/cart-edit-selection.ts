import { retainCartSelection } from "./cart-selection.ts";
import { largeCartEditReturnHref } from "./order-selection.ts";

type CartOwner = { scope: "account" | "guest"; cartId?: string };
const storageKey = "memora:cart-edit-selection";

export function rememberLargeCartEditSelection(owner: CartOwner, selected: readonly string[]) {
  if (!owner.cartId) return;
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify({ ...owner, selected }));
  } catch {
    // Editing remains available when session storage is blocked.
  }
}

export function readLargeCartEditSelection(owner: CartOwner, eligible: readonly { draftId: string }[]) {
  if (window.location.pathname + window.location.search !== largeCartEditReturnHref) return;
  const unavailable = { selected: [], incomplete: true };
  if (!owner.cartId) return unavailable;
  try {
    const value = window.sessionStorage.getItem(storageKey);
    if (!value) return unavailable;
    const saved: { scope?: unknown; cartId?: unknown; selected?: unknown } = JSON.parse(value);
    if (saved.scope !== owner.scope || saved.cartId !== owner.cartId || !Array.isArray(saved.selected)) return unavailable;
    const selected = retainCartSelection(saved.selected.filter((id): id is string => typeof id === "string"), eligible);
    return { selected, incomplete: selected.length !== saved.selected.length };
  } catch {
    return unavailable;
  }
}
