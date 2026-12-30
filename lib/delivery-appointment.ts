import { z } from "zod";
import { deliveryProgress } from "./delivery-qr.ts";

const id = z.uuid().transform((value) => value.toLowerCase());
const day = z.iso.date();
const slot = z.enum(["AM", "PM", "FLEXIBLE"]);
const availability = z.record(day, z.array(slot).max(3));
const point = z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) });
const snapshot = z.string().regex(/^[a-f0-9]{64}$/);
const timestamp = z.iso.datetime({ offset: true });
const timeWindow = z.string().trim().min(1).max(80);
const appointment = point.extend({ appointmentId: id, date: day, status: z.string(), paymentDeadlineAt: timestamp,
  timeWindow: timeWindow.nullish().catch(undefined), windowNoticeId: id.nullish().catch(undefined) });
const amount = z.number().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const deliverySettlement = z.object({ statusCode: z.literal(200), data: z.object({
  orderId: id, orderNo: z.string(), invoiceNo: z.string().min(1), issuedAt: z.iso.datetime({ offset: true }),
  currency: z.literal("VND"), totalAmount: amount.positive(), totalPaidAmount: amount, remainingAmount: amount.default(0),
}) });

export const deliveryAppointmentQuery = z.strictObject({ order: id });
export const deliveryAppointmentInput = z.strictObject({
  orderId: id, date: day, timeWindow: slot.optional(), expectedAppointmentId: id.nullable(), requestId: id, snapshot,
});
export const deliveryAppointmentProgress = deliveryProgress.extend({
  data: deliveryProgress.shape.data.extend({
    deliveryAppointment: appointment.optional(),
    availableDeliveryWindows: availability.optional(),
    availableDeliveryDates: z.array(day).max(31).default([]),
    deliveryAddress: point.optional(),
    deliveryChange: z.object({ status: z.enum(["PENDING", "APPROVED", "REJECTED"]) }).optional(),
    redeliveryId: id.optional(), redeliveryAmountDue: z.number().nonnegative().optional(),
    rebookReason: z.enum(["OPERATIONAL", "CUSTOMER_REDELIVERY"]).optional(),
  }),
});
export const deliveryAppointmentReceipt = z.object({ statusCode: z.literal(200), data: appointment });
export const deliveryAppointmentBooking = z.object({ dates: z.array(day).min(1).max(31), expectedAppointmentId: id.nullable(), snapshot,
  windows: availability.optional(),
  freeRebook: z.literal(true).optional(),
  holdForPayment: z.literal(true).optional(),
});
const windowAnswer = z.enum(["OK", "NOT_AVAILABLE"]);
export const deliveryWindowInput = z.strictObject({
  orderId: id, expectedAppointmentId: id, expectedNoticeId: id, response: windowAnswer, requestId: id, snapshot,
});
export const deliveryWindowResult = z.object({ response: windowAnswer, respondedAt: timestamp, windowNoticeId: id,
  deliveryUnscheduled: z.boolean().optional(), declinesRemaining: z.int().min(0).max(1).optional(),
  homeDeliveryClosed: z.boolean().optional(),
});
export const deliveryWindowReceipt = z.object({ statusCode: z.literal(200), data: deliveryWindowResult.extend({
  appointmentId: id, requestId: id,
}) });
export const deliveryAppointmentView = z.object({ date: day.nullable(), scheduleLocked: z.literal(true).optional(), timeWindow: timeWindow.optional(), booking: deliveryAppointmentBooking.nullable(),
  payBy: timestamp.optional(),
  // Optional display-only values for the authorized order view. Never infer them from the account profile.
  addressLabel: z.string().trim().min(1).max(400).optional(),
  recipientLabel: z.string().trim().min(1).max(200).optional(),
  window: z.object({ noticeId: id, timeWindow, respondBy: timestamp,
    review: z.object({ appointmentId: id, snapshot }).optional(),
  }).optional(),
});
export const deliveryAppointmentResult = z.object({ date: day, timeWindow: timeWindow.optional(), payBy: timestamp.optional() });

export type DeliveryAppointmentInput = z.infer<typeof deliveryAppointmentInput>;
export type DeliveryAppointmentView = z.infer<typeof deliveryAppointmentView>;
export type DeliveryWindowInput = z.infer<typeof deliveryWindowInput>;

export function deliveryNoticeOrderHref(orderId: string, noticeId?: string, guest = false) {
  const query = new URLSearchParams({ order: orderId });
  if (guest) query.set("view", "guest");
  if (noticeId) query.set("notice", noticeId);
  return `/orders?${query}`;
}
