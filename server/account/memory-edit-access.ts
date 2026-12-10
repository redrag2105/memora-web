import { orderListPath, readAccountOrderDetail, readOrderPage, readOrderPayments, readOrderRings } from "../../lib/account-orders.ts";
import { hasPaidSoundwaveDeposit } from "../../lib/account-soundwave.ts";
import type { MemoryCard, MemoryEditAccess } from "../../lib/memory-cards.ts";
import { isMemoryOrderAfterDeposit } from "../../lib/orders/memory-design-context.ts";
import { orderHistoryPageLimit } from "../../lib/orders/order-history.ts";

type ReadAccount = (path: string) => Promise<Response>;

export async function findMemoryOrder(ringId: string, read: ReadAccount, signal: AbortSignal) {
  async function get(path: string): Promise<unknown> {
    signal.throwIfAborted();
    const response = await read(path);
    if (!response.ok) throw response.status;
    return response.json();
  }

  try {
    let totalPages = 1;
    for (let page = 1; page <= Math.min(totalPages, orderHistoryPageLimit); page++) {
      const list = readOrderPage(await get(orderListPath(page)), page);
      totalPages = list.totalPages;
      for (let index = 0; index < list.orders.length; index += 3) {
        const orders = await Promise.all(list.orders.slice(index, index + 3).map(async ({ id }) => {
          try {
            const payload = await get(`/orders/${id}`);
            return readAccountOrderDetail(payload, id) && readOrderRings(payload).some((ring) => ring.id === ringId)
              ? { orderId: id, payload } : undefined;
          } catch (error) {
            if (error === 403 || error === 404) return;
            throw error;
          }
        }));
        const match = orders.find(Boolean);
        if (match) return { state: "found" as const, ...match };
      }
    }
    return { state: "not-found" as const };
  } catch (error) {
    return { state: error === 401 ? "session-expired" as const : "unavailable" as const };
  }
}

export async function reviewMemoryEditAccess(card: MemoryCard, orderId: string | undefined,
  read: ReadAccount, orderPayload?: unknown): Promise<MemoryEditAccess | "session-expired"> {
  if (card.isLocked) return "restricted";
  if (card.status === "ACTIVE") return "ready";
  if (card.status !== "PENDING") return "restricted";
  // The card response has a ring ID but no parent order or P1 eligibility result.
  if (!orderId) return "open-order";
  try {
    const path = `/orders/${orderId}`;
    let payload = orderPayload;
    if (payload === undefined) {
      const response = await read(path);
      if (response.status === 401) return "session-expired";
      if (!response.ok) return [403, 404].includes(response.status) ? "restricted" : "unavailable";
      payload = await response.json();
    }
    const detail = readAccountOrderDetail(payload, orderId);
    const ring = readOrderRings(payload).find(({ id }) => id === card.ringItemId);
    if (!detail || !ring?.memoryEnabled || (ring.personalizationPackage !== "FINGERPRINT" && ring.personalizationPackage !== "SOUNDWAVE")) return "restricted";
    if (detail.order.status === "AWAITING_P1") return "awaiting-payment";
    if (!isMemoryOrderAfterDeposit(detail.order.status) ||
      detail.cancellation?.status === "PROCESSING" || detail.cancellation?.status === "REFUND_PENDING") return "restricted";
    const payments = await read(`${path}/payments`);
    if (payments.status === 401) return "session-expired";
    if (!payments.ok) return "unavailable";
    return hasPaidSoundwaveDeposit(readOrderPayments(await payments.json(), orderId)) ? "ready" : "awaiting-payment";
  } catch {
    return "unavailable";
  }
}
