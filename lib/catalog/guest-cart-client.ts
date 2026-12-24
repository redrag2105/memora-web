import { z } from "zod";
import { guestCartClaimConflict } from "./cart-claim-conflict.ts";
import { requestAccountCartReload, withGuestCartLock } from "./guest-cart-concurrency.ts";
import {
  guestCartAbandonReceiptSchema, guestCartDraftDetailSchema, guestCartSchema, guestCartReceiptSchema,
  guestCartReviewResultSchema, type GuestCart, type GuestCartAddSelection, type GuestCartItem,
} from "./guest-cart.ts";

const failure = z.object({ code: z.string(), error: z.string().min(1).max(250) });
const guestCartSessions = new WeakMap<GuestCart, { owner: string; expiresAt: number }>();

export function guestCartSession(cart: GuestCart | undefined) {
  return cart && guestCartSessions.get(cart);
}

export class GuestCartRequestError extends Error {
  readonly code: string;
  readonly status?: number;

  constructor(code: string, message: string, status?: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function send<T>(
  schema: z.ZodType<T>,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  signal: AbortSignal,
  { body, search, write = method !== "GET", serialize = true }: {
    body?: object; search?: URLSearchParams; write?: boolean; serialize?: boolean;
  } = {},
) {
  const fallback = write
    ? new GuestCartRequestError("uncertain", "The change could not be confirmed. Check the guest cart before trying again.")
    : new GuestCartRequestError("unavailable", "The guest cart is temporarily unavailable.");
  async function request() {
    signal.throwIfAborted();
    const response = await fetch(search ? `/api/guest/cart?${search}` : "/api/guest/cart", {
      method, signal, cache: "no-store", credentials: "same-origin", redirect: "error",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body && JSON.stringify(body),
    }).catch(() => { throw fallback; });
    const payload: unknown = await response.json().catch(() => null);
    signal.throwIfAborted();
    if (!response.ok) {
      const result = failure.safeParse(payload);
      if (result.success) {
        if (guestCartClaimConflict(result.data.code)) requestAccountCartReload();
        throw new GuestCartRequestError(result.data.code, result.data.error, response.status);
      }
      throw new GuestCartRequestError(fallback.code, fallback.message, response.status);
    }
    const result = schema.safeParse(payload);
    if (!result.success) throw fallback;
    if (method === "GET" && !search) {
      const owner = response.headers.get("X-Memora-Cart-Session");
      const expiresAt = Number(response.headers.get("X-Memora-Cart-Session-Expires"));
      if (owner && /^[a-f0-9]{64}$/.test(owner) && Number.isSafeInteger(expiresAt)) {
        guestCartSessions.set(result.data as unknown as GuestCart, { owner, expiresAt });
      }
    }
    return result.data;
  }
  // GET lazily creates an active cart upstream; serialize normal cart access across tabs.
  return serialize ? withGuestCartLock(signal, request) : request();
}

export function loadGuestCart(signal: AbortSignal) {
  return send(guestCartSchema, "GET", signal);
}

export async function loadGuestCartDraft(cartId: string, draftId: string, signal: AbortSignal) {
  const detail = await send(guestCartDraftDetailSchema, "GET", signal, {
    search: new URLSearchParams({ cartId, draftId }),
  });
  if (detail.cartId !== cartId || detail.item.draftId !== draftId) {
    throw new GuestCartRequestError("changed", "This ring changed or is no longer in the cart. Refresh the cart and try again.");
  }
  return detail.item;
}

export function addGuestCartItem(selection: GuestCartAddSelection, signal: AbortSignal) {
  return send(guestCartReceiptSchema, "POST", signal, { body: selection });
}

export async function changeGuestCartItem(item: GuestCartItem, signal: AbortSignal, targetSize?: number) {
  const current = { draftId: item.draftId, currentSize: item.targetSize };
  const updated = targetSize === undefined
    ? await send(guestCartReceiptSchema, "DELETE", signal, { body: { ...current, configuration: item.configuration } })
    : await send(guestCartReceiptSchema, "PATCH", signal, { body: { ...current, targetSize, maintenancePlan: item.maintenancePlan } });
  if (updated.draftId !== item.draftId) {
    throw new GuestCartRequestError("uncertain", "The change could not be confirmed. Refresh the guest cart.");
  }
}

export function duplicateGuestCartItem(cartId: string, item: GuestCartItem, signal: AbortSignal) {
  const { draftId, templateVariantId, targetSize, estimatedPrice, maintenancePlan } = item;
  return send(guestCartReceiptSchema, "POST", signal, {
    body: { action: "duplicate", cartId, draftId, templateVariantId, targetSize, estimatedPrice, maintenancePlan, requestId: crypto.randomUUID() },
  });
}

export async function abandonGuestCart(cartId: string, signal: AbortSignal) {
  const receipt = await send(guestCartAbandonReceiptSchema, "POST", signal, { body: { action: "abandon", cartId } });
  if (receipt.cartId !== cartId) {
    throw new GuestCartRequestError("uncertain", "The change could not be confirmed. Refresh the guest cart.");
  }
}

export function reviewGuestCart(cart: GuestCart, selectedDraftIds: string[], signal: AbortSignal, preview = false) {
  const selected = cart.items.filter(({ draftId }) => selectedDraftIds.includes(draftId))
    .map(({ draftId, templateVariantId, targetSize, estimatedPrice, maintenancePlan, configuration }) =>
      ({ draftId, templateVariantId, targetSize, estimatedPrice, maintenancePlan, configuration }));
  return send(guestCartReviewResultSchema, "POST", signal, {
    body: { action: "review", cartId: cart.id, selected, ...(preview && { preview: true }) }, write: false, serialize: !preview,
  });
}
