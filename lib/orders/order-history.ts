import { z } from "zod";
import { accountOrdersPageSchema, orderListLimit, type AccountOrdersPage } from "../account-orders.ts";

export const orderHistoryPageLimit = 10;
export const orderHistoryIncomplete = "ORDER_HISTORY_INCOMPLETE";
export const orderHistorySchema = z.object({
  orders: z.array(accountOrdersPageSchema.shape.orders.element).max(orderHistoryPageLimit * orderListLimit),
});

export function orderPageTotal({ limit, total, page, totalPages, orders }: AccountOrdersPage) {
  if (limit !== orderListLimit || total === undefined) return;
  const pages = Math.ceil(total / limit);
  if (totalPages !== pages && !(total === 0 && totalPages === 1)) return;
  if (orders.length === Math.min(limit, Math.max(0, total - (page - 1) * limit))) return total;
}

export async function readCompleteOrderHistory(readPage: (page: number) => Promise<AccountOrdersPage>, signal: AbortSignal) {
  const first = await readPage(1);
  const maxPage = Math.max(1, first.totalPages);
  if (maxPage > orderHistoryPageLimit) return null;
  const orders = new Map<string, AccountOrdersPage["orders"][number]>();

  for (let page = 1; page <= maxPage; page++) {
    signal.throwIfAborted();
    const result = page === 1 ? first : await readPage(page);
    if (result.page !== page || result.totalPages !== first.totalPages ||
        result.total !== first.total || result.limit !== first.limit ||
        (result.limit !== undefined && result.limit !== orderListLimit) ||
        (result.total !== undefined && orderPageTotal({ ...result, limit: orderListLimit }) === undefined) ||
        (page < maxPage && result.orders.length !== orderListLimit) ||
        (page === maxPage && page > 1 && result.orders.length === 0)) return null;
    for (const order of result.orders) orders.set(order.id.toLowerCase(), order);
    if (orders.size !== (page - 1) * orderListLimit + result.orders.length) return null;
  }

  return { orders: Array.from(orders.values()) };
}
