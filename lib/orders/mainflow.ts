// Customer-facing policy shared by Orders and checkout. Never authorize a write from a display state.
export function productDeposit(netProducts: number) {
  if (!Number.isSafeInteger(netProducts) || netProducts < 0) throw new RangeError("Invalid product total");
  return Math.ceil(netProducts / 2);
}

export const balanceStates = ["READY_FOR_FULFILLMENT", "READY_FOR_HANDOVER", "AWAITING_P3", "READY_FOR_PICKUP"];
export function canOfferPayment(status: string, stage: string) {
  if (stage === "DEPOSIT_P1") return status === "AWAITING_P1";
  return stage === "FINAL_P3" && balanceStates.includes(status);
}

export function matchesOrderCharge(status: string, netProducts: number | undefined, payment: {
  stage: string; currency: string; paidAmount?: number; amountDue: number; orderTotal?: number;
}) {
  if (!netProducts || !Number.isSafeInteger(netProducts) || netProducts < 0 ||
      payment.currency !== "VND" || !canOfferPayment(status, payment.stage) ||
      !Number.isSafeInteger(payment.amountDue) || payment.amountDue <= 0) return false;
  const deposit = productDeposit(netProducts);
  if (payment.stage === "DEPOSIT_P1") return payment.amountDue === deposit && payment.paidAmount === 0;
  const { orderTotal, paidAmount } = payment;
  return orderTotal !== undefined && Number.isSafeInteger(orderTotal) && orderTotal >= netProducts &&
    paidAmount !== undefined && Number.isSafeInteger(paidAmount) && paidAmount >= deposit &&
    payment.amountDue === orderTotal - paidAmount;
}

export function hasFingerprint(value?: string) {
  return value?.split("_").includes("FINGERPRINT") ?? false;
}

export function fingerprintSubmitted(status?: string) {
  return !!status && ["SUBMITTED", "IN_REVIEW", "MANAGER_APPROVED"].includes(status);
}

export const engravingNames = {
  NONE: "None", TEXT: "Text", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave",
  FINGERPRINT_TEXT: "Fingerprint · Text", SOUNDWAVE_TEXT: "SoundWave · Text",
  FINGERPRINT_SOUNDWAVE: "Fingerprint · SoundWave",
  FINGERPRINT_SOUNDWAVE_TEXT: "Fingerprint · SoundWave · Text",
} as const;

// Only these workflow states imply the deposit has already been verified.
// Cancellation alone is ambiguous: it can also happen during checkout.
const postDeposit = new Set([
  "DEPOSIT_PAID", "AWAITING_FINGERPRINT", "DESIGN_IN_PROGRESS", "PRODUCTION_AUTHORIZED", "IN_PRODUCTION",
  "QUALITY_CHECK", "QC_PASSED", "READY_FOR_FULFILLMENT", "READY_FOR_PICKUP", "READY_FOR_HANDOVER",
  "AWAITING_P3", "WAITING_FOR_RESCHEDULE", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERY_FAILED", "COMPLETED",
]);

export function belongsInOrders(order: { status: string; depositVerified?: boolean }) {
  return order.status !== "AWAITING_P1" && (order.depositVerified ?? postDeposit.has(order.status));
}

export function depositCartHref(guest: boolean, checkout?: string) {
  const params = new URLSearchParams({ tab: "deposit" });
  if (guest) params.set("view", "guest");
  if (checkout) params.set("checkout", checkout);
  return "/cart?" + params;
}
