import type { AccountOrderView, OrderDesignSnapshot, OrderListStatus } from "../account-orders.ts";
import { fingerprintSubmitted, hasFingerprint } from "./mainflow.ts";

export const orderTabs = [
  ["all", "All orders"], ["progress", "In progress"], ["ready", "Ready"],
  ["completed", "Completed"], ["cancelled", "Cancelled"],
] as const;

export type OrderTab = typeof orderTabs[number][0];
type Status = { label: string; tab: Exclude<OrderTab, "all">; tone: "success" | "warning" | "progress" | "error" };

const statuses = new Map<string, Status>(Object.entries({
  AWAITING_P1: { label: "Deposit due", tab: "progress", tone: "warning" },
  AWAITING_P3: { label: "Balance due", tab: "ready", tone: "warning" },
  READY_FOR_FULFILLMENT: { label: "Ready to arrange handover", tab: "ready", tone: "success" },
  READY_FOR_PICKUP: { label: "Ready for pickup", tab: "ready", tone: "success" },
  WAITING_FOR_RESCHEDULE: { label: "Choose a new delivery date", tab: "ready", tone: "warning" },
  DELIVERY_FAILED: { label: "Delivery unsuccessful", tab: "progress", tone: "warning" },
  AWAITING_FINGERPRINT: { label: "Fingerprint needed", tab: "progress", tone: "progress" },
  DESIGN_IN_PROGRESS: { label: "Preparing your order", tab: "progress", tone: "progress" },
  PRODUCTION_AUTHORIZED: { label: "Ready for crafting", tab: "progress", tone: "progress" },
  IN_PRODUCTION: { label: "In production", tab: "progress", tone: "progress" },
  READY_FOR_HANDOVER: { label: "Ready for handover", tab: "ready", tone: "success" },
  IN_TRANSIT: { label: "On the way", tab: "progress", tone: "progress" },
  OUT_FOR_DELIVERY: { label: "Out for delivery", tab: "progress", tone: "progress" },
  COMPLETED: { label: "Completed", tab: "completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tab: "cancelled", tone: "error" },
} satisfies Record<string, Status>));

export function orderCustomerStatus(code: string) {
  if (["PENDING_FINAL_QUOTE", "AWAITING_FINAL_CONFIRMATION", "AWAITING_P2"].includes(code))
    return { label: "Checking order status", tab: "progress" as const, tone: "progress" as const };
  return statuses.get(code) ?? { label: "Status unavailable", tone: "neutral" as const, tab: undefined };
}

type DesignProgress = { ringId?: string; title?: string; action?: string };

export function orderDesignProgress(rings: OrderDesignSnapshot["rings"]): DesignProgress {
  const fp = rings.filter(ring => hasFingerprint(ring.personalizationPackage));
  const pending = fp.find(ring => !fingerprintSubmitted(ring.review?.status));
  if (pending) return { title: "Fingerprint needed", ringId: pending.id, action: "View fingerprint steps" };
  return fp.length ? { title: "Fingerprint submitted", action: "View order" } : { action: "View order" };
}

export function orderRingReviewLabel(review: AccountOrderView["rings"][number]["review"]) {
  if (fingerprintSubmitted(review?.status)) return "Fingerprint submitted";
  if (review?.status === "READY_FOR_REVIEW") return "Ready to submit";
}

export function orderJournalAction(code: string) {
  switch (code) {
    case "AWAITING_P1":
    case "AWAITING_P3": return "View payment";
    case "DESIGN_IN_PROGRESS": return "View order";
    case "READY_FOR_HANDOVER": return "View handover";
    default: return "View order";
  }
}

const paymentStages = new Map(Object.entries({
  P1: "Deposit", DEPOSIT_P1: "Deposit",
  P3: "Balance", FINAL_P3: "Balance", FULL_PAYMENT: "Full payment",
}));

export function orderPaymentStageLabel(stage: string) {
  return paymentStages.get(stage) ?? "Order payment";
}

const notes = new Map([
  ["AWAITING_P1", "Your deposit is 50% of the ring total after discounts. Delivery is settled after quality checks."],
  ["READY_FOR_FULFILLMENT", "All rings passed quality checks. Confirm how you’d like to receive them and review your balance."],
  ["IN_PRODUCTION", "Your rings are being crafted. We’ll update this order when they’re ready for the next stage."],
  ["READY_FOR_HANDOVER", "Check the receiving arrangements for your order."],
]);

export function orderStageNote(code: string) {
  return notes.get(code);
}

const listStatuses: Partial<Record<OrderTab, OrderListStatus>> = {
  ready: "READY_FOR_HANDOVER", completed: "COMPLETED", cancelled: "CANCELLED",
};

export function upstreamOrderStatus(tab: OrderTab) {
  return listStatuses[tab];
}
