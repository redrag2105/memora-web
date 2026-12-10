import { z } from "zod";
import { finalQuoteReceiptSchema, type accountFinalQuoteDetailSchema } from "@/lib/account-final-confirmation";
import type { OrderListStatus } from "@/lib/account-orders";
import type { guestInvoiceViewSchema, guestOrderViewSchema, GuestOrdersPage } from "@/lib/guest-orders";
import type { guestPaymentHistorySchema, guestPaymentViewSchema, guestReceiptViewSchema } from "@/lib/guest-payments";
export type Selection = {
  page: number; orderId?: string; quote?: { id: string; versionNo: number }; invoice?: true; payments?: true; paymentId?: string;
  receipt?: true; status?: OrderListStatus;
};
export type LoadGuestOrder = (selection: Selection, focus?: false | "confirmation" | "heading", background?: boolean) => void;
export type View = { state: "loading" | "email" | "otp" } |
  { state: "error"; selection: Selection; message: string } |
  { state: "list"; result: GuestOrdersPage; status?: OrderListStatus } |
  { state: "order"; selection: Selection; result: z.output<typeof guestOrderViewSchema> } |
  { state: "quote"; selection: Selection; result: z.output<typeof accountFinalQuoteDetailSchema> } |
  { state: "invoice"; selection: Selection; result: z.output<typeof guestInvoiceViewSchema>["invoice"] } |
  { state: "payments"; selection: Selection; result: z.output<typeof guestPaymentHistorySchema>["payments"] } |
  { state: "payment"; selection: Selection; result: z.output<typeof guestPaymentViewSchema> } |
  { state: "receipt"; selection: Selection; result: z.output<typeof guestReceiptViewSchema>["receipt"] };

export type QuoteConfirmation = { state: "sending" } | { state: "check"; message: string } |
  { state: "confirmed"; receipt: z.output<typeof finalQuoteReceiptSchema> };

export type AccessAction = { action: "request"; email: string } | { action: "confirm"; otp: string } | { action: "clear" };
export const guestOrderFeedback = z.object({ verification: z.literal("pending").optional(), error: z.string().max(500).optional() });
export const guestAccessSuccess = z.object({ ok: z.literal(true) });
export const guestConfirmationResponse = z.object({ confirmation: finalQuoteReceiptSchema });
export const guestOrderMessages = {
  unavailable: "Guest orders are temporarily unavailable. Please try again.",
  invoiceUnavailable: "The invoice summary is temporarily unavailable. Please try again.",
  paymentUnavailable: "Payment details are temporarily unavailable. Please try again.",
  paymentHistoryUnavailable: "Payment activity is temporarily unavailable. Please try again.",
  receiptUnavailable: "The receipt summary is temporarily unavailable. Please try again.",
  confirmationUncertain: "We could not verify whether the quote was confirmed. Check its status before continuing.",
};

export function orderSelection({ page, orderId, status }: Selection) {
  return { page, orderId, status };
}
