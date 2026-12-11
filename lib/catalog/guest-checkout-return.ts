import { exactCheckoutDraftIds } from "./studio-retail";

const key = "memora:resume-guest-checkout";
const ttl = 30 * 60_000;

export function rememberGuestCheckout(ids: readonly string[]) {
  const exact = exactCheckoutDraftIds(ids);
  if (!exact.length) return clearGuestCheckout();
  try {
    window.sessionStorage.setItem(key, JSON.stringify({ ids: exact, expires: Date.now() + ttl }));
  } catch {
    // Checkout can ask for confirmation if browser storage is unavailable.
  }
}

export function canResumeGuestCheckout(ids: readonly string[]) {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(key) ?? "null");
    return saved?.expires > Date.now() && JSON.stringify(saved.ids) === JSON.stringify(ids);
  } catch {
    return false;
  }
}

export function clearGuestCheckout() {
  try { window.sessionStorage.removeItem(key); } catch { /* Browser storage is optional. */ }
}
