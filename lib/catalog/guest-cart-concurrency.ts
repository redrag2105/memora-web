import { getGuestSessionChannel } from "../guest-session-client.ts";

const lockName = "memora-guest-cart";
const claimStorageKey = "memora:completed-guest-cart-claim";
let queue = Promise.resolve();
let completedRevisions: string[] = [];
export const guestCartClaimCompleted = "cart-claim-completed";
export const guestCartReloadRequested = "memora:guest-cart-reload-requested";
export const cartPickerInvalidated = "memora:cart-picker-invalidated";
export const studioCartSettled = "memora:studio-cart-settled";
export const studioCartRingAdded = "memora:studio-cart-ring-added";
export type StudioCartRingAdded = { draftId: string; scope: "guest" | "account" };

export function withGuestCartLock<T>(signal: AbortSignal, task: () => Promise<T>) {
  if (typeof navigator !== "undefined" && navigator.locks) return navigator.locks.request(lockName, { signal }, task);
  const result = queue.then(() => {
    signal.throwIfAborted();
    return task();
  });
  queue = result.then(() => undefined, () => undefined);
  return result;
}

export function isCompletedGuestClaim(revision: string | undefined) {
  if (!revision) return false;
  if (completedRevisions.includes(revision)) return true;
  try { return window.localStorage.getItem(claimStorageKey)?.split(".").includes(revision) ?? false; }
  catch { return false; }
}

export function rememberCompletedGuestClaim(revision: string, remainingRevision?: string) {
  completedRevisions = remainingRevision ? [revision, remainingRevision] : [revision];
  try { window.localStorage.setItem(claimStorageKey, completedRevisions.join(".")); } catch { /* Storage may be unavailable. */ }
  getGuestSessionChannel()?.postMessage(guestCartClaimCompleted);
}

export function requestAccountCartReload() {
  window.dispatchEvent(new Event(guestCartReloadRequested));
}
