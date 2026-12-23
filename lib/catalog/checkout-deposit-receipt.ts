import { z } from "zod";
import { receiptSchema } from "../account-orders.ts";
import { guestReceiptViewSchema } from "../guest-payments.ts";

const accountReceipt = z.object({ receipt: receiptSchema });
type ReceiptContext = {
  scope: "guest" | "account";
  orderId: string;
  orderReference: string;
  attemptId: string;
  deposit: number;
};

export function readCheckoutDepositReceipt(payload: unknown, context: ReceiptContext) {
  if (context.scope === "guest") {
    const data = guestReceiptViewSchema.safeParse(payload).data;
    if (!data || data.orderId !== context.orderId || data.paymentId !== context.attemptId || data.receipt.state !== "ready") return;
    const receipt = data.receipt.value;
    if (receipt.currency === "VND" && receipt.amount === context.deposit) return receipt;
  } else {
    const receipt = accountReceipt.safeParse(payload).data?.receipt;
    if (receipt?.orderNo === context.orderReference && receipt.paymentStage === "DEPOSIT_P1" &&
      receipt.currency === "VND" && receipt.amount === context.deposit) return receipt;
  }
}
