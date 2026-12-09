import type { OrderListStatus } from "../account-orders.ts";

export const orderTabs = [
  ["all", "All orders"], ["progress", "In progress"], ["ready", "Ready"],
  ["completed", "Completed"], ["cancelled", "Cancelled"],
] as const;

export type OrderTab = typeof orderTabs[number][0];
type Status = { label: string; tab: Exclude<OrderTab, "all">; tone: "success" | "warning" | "progress" | "error" };

const statuses = new Map<string, Status>(Object.entries({
  PENDING_FINAL_QUOTE: { label: "Awaiting final quote", tab: "progress", tone: "progress" },
  AWAITING_FINAL_CONFIRMATION: { label: "Awaiting final confirmation", tab: "progress", tone: "warning" },
  AWAITING_P1: { label: "Awaiting initial payment", tab: "progress", tone: "warning" },
  AWAITING_P2: { label: "Awaiting production payment", tab: "progress", tone: "warning" },
  AWAITING_P3: { label: "Awaiting final payment", tab: "progress", tone: "warning" },
  DESIGN_IN_PROGRESS: { label: "Design in progress", tab: "progress", tone: "progress" },
  PRODUCTION_AUTHORIZED: { label: "Approved for production", tab: "progress", tone: "progress" },
  IN_PRODUCTION: { label: "In production", tab: "progress", tone: "progress" },
  READY_FOR_HANDOVER: { label: "Ready for handover", tab: "ready", tone: "success" },
  COMPLETED: { label: "Completed", tab: "completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tab: "cancelled", tone: "error" },
} satisfies Record<string, Status>));

export function orderCustomerStatus(code: string) {
  return statuses.get(code) ?? { label: "Status unavailable", tone: "neutral" as const, tab: undefined };
}

const listStatuses: Partial<Record<OrderTab, OrderListStatus>> = {
  ready: "READY_FOR_HANDOVER", completed: "COMPLETED", cancelled: "CANCELLED",
};

export function upstreamOrderStatus(tab: OrderTab) {
  return listStatuses[tab];
}
