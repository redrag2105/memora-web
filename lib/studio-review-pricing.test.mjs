import assert from "node:assert/strict";
import test from "node:test";
import { studioPriceBreakdown } from "./catalog/studio-pricing.ts";

test("Review receives the matched quote lines in order without calculating the estimated total", () => {
  const quote = {
    currency: "VND", estimatedTotal: 540,
    breakdown: { baseBlankPrice: 400, personalizationFee: 10, resizeFee: 0 },
    gemstones: [{ slotNumber: 1, price: 40, name: "Sapphire" }, { slotNumber: 2, price: 60, name: "Certified diamond" }],
    carePlan: { code: "POLISHING_3Y", fee: 30 },
  };
  const lines = studioPriceBreakdown(quote, "SoundWave", "Included");
  assert.deepEqual(lines, [
    { label: "Base ring", amount: 400 },
    { label: "Size adjustment", amount: 0, additional: true },
    { label: "Gemstone · Position 1", amount: 40, detail: "Sapphire" },
    { label: "Gemstone · Position 2", amount: 60, detail: "Certified diamond" },
    { label: "SoundWave", amount: 10, additional: true },
    { label: "Digital Memory", detail: "Included" },
    { label: "Polishing plan", amount: 30, additional: true },
  ]);
  assert.equal(quote.estimatedTotal, 540);
});

test("Review does not infer benefits or care from a quote that only includes the base ring", () => {
  const quote = { currency: "VND", estimatedTotal: 400, breakdown: { baseBlankPrice: 400, personalizationFee: 0, resizeFee: 0 } };
  assert.deepEqual(studioPriceBreakdown(quote, "No personalization").map(({ amount }) => amount), [400, 0, 0]);
});
