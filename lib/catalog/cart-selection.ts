export function retainCartSelection(selected: readonly string[], eligible: readonly { draftId: string }[]) {
  const available = new Set(eligible.map(({ draftId }) => draftId));
  return [...new Set(selected)].filter((id) => available.has(id)).slice(0, 2);
}

export function displayedCartEstimate(saved: number | null | undefined, latest?: number) {
  // The account cart uses zero as the placeholder for an absent saved estimate.
  return latest ?? (saved && saved > 0 ? saved : null);
}

export function selectedCartEstimate(
  ids: readonly string[],
  items: readonly { draftId: string; estimatedPrice: number | null }[],
  prices: Record<string, { totalEstimatedPrice?: number }>,
) {
  if (!ids.length) return null;
  let total = 0;
  for (const id of ids) {
    const item = items.find(({ draftId }) => draftId === id);
    const amount = item && displayedCartEstimate(item.estimatedPrice, prices[id]?.totalEstimatedPrice);
    if (amount == null) return null;
    total += amount;
  }
  return total;
}
