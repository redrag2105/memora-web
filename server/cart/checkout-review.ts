import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { checkoutTicket } from "../../lib/catalog/cart-order.ts";
import type { CartCheckoutQuote } from "../../lib/catalog/cart-checkout-quote.ts";

const draft = z.object({ draftId: z.uuidv4(), updatedAt: z.iso.datetime({ offset: true }) });
const reviewRecord = z.object({
  requestId: z.uuidv4(), expectedDrafts: z.array(draft).min(1).max(2),
  expectedTotal: z.int().positive().max(100_000_000_000), expiresAt: z.int().positive(),
});
export type CheckoutReview = z.infer<typeof reviewRecord>;
type Actor = { scope: "account" | "guest"; token: string };

export function guestCheckoutBinding(token: string, secret: Buffer) {
  return createHmac("sha256", secret).update("guest-order-checkout:v1\0").update(token).digest("hex");
}

function signature(payload: string, { scope, token }: Actor, secret: Buffer) {
  return createHmac("sha256", secret).update(`cart-order:v1\0${scope}\0${token}\0${payload}`).digest();
}

export function issueCheckoutReview(quote: CartCheckoutQuote | undefined, items: { draftId: string; updatedAt?: string }[],
  actor: Actor, secret: Buffer, now = Date.now()) {
  if (!quote?.autoFinalQuoteEligible || quote.rings.length !== items.length ||
      new Set(items.map((item) => item.draftId)).size !== items.length ||
      !items.every((item) => quote.rings.some(({ draftId }) => draftId === item.draftId))) return;
  const record = reviewRecord.safeParse({
    requestId: randomUUID(), expectedDrafts: items, expectedTotal: quote.finalTotal, expiresAt: now + 20 * 60 * 1000,
  }).data;
  if (!record) return;
  const payload = Buffer.from(JSON.stringify(record)).toString("base64url");
  return `${payload}.${signature(payload, actor, secret).toString("hex")}`;
}

export function readCheckoutReview(value: unknown, actor: Actor, secret: Buffer, now = Date.now()) {
  const ticket = checkoutTicket.safeParse(value).data;
  if (!ticket) return null;
  const [payload, mac] = ticket.split(".");
  if (!timingSafeEqual(Buffer.from(mac, "hex"), signature(payload, actor, secret))) return null;
  try {
    const record = reviewRecord.parse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    return record.expiresAt > now ? record : null;
  } catch {
    return null;
  }
}
