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

const DEFAULT_CURRENT_STATUS: OrderStatusCode = "IN_PRODUCTION";

function normalizeDesignCode(code: string | string[] | undefined) {
  const value = Array.isArray(code) ? code[0] : code;
  return (value ?? "").trim().toUpperCase();
}

export function getGuestOrderTimeline(code: string | string[] | undefined) {
  const designCode = normalizeDesignCode(code);
  const currentStatus = DEFAULT_CURRENT_STATUS;
  const currentIndex = ORDER_STATUS_TIMELINE.findIndex(
    (item) => item.code === currentStatus,
  );
  const baseDate = new Date("2026-07-22T09:30:00+07:00");

  return {
    designCode,
    currentStatus,
    currentIndex,
    items: ORDER_STATUS_TIMELINE.map((item, index) => {
      const eventDate = new Date(baseDate);
      eventDate.setDate(baseDate.getDate() + index);

      return {
        ...item,
        state:
          index < currentIndex
            ? "completed"
            : index === currentIndex
              ? "current"
              : "upcoming",
        time:
          index <= currentIndex
            ? eventDate.toLocaleString("en-US", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Asia/Bangkok",
              })
            : "Pending",
      };
    }),
  };
}
