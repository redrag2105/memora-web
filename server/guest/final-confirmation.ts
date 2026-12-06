import { createHmac } from "node:crypto";
import { loadOrderQuote } from "../../lib/account-order-quote.ts";
import { readGuestOrder } from "../../lib/guest-orders.ts";
import { readFinalQuoteAudit, reviewFinalQuote } from "../account/final-confirmation.ts";
import type { GuestOrderAccess } from "./order-session.ts";

type Read = (path: string) => Promise<unknown>;
type ConfirmableGuest = GuestOrderAccess & { identityId: string };
type Review = NonNullable<ReturnType<typeof reviewFinalQuote>>;

export function guestFinalQuoteConfirmationEnabled() {
  return process.env.MEMORA_GUEST_FINAL_QUOTE_CONFIRMATION === "true";
}

export function hasGuestConfirmationIdentity(session: GuestOrderAccess): session is ConfirmableGuest {
  return Boolean(session.identityId);
}

export async function loadGuestQuote(
  read: Read, orderId: string, quoteId: string, version: number, source: "display" | "confirmation",
) {
  const path = `/orders/${orderId}`;
  const orderPayload = await read(path);
  const order = readGuestOrder(orderPayload, orderId);
  if (!order) return null;
  const selected = await loadOrderQuote(read, { orderId, quoteId, version, rings: order.references, source, requireListOrderId: true });
  return selected?.detail ? { quotePayload: selected.quotePayload, detail: selected.detail, orderPayload } : null;
}

export function reviewGuestFinalQuote(
  orderId: string, quote: NonNullable<Awaited<ReturnType<typeof loadGuestQuote>>>, session: ConfirmableGuest, secret: Buffer,
) {
  const reviewKey = createHmac("sha256", secret)
    .update(JSON.stringify(["guest-final-quote-v1", session.identityId, session.credential]))
    .digest();
  const current = reviewFinalQuote({ ...quote, orderId, secret: reviewKey });
  if (current?.review.rings.some(({ memoryEnabled }) => memoryEnabled)) return null;
  return current;
}

export async function readGuestFinalConfirmation(read: Read, orderId: string, current: Review, session: ConfirmableGuest) {
  if (current.quote.status !== "ACCEPTED") return null;
  const payload = await read(`/orders/${orderId}/final-confirmations`);
  return readFinalQuoteAudit(payload, orderId, current.quote, current.items, current.status, session.identityId);
}
