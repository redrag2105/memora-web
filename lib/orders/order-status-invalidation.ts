export const orderProgressChanged = "memora-order-progress-changed";

const progressNotices = new Set(["DESIGN_APPROVED", "DESIGN_CHANGES_REQUESTED", "FINAL_QUOTE_READY"]);
const reviewStages = new Set(["DESIGN_IN_PROGRESS", "PENDING_FINAL_QUOTE", "AWAITING_FINAL_CONFIRMATION"]);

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
