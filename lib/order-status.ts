import type { LookupOrder } from "@/lib/orders/lookup";

export type OrderStatusCode =
  | "AWAITING_SUBMIT"
  | "AWAITING_DEPOSIT_1"
  | "PENDING_REVIEW"
  | "REVISION_REQUIRED"
  | "AWAITING_DEPOSIT"
  | "DEPOSIT_PAID"
  | "IN_PRODUCTION"
  | "PENDING_QC"
  | "AWAITING_REMAINING"
  | "READY_FOR_DELIVERY"
  | "SHIPPING"
  | "READY_FOR_PICKUP"
  | "DELIVERED"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export type GuestOrderStatus = {
  code: OrderStatusCode;
  label: string;
};

export const ORDER_STATUS_TIMELINE: GuestOrderStatus[] = [
  { code: "AWAITING_SUBMIT", label: "Awaiting submit" },
  { code: "AWAITING_DEPOSIT_1", label: "Awaiting IoT payment" },
  { code: "PENDING_REVIEW", label: "Pending review" },
  { code: "REVISION_REQUIRED", label: "Revision required" },
  { code: "AWAITING_DEPOSIT", label: "Awaiting deposit" },
  { code: "DEPOSIT_PAID", label: "Deposit paid" },
  { code: "IN_PRODUCTION", label: "In production" },
  { code: "PENDING_QC", label: "Pending QC" },
  { code: "AWAITING_REMAINING", label: "Awaiting remaining payment" },
  { code: "READY_FOR_DELIVERY", label: "Ready for delivery" },
  { code: "SHIPPING", label: "Shipping" },
  { code: "READY_FOR_PICKUP", label: "Ready for pickup" },
  { code: "DELIVERED", label: "Delivered" },
  { code: "COMPLETED", label: "Completed" },
  { code: "REJECTED", label: "Rejected" },
  { code: "CANCELLED", label: "Cancelled" },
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

const WALK_IN_ONLY_MESSAGE =
  "This status check is only for walk-in customer orders. Online / app orders are tracked in the BioRing mobile app.";

/** Build guest tracking timeline from lookup API order (or empty / not found). */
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

  const isTerminalFail =
    currentStatus === "REJECTED" || currentStatus === "CANCELLED";

  const resolvedMessage =
    message ||
    (kind === "not_found"
      ? WALK_IN_ONLY_MESSAGE
      : kind === "not_walk_in"
        ? WALK_IN_ONLY_MESSAGE
        : kind === "empty"
          ? "Enter a walk-in order code from your atelier receipt."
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
      let state: "completed" | "current" | "upcoming" = "upcoming";

      if (currentIndex >= 0) {
        if (isTerminalFail) {
          state =
            item.code === currentStatus
              ? "current"
              : index < currentIndex
                ? "completed"
                : "upcoming";
        } else if (index < currentIndex) {
          state = "completed";
        } else if (index === currentIndex) {
          state = "current";
        }
      }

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
