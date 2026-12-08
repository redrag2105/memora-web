import type { LookupOrder } from "@/lib/orders/lookup";

export type OrderStatusCode =
  | "ORDER_CREATED"
  | "DEPOSIT_PAID"
  | "SOURCE_COLLECTION"
  | "SOURCES_READY"
  | "READY_FOR_REVIEW"
  | "MANAGER_APPROVED"
  | "DESIGN_LOCKED"
  | "IN_PRODUCTION"
  | "QC_PASSED"
  | "READY_FOR_HANDOVER"
  | "HANDED_OVER"
  | "COMPLETED";

export type GuestOrderStatus = {
  code: OrderStatusCode;
  label: string;
};

export const ORDER_STATUS_TIMELINE: GuestOrderStatus[] = [
  { code: "ORDER_CREATED", label: "Order created" },
  { code: "DEPOSIT_PAID", label: "Deposit paid" },
  { code: "SOURCE_COLLECTION", label: "Collecting personalization sources" },
  { code: "SOURCES_READY", label: "Sources accepted" },
  { code: "READY_FOR_REVIEW", label: "Ready for review" },
  { code: "MANAGER_APPROVED", label: "Manager approved" },
  { code: "DESIGN_LOCKED", label: "Production design locked" },
  { code: "IN_PRODUCTION", label: "In production" },
  { code: "QC_PASSED", label: "Quality check passed" },
  { code: "READY_FOR_HANDOVER", label: "Ready for handover" },
  { code: "HANDED_OVER", label: "Handed over" },
  { code: "COMPLETED", label: "Completed" },
];

function normalizeOrderCode(code: string | string[] | undefined) {
  const value = Array.isArray(code) ? code[0] : code;
  return (value ?? "").trim();
}

function normalizeStatus(status: string | undefined): OrderStatusCode | null {
  if (!status) return null;
  const upper = status.trim().toUpperCase() as OrderStatusCode;
  return ORDER_STATUS_TIMELINE.some((item) => item.code === upper)
    ? upper
    : null;
}

function formatTime(iso?: string) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  });
}

export type GuestOrderLookupKind =
  | "found"
  | "not_found"
  | "not_walk_in"
  | "error"
  | "empty";

export type GuestOrderTimeline = {
  orderCode: string;
  kind: GuestOrderLookupKind;
  found: boolean;
  currentStatus: OrderStatusCode | null;
  currentIndex: number;
  currentLabel: string;
  updatedAtLabel: string;
  captureRoute?: string;
  message?: string;
  items: Array<
    GuestOrderStatus & {
      state: "completed" | "current" | "upcoming";
      time: string;
    }
  >;
};

const NOT_FOUND_MESSAGE =
  "Try one of the prototype orders: MEMORA-DEMO, MEMORA-LOCKED, or MEMORA-HANDOVER.";

export function buildGuestOrderTimeline(
  orderCodeInput: string | string[] | undefined,
  order: LookupOrder | null,
  kind: GuestOrderLookupKind = order ? "found" : "not_found",
  message?: string,
): GuestOrderTimeline {
  const orderCode =
    order?.orderCode?.trim() || normalizeOrderCode(orderCodeInput);
  const currentStatus =
    kind === "found" ? normalizeStatus(order?.status) : null;
  const currentIndex = currentStatus
    ? ORDER_STATUS_TIMELINE.findIndex((item) => item.code === currentStatus)
    : -1;

  const resolvedMessage =
    message ||
    (kind === "empty"
      ? "Enter a prototype order code to inspect its lifecycle."
      : kind === "not_found" || kind === "not_walk_in"
        ? NOT_FOUND_MESSAGE
        : undefined);

  return {
    orderCode,
    kind,
    found: kind === "found",
    currentStatus,
    currentIndex,
    currentLabel:
      ORDER_STATUS_TIMELINE.find((item) => item.code === currentStatus)
        ?.label || (kind === "found" && order ? order.status : "Not found"),
    updatedAtLabel: formatTime(order?.updatedAt || order?.createdAt),
    captureRoute: order?.captureRoute,
    message: resolvedMessage,
    items: ORDER_STATUS_TIMELINE.map((item, index) => {
      const state =
        index < currentIndex
          ? "completed"
          : index === currentIndex
            ? "current"
            : "upcoming";
      return {
        ...item,
        state,
        time:
          state === "upcoming"
            ? "Pending"
            : state === "current"
              ? formatTime(order?.updatedAt || order?.createdAt)
              : "Done",
      };
    }),
  };
}
