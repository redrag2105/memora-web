import type { z } from "zod";
import type { checkoutRecipient } from "@/lib/catalog/cart-order";
import { checkoutDeliveryExpiresAt, type checkoutDeliveryReview } from "@/lib/delivery-address-lookup";

type Details = {
  recipient: z.output<typeof checkoutRecipient>;
  fulfillmentMode?: "PICKUP" | "DELIVERY";
  delivery?: z.output<typeof checkoutDeliveryReview>;
  deliveryDistance?: number;
};

let draft: { key: string; expires: number; details: Details } | undefined;

export function readCheckoutDetails(key: string) {
  if (draft?.key !== key || draft.expires <= Date.now()) return;
  const { delivery, deliveryDistance, ...details } = draft.details;
  const currentDelivery = delivery && checkoutDeliveryExpiresAt(delivery) > Date.now() ? delivery : undefined;
  return { ...details, delivery: currentDelivery, deliveryDistance: currentDelivery ? deliveryDistance : undefined };
}

export function rememberCheckoutDetails(key: string, details: Details) {
  draft = { key, details, expires: Date.now() + 15 * 60_000 };
}

export function clearCheckoutDetails(key: string) {
  if (draft?.key === key) draft = undefined;
}

function placementKey(key: string) {
  return `memora:checkout:placement:${key}`;
}

const placementChanged = "memora:checkout:placement-changed";
export function subscribeToPlacement(listener: () => void) {
  window.addEventListener(placementChanged, listener);
  return () => window.removeEventListener(placementChanged, listener);
}

// The marker only gates another purchase in this tab. The signed command stays in memory.
export function hasUnresolvedPlacement(key: string) {
  try { return window.sessionStorage.getItem(placementKey(key)) === "pending"; } catch { return false; }
}

export function markUnresolvedPlacement(key: string, unresolved: boolean) {
  try {
    if (unresolved) window.sessionStorage.setItem(placementKey(key), "pending");
    else window.sessionStorage.removeItem(placementKey(key));
    window.dispatchEvent(new Event(placementChanged));
  } catch { /* Checkout can still retry the same command in memory. */ }
}
