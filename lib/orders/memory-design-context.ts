const postDeposit = new Set([
  "DESIGN_IN_PROGRESS", "PENDING_FINAL_QUOTE", "AWAITING_FINAL_CONFIRMATION", "AWAITING_P2",
  "PRODUCTION_AUTHORIZED", "IN_PRODUCTION", "AWAITING_P3", "READY_FOR_HANDOVER", "COMPLETED",
]);

export function isMemoryOrderAfterDeposit(status: string) {
  return postDeposit.has(status);
}

export function memoryPosterHref(cardId: string, orderId: string) {
  return `/account/memory?${new URLSearchParams({ card: cardId, order: orderId, mode: "edit" })}`;
}
