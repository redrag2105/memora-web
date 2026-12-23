import { z } from "zod";
import { checkoutDeliveryReview } from "../delivery-address-lookup.ts";
import { cartCheckoutQuote } from "./cart-checkout-quote.ts";
import type { PublicRingPackage } from "./public-catalog.ts";

import { checkoutReviewPayloadLimit, orderSelectionLimit } from "./order-selection.ts";

export const checkoutTicket = z.string().max(checkoutReviewPayloadLimit + 65).regex(/^[A-Za-z0-9_-]+\.[0-9a-f]{64}$/);
export const checkoutPriceReview = z.union([
  z.object({ checkoutTicket, checkoutQuote: cartCheckoutQuote }),
  z.object({ currentTotal: z.int().positive(), updateDraftIds: z.array(z.uuid()).min(1).max(orderSelectionLimit)
    .refine((ids) => new Set(ids.map((id) => id.toLowerCase())).size === ids.length) }),
]);
export type CheckoutPriceReview = z.output<typeof checkoutPriceReview>;
const noticeVersion = z.string().trim().min(1).max(50);
export const checkoutSourcePlan = z.enum(["SHARED", "SEPARATE"]);
export const preP1Acknowledgement = z.strictObject({
  noticeVersion,
  privacyNoticeAcknowledged: z.literal(true),
  p1NonrefundAcknowledged: z.literal(true),
});
export const checkoutNotice = z.object({
  version: noticeVersion,
  title: z.string().min(1),
  paragraphs: z.array(z.string().min(1)).min(1),
});
export type CheckoutNotice = z.infer<typeof checkoutNotice>;

export function sharedCheckoutPackage(items: readonly PublicRingPackage[]) {
  return items.length === 2 && items[0] === items[1] && items[0] !== "NONE" ? items[0] : undefined;
}
export const checkoutEmail = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const checkoutRecipient = z.strictObject({
  recipientName: z.string().refine((text) => !/\p{Cc}/u.test(text)).transform((text) => text.trim())
    .pipe(z.string().min(1).max(120)),
  recipientPhone: z.string().trim().max(32).regex(/^\+?[\d ().-]+$/).transform((text) => text.replace(/[ ().-]/g, ""))
    .pipe(z.string().regex(/^\+?\d{8,15}$/)),
  recipientEmail: checkoutEmail,
});
const checkout = checkoutRecipient.extend({
  checkoutTicket, sourcePlanMode: checkoutSourcePlan.optional(), preP1Acknowledgement: preP1Acknowledgement.optional(),
});
export const cartCheckoutCommand = z.discriminatedUnion("fulfillmentMode", [
  checkout.extend({ fulfillmentMode: z.literal("PICKUP") }),
  checkout.extend({ fulfillmentMode: z.literal("DELIVERY"), delivery: checkoutDeliveryReview }),
]);
export const cartOrderReceipt = z.object({
  orderId: z.uuidv4(), orderNo: z.string().min(1).max(80), status: z.string().min(1).max(60),
});
