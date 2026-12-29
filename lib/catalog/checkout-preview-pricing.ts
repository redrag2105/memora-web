import { productDeposit } from "../orders/mainflow.ts";
import { lunarPreviewPrice, type LunarPresentation } from "../ui/lunar-campaign.ts";

export type PreviewDelivery =
  | { state: "ready"; amount: number }
  | { state: "pending" | "checking" | "unavailable" | "unsupported" };

export const checkoutPreviewDepositRate = 0.5;

export function previewFirstDeposit(netMerchandiseTotal: number) {
  return productDeposit(netMerchandiseTotal);
}

const deliveryBands = [
  { maxKm: 10, amount: 0 },
  { maxKm: 20, amount: 50_000 },
  { maxKm: 30, amount: 70_000 },
] as const;

export function previewDeliveryForDistance(roadDistanceKm: number | undefined): PreviewDelivery {
  if (roadDistanceKm === undefined || !Number.isFinite(roadDistanceKm) || roadDistanceKm < 0) {
    return { state: "unavailable" };
  }
  const band = deliveryBands.find(({ maxKm }) => roadDistanceKm <= maxKm);
  return band ? { state: "ready", amount: band.amount } : { state: "unsupported" };
}

export function previewDeliveryLabel(delivery: PreviewDelivery) {
  switch (delivery.state) {
    case "ready": return delivery.amount === 0 ? "Free in preview" : undefined;
    case "checking": return "Checking address";
    case "unsupported": return "Contact Memora for delivery beyond 30 km";
    case "unavailable": return "Preview fee unavailable";
    case "pending": return "Pending calculation";
  }
}

export function checkoutPreviewPricing(
  items: readonly { amount: number; campaignEligible: boolean }[],
  lunarMode: LunarPresentation | null,
  delivery: PreviewDelivery,
) {
  const merchandiseSubtotal = items.reduce((total, item) => total + item.amount, 0);
  const eligibleAmount = items.reduce((total, item) => total + (item.campaignEligible ? item.amount : 0), 0);
  if (!Number.isSafeInteger(merchandiseSubtotal) || merchandiseSubtotal <= 0 ||
    items.some(({ amount }) => !Number.isSafeInteger(amount) || amount < 0)) return;

  // The campaign rounds once at basket level. P1 rounds a half đồng up.
  const campaignDiscount = lunarPreviewPrice(lunarMode, eligibleAmount)?.savings ?? 0;
  const netMerchandiseTotal = merchandiseSubtotal - campaignDiscount;
  const firstDeposit = previewFirstDeposit(netMerchandiseTotal);
  const estimatedOrderTotal = delivery.state === "ready" ? netMerchandiseTotal + delivery.amount : null;
  if (estimatedOrderTotal !== null && !Number.isSafeInteger(estimatedOrderTotal)) return;
  return {
    merchandiseSubtotal, campaignDiscount, netMerchandiseTotal, delivery, estimatedOrderTotal, firstDeposit,
    remainingBalance: estimatedOrderTotal === null ? null : estimatedOrderTotal - firstDeposit,
  };
}

export type CheckoutPreviewPricing = NonNullable<ReturnType<typeof checkoutPreviewPricing>>;
