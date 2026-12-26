import { z } from "zod";
import { cartPickerInvalidated } from "./catalog/guest-cart-concurrency.ts";

const ready = z.object({ ready: z.literal(true), cartSession: z.string().regex(/^[a-f0-9]{64}$/).optional() });
let localQueue = Promise.resolve();
let guestChannel: BroadcastChannel | null = null;
export const guestSessionChanged = "session-changed";
export const guestSessionRestarted = "memora:guest-session-restarted";

export function getGuestSessionChannel() {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  guestChannel ??= new BroadcastChannel("memora-guest-session");
  return guestChannel;
}

async function setGuestSession(restart: boolean, signal?: AbortSignal) {
  async function request() {
    signal?.throwIfAborted();
    const response = await fetch(`/api/guest/session${restart ? "?restart=1" : ""}`, {
      method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error", signal,
    });
    const payload: unknown = await response.json().catch(() => null);
    if (response.status === 429) throw new GuestSessionError("Please wait a moment before trying guest checkout again.");
    const session = ready.safeParse(payload).data;
    if (!response.ok || !session) throw new GuestSessionError();
    return session.cartSession;
  }
  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request("memora-guest-session", { signal }, request);
  }
  const result = localQueue.then(request);
  localQueue = result.then(() => undefined, () => undefined);
  return result;
}

export class GuestSessionError extends Error {
  constructor(message = "We couldn't start guest checkout. Try again to continue with your selected rings.") {
    super(message);
  }
}

export function ensureGuestSession(signal?: AbortSignal) {
  return setGuestSession(false, signal);
}

export async function restartGuestSession(signal?: AbortSignal) {
  await setGuestSession(true, signal);
  window.dispatchEvent(new Event(cartPickerInvalidated));
  getGuestSessionChannel()?.postMessage(guestSessionChanged);
  window.dispatchEvent(new Event(guestSessionRestarted));
}
