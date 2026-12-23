import assert from "node:assert/strict";
import { test } from "node:test";
import { checkoutPreviewDepositRate, checkoutPreviewPricing, previewDeliveryForDistance, previewDeliveryLabel } from "./catalog/checkout-preview-pricing.ts";
import { estimateFirstDeposit } from "./catalog/cart-checkout-quote.ts";
import { folioDocumentRows } from "./ui/folio-document.ts";

const rings = [{ amount: 7_500_000, campaignEligible: true }, { amount: 3_000_000, campaignEligible: false }];

test("preview applies the Lunar discount once to eligible merchandise", () => {
  const pricing = checkoutPreviewPricing(rings, "preview", { state: "ready", amount: 0 });
  assert.deepEqual(pricing, {
    merchandiseSubtotal: 10_500_000, campaignDiscount: 375_000, netMerchandiseTotal: 10_125_000,
    delivery: { state: "ready", amount: 0 }, estimatedOrderTotal: 10_125_000,
    firstDeposit: 5_062_500, remainingBalance: 5_062_500,
  });
  assert.equal(checkoutPreviewPricing(rings, "editorial", pricing.delivery).campaignDiscount, 0);
  assert.equal(estimateFirstDeposit({ finalTotal: 10_500_000 }), 3_150_000);
});

test("changing a preview delivery fee changes only total and remaining balance", () => {
  const pickup = checkoutPreviewPricing(rings, "preview", { state: "ready", amount: 0 });
  const delivery = checkoutPreviewPricing(rings, "preview", previewDeliveryForDistance(9));
  assert.equal(delivery.estimatedOrderTotal - pickup.estimatedOrderTotal, 35_000);
  assert.equal(delivery.remainingBalance - pickup.remainingBalance, 35_000);
  assert.equal(delivery.firstDeposit, pickup.firstDeposit);
  assert.equal(delivery.campaignDiscount, pickup.campaignDiscount);
  const rows = folioDocumentRows({ kind: "checkout-preview", pricing: delivery, pickup: false });
  assert.deepEqual(rows.map(({ id, amount }) => [id, amount]), [
    ["subtotal", 10_500_000], ["campaign", -375_000], ["delivery", 35_000],
    ["total", 10_160_000], ["deposit", 5_062_500], ["remaining", 5_097_500],
  ]);
});

test("unknown, out-of-band and free preview delivery remain distinct", () => {
  const pending = checkoutPreviewPricing(rings, "preview", { state: "pending" });
  assert.equal(pending.estimatedOrderTotal, null);
  assert.equal(pending.remainingBalance, null);
  assert.equal(pending.firstDeposit, 5_062_500);
  assert.equal(previewDeliveryLabel(pending.delivery), "Pending calculation");
  for (const state of ["pending", "checking", "unsupported", "unavailable"]) {
    const pricing = checkoutPreviewPricing(rings, "preview", { state });
    const rows = folioDocumentRows({ kind: "checkout-preview", pricing, pickup: false });
    assert.equal(rows.find(({ id }) => id === "net-merchandise").amount, 10_125_000);
    assert.equal(rows.find(({ id }) => id === "deposit").amount, 5_062_500);
    assert.equal(rows.some(({ id }) => id === "total" || id === "remaining"), false);
  }
  assert.deepEqual(previewDeliveryForDistance(5), { state: "ready", amount: 0 });
  assert.deepEqual(previewDeliveryForDistance(20), { state: "ready", amount: 60_000 });
  assert.deepEqual(previewDeliveryForDistance(20.1), { state: "unsupported" });
  assert.deepEqual(previewDeliveryForDistance(undefined), { state: "unavailable" });
});

test("preview rounds integer VND half up without dropping the final đồng", () => {
  const pricing = checkoutPreviewPricing([{ amount: 31, campaignEligible: true }], "preview", { state: "ready", amount: 0 });
  assert.equal(pricing.campaignDiscount, 2);
  assert.equal(pricing.firstDeposit, 15);
  assert.equal(pricing.remainingBalance, 14);
  assert.equal(checkoutPreviewPricing([{ amount: 2.5, campaignEligible: true }], "preview", pricing.delivery), undefined);
});

test("ten-ring Cart and Checkout share the same Lunar merchandise and deposit amounts", () => {
  const selection = Array.from({ length: 10 }, () => ({ amount: 2_400_000, campaignEligible: true }));
  const cart = checkoutPreviewPricing(selection, "preview", { state: "pending" });
  const checkout = checkoutPreviewPricing(selection, "preview", { state: "ready", amount: 35_000 });
  assert.deepEqual([cart.merchandiseSubtotal, cart.campaignDiscount, cart.netMerchandiseTotal, cart.firstDeposit],
    [24_000_000, 1_200_000, 22_800_000, 11_400_000]);
  assert.equal(checkout.firstDeposit, cart.firstDeposit);
  assert.equal(checkout.estimatedOrderTotal, 22_835_000);
  assert.equal(checkout.remainingBalance, 11_435_000);
  assert.equal(estimateFirstDeposit({ finalTotal: 24_000_000 }), 7_200_000);
  const rows = folioDocumentRows({ kind: "cart-estimate", merchandise: cart.netMerchandiseTotal, preview: cart });
  assert.deepEqual(rows.map(({ id, amount }) => [id, amount]), [
    ["subtotal", 24_000_000], ["campaign", -1_200_000], ["total", 22_800_000], ["deposit", 11_400_000],
  ]);
  assert.equal(rows.find(({ id }) => id === "total").emphasis, true);
  const deposit = rows.find(({ id }) => id === "deposit");
  assert.equal(deposit.emphasis, undefined);
  assert.equal(deposit.priceStyle, "deposit");
  assert.match(deposit.label, new RegExp(`${checkoutPreviewDepositRate * 100}%$`));
  assert(!folioDocumentRows({ kind: "cart-estimate", merchandise: 24_000_000 }).some(({ id }) => ["campaign", "deposit"].includes(id)));
  assert.deepEqual(folioDocumentRows({ kind: "cart-estimate", merchandise: null }).map(({ id, amount }) => [id, amount]),
    [["total", null]]);
});
