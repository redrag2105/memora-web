import { z } from "zod";
import { checkoutDeliveryReview } from "../delivery-address-lookup.ts";

export const checkoutTicket = z.string().regex(/^[A-Za-z0-9_-]{1,1536}\.[0-9a-f]{64}$/);
export const checkoutEmail = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const checkoutRecipient = z.strictObject({
  recipientName: z.string().trim().min(1).max(120).refine((text) => !/\p{Cc}/u.test(text)),
  recipientPhone: z.string().trim().max(32).regex(/^\+?[\d ().-]+$/).transform((text) => text.replace(/[ ().-]/g, ""))
    .pipe(z.string().regex(/^\+?\d{8,15}$/)),
  recipientEmail: checkoutEmail,
});
const checkout = checkoutRecipient.extend({ checkoutTicket });
export const cartCheckoutCommand = z.discriminatedUnion("fulfillmentMode", [
  checkout.extend({ fulfillmentMode: z.literal("PICKUP") }),
  checkout.extend({ fulfillmentMode: z.literal("DELIVERY"), delivery: checkoutDeliveryReview }),
]);
export const cartOrderReceipt = z.object({
  orderId: z.uuidv4(), orderNo: z.string().min(1).max(80), status: z.string().min(1).max(60),
});
