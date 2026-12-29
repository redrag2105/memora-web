import { z } from "zod";
import type { OrderListStatus } from "@/lib/account-orders";
import type { guestInvoiceViewSchema, guestOrderViewSchema, GuestOrdersPage } from "@/lib/guest-orders";
import type { guestPaymentViewSchema } from "@/lib/guest-payments";
export type Selection = {
  page: number; orderId?: string; invoice?: true; paymentId?: string; status?: OrderListStatus;
};
export type LoadGuestOrder = (selection: Selection, focus?: false | "confirmation" | "heading", background?: boolean) => void;
export type View = { state: "loading" | "email" | "otp" } |
  { state: "error"; selection: Selection; message: string } |
  { state: "list"; result: GuestOrdersPage; status?: OrderListStatus } |
  { state: "order"; selection: Selection; result: z.output<typeof guestOrderViewSchema> } |
  { state: "invoice"; selection: Selection; result: z.output<typeof guestInvoiceViewSchema>["invoice"] } |
  { state: "payment"; selection: Selection; result: z.output<typeof guestPaymentViewSchema> };


export type AccessAction = { action: "request"; email: string } | { action: "confirm"; otp: string } | { action: "clear" };
export const guestOrderFeedback = z.object({ verification: z.literal("pending").optional(), error: z.string().max(500).optional() });
export const guestAccessSuccess = z.object({ ok: z.literal(true) });
export const guestOrderMessages = {
  unavailable: "Guest orders are temporarily unavailable. Please try again.",
  invoiceUnavailable: "The invoice summary is temporarily unavailable. Please try again.",
  paymentUnavailable: "Payment details are temporarily unavailable. Please try again.",
  paymentHistoryUnavailable: "Payment activity is temporarily unavailable. Please try again.",
};

export function orderSelection({ page, orderId, status }: Selection) {
  return { page, orderId, status };
}
