import type { AccountOrderView } from "../account-orders.ts";

import { matchesOrderCharge } from "./mainflow.ts";

export const awaitingInitialDeposit = "AWAITING_P1";

export const initialDepositPresentation = {
  payable: { label: "Deposit due", action: "Review and pay deposit", tone: "warning" },
  pending: { label: "Payment pending", action: "View payment status", tone: "progress" },
  expired: { label: "Payment session expired", action: "Check order", tone: "warning" },
  failed: { label: "Payment unsuccessful", action: "Review and pay deposit", tone: "warning" },
  check: { label: "Payment status unavailable", action: "View order", tone: "neutral" },
} as const;

export type InitialDeposit =
  | { state: "payable" | "failed"; due: number; productTotal: number; pickup: boolean; estimatedDeliveryFee?: number }
  | { state: "pending" | "expired" | "check" };

const isInitialStage = (stage: string) => stage === "DEPOSIT_P1" || stage === "P1";
const unsettled = new Set(["PENDING", "PROCESSING", "INITIATED", "REQUESTED"]);
const terminalFailure = new Set(["FAILED", "CANCELLED", "EXPIRED"]);

export function readInitialDeposit(view: AccountOrderView, orderId: string, now: number): InitialDeposit | null {
  if (view.order.id !== orderId) throw new Error("Order details do not match the requested order");
  if (view.order.depositVerified || view.order.status !== awaitingInitialDeposit) return null;
  const next = view.nextPayment.state === "ready" ? view.nextPayment.value : undefined;
  if (next && !isInitialStage(next.stage)) return null;

  const attempts = view.payments.state === "ready" ? view.payments.value.filter((payment) =>
    payment.transactionType === "PAYMENT" && isInitialStage(payment.paymentStage)) : undefined;
  if (attempts?.some(({ status }) => status === "SUCCEEDED")) return null;

  if (next?.pendingAttempt) {
    return { state: next.pendingAttempt.expiresAt && Date.parse(next.pendingAttempt.expiresAt) <= now ? "expired" : "pending" };
  }
  if (attempts?.some(({ status }) => unsettled.has(status))) return { state: "pending" };
  const { productTotal, fulfillmentMode, estimatedDeliveryFee } = view.order;
  if (!next || !attempts || !next.canPay || view.order.productionWait ||
    (view.cancellation && view.cancellation.status !== "REJECTED") || !productTotal || next.orderTotal < productTotal ||
    !matchesOrderCharge(view.order.status, productTotal, next)) return { state: "check" };
  if (next.expiresAt && Date.parse(next.expiresAt) <= now) return { state: "expired" };
  if (attempts.some(({ status }) => !terminalFailure.has(status))) return { state: "check" };
  return { state: attempts.length ? "failed" : "payable", due: next.amountDue, productTotal,
    pickup: fulfillmentMode === "PICKUP", estimatedDeliveryFee };
}
