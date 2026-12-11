import type { AccountRingHistory } from "../account-orders";

export function currentRingVersion(history: AccountRingHistory, order: string, ring: string) {
  if (history.order.id !== order || history.ring.id !== ring) return undefined;
  const current = history.versions.filter((version) => version.isCurrent);
  return current.length === 1 ? current[0] : undefined;
}
