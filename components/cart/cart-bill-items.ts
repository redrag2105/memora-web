import { displayedCartEstimate } from "@/lib/catalog/cart-selection";
import type { GuestCart } from "@/lib/catalog/guest-cart";
import type { AccountCartView } from "@/lib/catalog/account-cart";
import type { CheckoutItem } from "./checkout-summary";
import type { CartPrice } from "./use-cart-prices";

export type CartBillItem = Omit<CheckoutItem, "estimatedPrice"> & { estimatedPrice: number | null };

export function cartItemEstimate(item: { estimatedPrice: number; inStock?: boolean }, price?: CartPrice) {
  return (price ? !price.isValid : item.inStock === false)
    ? null : displayedCartEstimate(item.estimatedPrice, price?.totalEstimatedPrice);
}

export function selectedCartBillItems(ids: readonly string[],
  items: readonly (GuestCart["items"][number] | AccountCartView["cart"]["items"][number])[], prices: Record<string, CartPrice>): CartBillItem[] {
  const byId = new Map(items.map((item) => [item.draftId, item]));
  return ids.flatMap((id) => {
    const item = byId.get(id);
    if (!item) return [];
    const amount = cartItemEstimate(item, prices[id]);
    const common = { ...item, estimatedPrice: amount && amount > 0 ? amount : null };
    return "personalizationPackage" in item ? [{ ...common, personalizationPackage: item.personalizationPackage,
      memoryEnabled: item.memoryEnabled, gemstoneCount: item.gemstoneCount, hasMaintenance: item.hasMaintenance }]
      : [{ ...common, personalizationPackage: item.configuration?.personalizationPackage ?? "NONE",
        memoryEnabled: item.configuration?.memoryEnabled, gemstoneCount: item.configuration?.gemstoneSelections.length,
        hasMaintenance: Boolean(item.maintenancePlan) }];
  });
}
