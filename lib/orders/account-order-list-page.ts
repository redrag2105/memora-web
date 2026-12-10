import type { AccountOrdersPage, OrderListStatus } from "../account-orders.ts";

export function validateAccountOrderPage(result: AccountOrdersPage, page: number, status?: OrderListStatus): AccountOrdersPage {
  const { orders, total, totalPages, limit } = result;
  const firstEmptyPage = page === 1 && totalPages === 1 && (total ?? 0) === 0;
  const claimsRecordsOnPage = total !== undefined && (page === 1 ? total > 0 :
    limit !== undefined && total > (page - 1) * limit);
  const emptyConflict = orders.length === 0 && ((page <= totalPages && !firstEmptyPage) || claimsRecordsOnPage);
  if (result.page !== page || (status && orders.some((order) => order.status !== status)) ||
      (orders.length > 0 && page > totalPages) || emptyConflict ||
      new Set(orders.map(({ id }) => id.toLowerCase())).size !== orders.length) {
    throw new Error("Unexpected order page");
  }
  return result;
}
