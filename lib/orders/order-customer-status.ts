import type { AccountOrderView, OrderDesignSnapshot, OrderListStatus } from "../account-orders.ts";
import type { AccountQuoteSummary } from "../account-order-quote.ts";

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

type DesignProgress = { ringId?: string; title?: string; action?: string };

export function allEngravingsApproved(rings: OrderDesignSnapshot["rings"]) {
  const personalized = rings.filter(({ personalizationPackage }) => personalizationPackage !== "NONE");
  return personalized.length > 0 && personalized.every(({ review }) => review?.status === "MANAGER_APPROVED");
}

export function orderDesignProgress(rings: OrderDesignSnapshot["rings"]): DesignProgress {
  const personalized = rings.filter(({ personalizationPackage }) => personalizationPackage !== "NONE");
  const requested = personalized.find(({ review }) => review?.status === "CHANGES_REQUESTED");
  if (requested) return { title: "Design changes requested", ringId: requested.id, action: "View requested changes" };
  const approved = personalized.filter(({ review }) => review?.status === "MANAGER_APPROVED");
  if (approved.length === personalized.length && approved.length > 0) {
    const confirmed = approved.every(({ review }) => review?.customerConfirmedAt);
    return { title: confirmed ? "Design confirmed" : "Awaiting final quote", ringId: approved[0].id, action: "View order" };
  }
  if (approved.length > 0) {
    const outstanding = personalized.find(({ review }) => review?.status !== "MANAGER_APPROVED");
    return { title: `${approved.length} of ${personalized.length} designs approved`, ringId: outstanding?.id };
  }
  const submitted = personalized.filter(({ review }) => review && ["SUBMITTED", "IN_REVIEW", "MANAGER_APPROVED"].includes(review.status));
  const unfinished = personalized.find(({ review }) => !review || ["DRAFT", "READY_FOR_REVIEW"].includes(review.status));
  if (unfinished) {
    const title = submitted.length > 0 && (personalized.every(({ review }) => review)
      ? `${submitted.length} of ${personalized.length} designs submitted` : "Design review started");
    return { ...(title && { title }), ringId: unfinished.id };
  }
  const inReview = personalized.find(({ review }) => review?.status === "SUBMITTED" || review?.status === "IN_REVIEW");
  if (inReview && submitted.length === personalized.length) {
    return { title: "Design under review", ringId: inReview.id };
  }
  return {};
}

export function orderRingReviewLabel(review: AccountOrderView["rings"][number]["review"]) {
  switch (review?.status) {
    case "DRAFT": return "In design";
    case "READY_FOR_REVIEW": return "Ready to submit";
    case "SUBMITTED":
    case "IN_REVIEW": return "Under review";
    case "CHANGES_REQUESTED": return "Changes requested";
    case "MANAGER_APPROVED": return review.customerConfirmedAt ? "Design confirmed" : "Approved by Memora";
  }
}

export function orderJournalAction(code: string) {
  switch (code) {
    case "AWAITING_FINAL_CONFIRMATION": return "Review quote";
    case "AWAITING_P1":
    case "AWAITING_P2":
    case "AWAITING_P3": return "View payment";
    case "DESIGN_IN_PROGRESS": return "View design progress";
    case "READY_FOR_HANDOVER": return "View handover";
    default: return "View order";
  }
}

const paymentStages = new Map(Object.entries({
  P1: "Initial payment", DEPOSIT_P1: "Initial payment",
  P2: "Production payment", MILESTONE_P2: "Production payment",
  P3: "Final payment", FINAL_P3: "Final payment", FULL_PAYMENT: "Full payment",
}));

export function orderPaymentStageLabel(stage: string) {
  return paymentStages.get(stage) ?? "Order payment";
}

const notes = new Map([
  ["PENDING_FINAL_QUOTE", "We’re preparing the final quote for your order."],
  ["IN_PRODUCTION", "Your rings are being crafted. We’ll update this order when they’re ready for the next stage."],
  ["READY_FOR_HANDOVER", "Check the receiving arrangements for your order."],
]);

export function orderStageNote(code: string) {
  return notes.get(code);
}

export function orderQuoteToReview(status: string, quotes: readonly AccountQuoteSummary[]) {
  if (status !== "AWAITING_FINAL_CONFIRMATION") return;
  const issued = quotes.filter((quote) => quote.quoteType === "FINAL" && quote.status === "ISSUED");
  return issued.length === 1 ? issued[0] : undefined;
}

const listStatuses: Partial<Record<OrderTab, OrderListStatus>> = {
  ready: "READY_FOR_HANDOVER", completed: "COMPLETED", cancelled: "CANCELLED",
};

export function upstreamOrderStatus(tab: OrderTab) {
  return listStatuses[tab];
}
