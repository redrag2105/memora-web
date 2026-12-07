import { z } from "zod";
import { deliveryAddressReview } from "./delivery-address-lookup.ts";
import { deliveryProgress } from "./delivery-qr.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
export const deliveryRecipient = z.strictObject({
  name: z.string().trim().min(1).max(150),
  phone: z.string().trim().regex(/^[+\d][\d ().-]{6,29}$/),
});
export const deliveryRecipientChangeQuery = z.strictObject({ order: id });
const changeInput = { orderId: id, expectedAppointmentId: id, attemptId: id };
export const deliveryRecipientChangeInput = z.union([
  z.strictObject({ ...changeInput, recipient: deliveryRecipient }),
  z.strictObject({ ...changeInput, address: deliveryAddressReview }),
]);

const change = z.object({
  requestId: id, status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
});
const upstreamChange = change.extend({ appointmentId: id.optional() });
export const deliveryRecipientChangeStatus = deliveryProgress.extend({
  data: deliveryProgress.shape.data.extend({ deliveryChange: upstreamChange.optional() }),
});
export const deliveryRecipientChangeReceipt = z.object({ statusCode: z.literal(201), data: upstreamChange });
export const deliveryRecipientChangeView = z.object({
  appointment: z.object({ appointmentId: id, date: z.iso.date() }).nullable(),
  change: change.nullable(),
});
export const deliveryRecipientChangeResult = change;

export type DeliveryRecipientChangeInput = z.infer<typeof deliveryRecipientChangeInput>;
export type DeliveryRecipientChangeView = z.infer<typeof deliveryRecipientChangeView>;
