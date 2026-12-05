import { z } from "zod";
import {
  guestCartSchema, guestCartReceiptSchema, guestCartReviewResultSchema, type GuestCartItem,
} from "./guest-cart.ts";

const failure = z.object({ code: z.string(), error: z.string().min(1).max(250) });

export class GuestCartRequestError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

async function send<T>(
  schema: z.ZodType<T>,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  signal: AbortSignal,
  body?: object,
  write = method !== "GET",
) {
  const fallback = write
    ? new GuestCartRequestError("uncertain", "The change could not be confirmed. Check the guest cart before trying again.")
    : new GuestCartRequestError("unavailable", "The guest cart is temporarily unavailable.");
  async function request() {
    signal.throwIfAborted();
    const response = await fetch("/api/guest/cart", {
      method, signal, cache: "no-store", credentials: "same-origin", redirect: "error",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body && JSON.stringify(body),
    }).catch(() => { throw fallback; });
    const payload: unknown = await response.json().catch(() => null);
    signal.throwIfAborted();
    if (!response.ok) {
      const result = failure.safeParse(payload);
      if (result.success) throw new GuestCartRequestError(result.data.code, result.data.error);
      throw fallback;
    }
    const result = schema.safeParse(payload);
    if (!result.success) throw fallback;
    return result.data;
  }
  // GET lazily creates an active cart upstream; serialize normal cart access across tabs.
  return navigator.locks
    ? navigator.locks.request("memora-guest-cart", { signal }, request)
    : request();
}

export function loadGuestCart(signal: AbortSignal) {
  return send(guestCartSchema, "GET", signal);
}

export function addGuestCartItem(selection: { templateCode: string; variantId: string; targetSize: number }, signal: AbortSignal) {
  return send(guestCartReceiptSchema, "POST", signal, selection);
}

export async function changeGuestCartItem(item: GuestCartItem, signal: AbortSignal, targetSize?: number) {
  const current = { draftId: item.draftId, currentSize: item.targetSize };
  const updated = targetSize === undefined
    ? await send(guestCartReceiptSchema, "DELETE", signal, current)
    : await send(guestCartReceiptSchema, "PATCH", signal, { ...current, targetSize });
  if (updated.draftId !== item.draftId) {
    throw new GuestCartRequestError("uncertain", "The change could not be confirmed. Refresh the guest cart.");
  }
}

export function duplicateGuestCartItem(item: GuestCartItem, signal: AbortSignal) {
  return send(guestCartReceiptSchema, "POST", signal, { action: "duplicate", draftId: item.draftId, currentSize: item.targetSize });
}

export function reviewGuestCart(selectedDraftIds: string[], signal: AbortSignal) {
  return send(guestCartReviewResultSchema, "POST", signal, { action: "review", selectedDraftIds }, false);
}
