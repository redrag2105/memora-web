import assert from "node:assert/strict";
import { test } from "node:test";
import { readAccountCartReview } from "./catalog/account-cart.ts";
import { readGuestCartReview } from "./catalog/guest-cart.ts";
import { estimateFirstDeposit } from "./catalog/cart-checkout-quote.ts";

const first = { draftId: "ba000000-0000-4000-8000-000000000001", estimatedPrice: 4_000_000, personalizationPackage: "NONE" };
const second = { draftId: "ba000000-0000-4000-8000-000000000002", estimatedPrice: 6_000_000, personalizationPackage: "NONE" };
const blank = (draftId, amount) => ({ componentType: "RING_BLANK", draftId, quantity: 1, unitAmount: amount, lineAmount: amount });
const freeDelivery = { componentType: "DELIVERY_FEE", quantity: 1 };

test("the displayed P1 estimate rounds the reviewed quote to whole VND", () => {
  assert.equal(estimateFirstDeposit({ finalTotal: 23_010_000 }), 6_903_000);
  assert.equal(estimateFirstDeposit({ finalTotal: 23_010_001 }), 6_903_000);
  assert.equal(estimateFirstDeposit({ finalTotal: 23_010_002 }), 6_903_001);
});

function currentReview(selected, extended) {
  return { statusCode: 200, data: {
    isValid: true, currency: "VND", totalEstimatedPrice: selected.reduce((sum, ring) => sum + ring.estimatedPrice, 0), ...extended,
  } };
}

test("the same checkout breakdown is available in account and guest cart checks", () => {
  const selected = [first, second];
  const result = currentReview(selected, {
    priceLines: [blank(second.draftId, second.estimatedPrice), blank(first.draftId, first.estimatedPrice), freeDelivery],
    finalTotal: 10_000_000, autoFinalQuoteEligible: true,
  });
  const checkoutQuote = {
    rings: selected.map(({ draftId, estimatedPrice }) => ({ draftId, lines: [{ componentType: "RING_BLANK", amount: estimatedPrice }] })),
    deliveryAmount: 0, autoFinalQuoteEligible: true, finalTotal: 10_000_000,
  };
  assert.deepEqual(readAccountCartReview(result, selected), { isValid: true, totalEstimatedPrice: 10_000_000, checkoutQuote });
  assert.deepEqual(readGuestCartReview(result, selected), { isValid: true, totalEstimatedPrice: 10_000_000, currency: "VND", checkoutQuote });
});

test("the price breakdown for a personalized ring stays an estimate when false is omitted by gRPC", () => {
  const selected = [{ ...first, personalizationPackage: "SOUNDWAVE" }];
  const result = currentReview(selected, {
    priceLines: [blank(first.draftId, 3_000_000), {
      draftId: first.draftId, componentType: "PERSONALIZATION", quantity: 1, unitAmount: 1_000_000, lineAmount: 1_000_000,
    }, freeDelivery],
    deliveryAmount: 0, finalTotal: first.estimatedPrice,
  });
  const { checkoutQuote } = readAccountCartReview(result, selected);
  assert.deepEqual(checkoutQuote?.rings[0].lines, [
    { componentType: "RING_BLANK", amount: 3_000_000 }, { componentType: "PERSONALIZATION", amount: 1_000_000 },
  ]);
  assert.equal(checkoutQuote.autoFinalQuoteEligible, false);
  assert.equal(readGuestCartReview(result, [first]).checkoutQuote, undefined);
});

test("the checkout breakdown binds a paid care plan to the selected draft", () => {
  const draft = { ...first, maintenancePlan: "POLISHING_3Y" };
  const maintenance = { draftId: draft.draftId, componentType: "MAINTENANCE_PLAN", quantity: 1, unitAmount: 500_000, lineAmount: 500_000 };
  const checkout = (lines) => currentReview([draft], {
    priceLines: [...lines, freeDelivery], finalTotal: draft.estimatedPrice, autoFinalQuoteEligible: true,
  });
  const current = checkout([blank(draft.draftId, 3_500_000), maintenance]);
  assert.deepEqual(readAccountCartReview(current, [draft]).checkoutQuote?.rings[0].lines, [
    { componentType: "RING_BLANK", amount: 3_500_000 }, { componentType: "MAINTENANCE_PLAN", amount: 500_000 },
  ]);
  assert.equal(readGuestCartReview(current, [draft]).checkoutQuote?.rings[0].lines[1].amount, 500_000);
  assert.equal(readAccountCartReview(current, [first]).checkoutQuote, undefined);
  assert.equal(readGuestCartReview(checkout([blank(draft.draftId, 4_000_000)]), [draft]).checkoutQuote, undefined);
});

test("missing, mismatched, and inconsistent extensions leave only the verified original estimate", () => {
  const selected = [first];
  const ringLine = blank(first.draftId, first.estimatedPrice);
  const extension = { priceLines: [ringLine, freeDelivery], autoFinalQuoteEligible: true, finalTotal: first.estimatedPrice };
  const cases = [
    {},
    { ...extension, priceLines: [blank(second.draftId, first.estimatedPrice), freeDelivery] },
    { ...extension, priceLines: [ringLine, { ...freeDelivery, lineAmount: 200_000 }] },
    { ...extension, priceLines: [{ ...ringLine, lineAmount: first.estimatedPrice - 1 }, freeDelivery] },
    { ...extension, priceLines: [ringLine, freeDelivery, freeDelivery] },
    { ...extension, finalTotal: first.estimatedPrice + 1 },
  ];
  for (const candidate of cases) {
    const result = currentReview(selected, candidate);
    assert.deepEqual(readAccountCartReview(result, selected), { isValid: true, totalEstimatedPrice: first.estimatedPrice });
    assert.deepEqual(readGuestCartReview(result, selected), { isValid: true, totalEstimatedPrice: first.estimatedPrice, currency: "VND" });
  }
});
