import { orderSelectionLimit } from "./order-selection.ts";

export function retainCartSelection(selected: readonly string[], eligible: readonly { draftId: string }[]) {
  const available = new Set(eligible.map(({ draftId }) => draftId));
  return [...new Set(selected)].filter((id) => available.has(id));
}

export const canSelectAccountRing = (item: { reviewKey?: string; removeKey?: string }) => Boolean(item.reviewKey || item.removeKey);

export function allCartDraftIds(eligible: readonly { draftId: string }[]) {
  return [...new Set(eligible.map(({ draftId }) => draftId))];
}

export function toggleCartSelection(selected: readonly string[], draftId: string, eligible: readonly { draftId: string }[], max = Infinity) {
  if (selected.includes(draftId)) return selected.filter((id) => id !== draftId);
  if (selected.length >= max || !eligible.some((item) => item.draftId === draftId)) return [...selected];
  return [...selected, draftId];
}

export function cartSelectionMode(count: number) {
  return count === 0 ? "EMPTY" : "CHECKOUT";
}

export function selectAllState(selected: readonly string[], eligible: readonly { draftId: string }[]) {
  const count = retainCartSelection(selected, eligible).length;
  if (!selected.length) return false;
  return count === allCartDraftIds(eligible).length ? true : "mixed";
}

export function displayedCartEstimate(saved: number | null | undefined, latest?: number) {
  // The account cart uses zero as the placeholder for an absent saved estimate.
  return latest ?? (saved && saved > 0 ? saved : null);
}

export function cartItemEstimate(item: { estimatedPrice: number; inStock?: boolean }, price?: { isValid: boolean; totalEstimatedPrice?: number }) {
  if (price ? !price.isValid : item.inStock === false) return null;
  return displayedCartEstimate(item.estimatedPrice, price?.totalEstimatedPrice);
}

export function selectedCartEstimate(
  ids: readonly string[],
  items: readonly { draftId: string; estimatedPrice: number | null }[],
  prices: Record<string, { totalEstimatedPrice?: number }>,
) {
  if (cartSelectionMode(ids.length) !== "CHECKOUT" || new Set(ids).size !== ids.length) return null;
  const byId = new Map(items.map((item) => [item.draftId, item]));
  let total = 0;
  for (const id of ids) {
    const item = byId.get(id);
    const amount = item && displayedCartEstimate(item.estimatedPrice, prices[id]?.totalEstimatedPrice);
    if (amount == null) return null;
    total += amount;
  }
  return Number.isSafeInteger(total) && total > 0 ? total : null;
}

export function cartCheckoutBlock(
  selected: readonly string[],
  items: readonly { draftId: string; inStock?: boolean; canCheckout: boolean }[],
  prices: Record<string, { isValid: boolean; unavailable?: boolean; issues?: { code: string }[] }>,
  total: number | null,
) {
  if (!selected.length) return;
  if (selected.length > orderSelectionLimit) return "This selection exceeds the checkout request capacity. Deselect some rings to continue.";
  const byId = new Map(items.map((item) => [item.draftId, item]));
  for (const id of selected) {
    const item = byId.get(id);
    const price = prices[id];
    if (!item?.canCheckout) return "A selected ring needs your review.";
    if (price?.issues?.some(({ code }) => code === "OUT_OF_STOCK") || (item.inStock === false && !price?.isValid)) {
      return "Update the unavailable material or gemstone to continue.";
    }
    if (price?.issues?.some(({ code }) => code === "PRICE_CHANGED")) return "Review the updated estimate in Edit design.";
    if (price?.unavailable) return "The latest estimate couldn’t be verified. Check prices again or deselect this ring.";
    if (price && !price.isValid && !price.unavailable) return "A selected ring needs your review.";
  }
  if (total === null) return "An estimate is missing. Check prices again or review the selected rings.";
}
