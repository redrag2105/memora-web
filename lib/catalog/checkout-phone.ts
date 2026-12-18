import { z } from "zod";
import { checkoutRecipient, checkoutTicket } from "./cart-order";

export const checkoutPhone = checkoutRecipient.shape.recipientPhone.transform((phone) => {
  if (/^0\d{9}$/.test(phone)) return `+84${phone.slice(1)}`;
  if (/^84\d{9}$/.test(phone)) return `+${phone}`;
  return phone;
});

const context = z.strictObject({ phone: checkoutPhone, checkoutTicket });
export const checkoutPhoneCommand = z.discriminatedUnion("action", [
  context.extend({ action: z.literal("send") }),
  context.extend({ action: z.literal("verify"), challengeId: z.uuid(), code: z.string().regex(/^\d{4,8}$/) }),
  context.extend({ action: z.literal("continue"), challengeId: z.uuid(), name: checkoutRecipient.shape.recipientName }),
  context.extend({ action: z.literal("simulate"), challengeId: z.uuid() }),
]);
export type CheckoutPhoneCommand = z.output<typeof checkoutPhoneCommand>;

export const checkoutPhoneResult = z.discriminatedUnion("state", [
  z.object({ state: z.literal("challenge"), challengeId: z.uuid(), codeLength: z.int().min(4).max(8), expiresAt: z.int(), resendAt: z.int() }),
  z.object({ state: z.literal("verified"), challengeId: z.uuid(), expiresAt: z.int() }),
  z.object({ state: z.literal("preview") }),
  z.object({ state: z.literal("simulated"), reference: z.string().regex(/^DEMO-[0-9A-F]{8}$/) }),
  z.object({ state: z.literal("error"), message: z.string(), reset: z.boolean().optional() }),
]);
export type CheckoutPhoneResult = z.output<typeof checkoutPhoneResult>;

export type PickupStore = { address?: string; phone?: string };
