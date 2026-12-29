import { isDigitalSignatureService } from "../catalog/mf01-configuration.ts";

const postDeposit = new Set([
  "DESIGN_IN_PROGRESS", "READY_FOR_FULFILLMENT", "READY_FOR_PICKUP", "IN_TRANSIT", "OUT_FOR_DELIVERY",
  "PRODUCTION_AUTHORIZED", "IN_PRODUCTION", "AWAITING_P3", "READY_FOR_HANDOVER", "COMPLETED",
]);

export function isMemoryOrderAfterDeposit(status: string) {
  return postDeposit.has(status);
}

export function hasOrderRingMemory(ring: { memoryEnabled?: boolean | null; personalizationPackage?: unknown }) {
  return ring.memoryEnabled === true && isDigitalSignatureService(ring.personalizationPackage);
}

export function isPendingMemoryDesignStage(status: string, cancellation?: string | null) {
  return isMemoryOrderAfterDeposit(status) && cancellation !== "PROCESSING" && cancellation !== "REFUND_PENDING";
}

export function memoryPosterHref(cardId: string, orderId: string) {
  return `/account/memory?${new URLSearchParams({ card: cardId, order: orderId, mode: "edit" })}`;
}
