import { z } from "zod";

// Keep URL, review ticket and request parsing bounded independently of Studio.
export const orderSelectionLimit = 24;
export const cartDestinationLimit = 1536;
export const checkoutReviewPayloadLimit = 8192;

export function exactOrderDraftIds(values: readonly string[]) {
  const ids = z.array(z.uuid()).min(1).max(orderSelectionLimit).safeParse(values).data
    ?.map((id) => id.toLowerCase());
  return ids && new Set(ids).size === ids.length ? ids : [];
}

export function cartDraftReturnDestination(value: string | undefined) {
  if (value === "/cart") return value;
  if (!value?.startsWith("/cart?") || value.length > cartDestinationLimit || /[^!-~]|[\\#]/.test(value)) return;
  const query = new URLSearchParams(value.slice(6));
  if ([...query.keys()].some((key) => key !== "ring")) return;
  const ids = exactOrderDraftIds(query.getAll("ring"));
  if (ids.length) return `/cart?${new URLSearchParams(ids.map((id) => ["ring", id]))}`;
}

export function orderSourceCapabilityIssue(packages: readonly string[]) {
  if (packages.length > 2 && packages.some((name) => name !== "NONE")) {
    return "This selection includes personalization. Multi-ring source assignment is not supported for this order yet.";
  }
}

export const multiRingCheckoutUnavailable =
  "Combined checkout for this selection is awaiting support from the order service. Your selected rings are saved.";
