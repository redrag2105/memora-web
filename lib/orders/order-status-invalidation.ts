export const orderProgressChanged = "memora-order-progress-changed";

const progressNotices = new Set(["FINGERPRINT_READY", "PAYMENT_SUCCEEDED", "ORDER_STATUS_CHANGED", "QC_PASSED"]);
const reviewStages = new Set(["DESIGN_IN_PROGRESS", "AWAITING_P1", "IN_PRODUCTION", "AWAITING_P3", "READY_FOR_HANDOVER", "OUT_FOR_DELIVERY"]);

export function watchesOrderReview(status: string) {
  return reviewStages.has(status);
}

export function isOrderProgressNotification(raw: string) {
  try {
    const payload: unknown = JSON.parse(raw);
    return typeof payload === "object" && payload !== null && "notificationType" in payload &&
      typeof payload.notificationType === "string" && progressNotices.has(payload.notificationType);
  } catch {
    return false;
  }
}
