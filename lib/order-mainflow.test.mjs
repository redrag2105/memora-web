import { folioDocumentRows } from "./ui/folio-document.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { matchesOrderCharge, engravingNames, hasFingerprint, productDeposit, canOfferPayment, fingerprintSubmitted } from "./orders/mainflow.ts";

test("Text and SoundWave stay locked in all eight combinations, only real fingerprints need placement", () => {
  const combinations = ["NONE", "TEXT", "SOUNDWAVE", "SOUNDWAVE_TEXT", "FINGERPRINT", "FINGERPRINT_TEXT",
    "FINGERPRINT_SOUNDWAVE", "FINGERPRINT_SOUNDWAVE_TEXT"];
  assert.deepEqual(Object.keys(engravingNames).sort(), combinations.slice().sort());
  combinations.forEach((key, index) => assert.equal(hasFingerprint(key), index >= 4));
  assert.equal(fingerprintSubmitted("DRAFT"), false);
  assert.equal(fingerprintSubmitted("SUBMITTED"), true);
});

test("deposit rounds up once on net products and balance is only available after QC", () => {
  assert.equal(productDeposit(21_700_001), 10_850_001);
  assert.equal(productDeposit(1 + 1), 1);
  for (const invalid of [-1, 12.3, NaN, Infinity]) assert.throws(() => productDeposit(invalid));
  for (const state of ["AWAITING_P1", "AWAITING_P2", "IN_PRODUCTION", "READY_FOR_HANDOVER", "COMPLETED"]) {
    assert.equal(canOfferPayment(state, "DEPOSIT_P1"), state === "AWAITING_P1");
    assert.equal(canOfferPayment(state, "MILESTONE_P2"), false);
    assert.equal(canOfferPayment(state, "FULL_PAYMENT"), false);
    assert.equal(canOfferPayment(state, "FINAL_P3"), state === "READY_FOR_HANDOVER");
  }
});

test("fees never inflate the deposit and cannot be collected twice", () => {
  const payment = { stage: "DEPOSIT_P1", currency: "VND", orderTotal: 21_750_001, amountDue: 10_850_001, paidAmount: 0 };
  assert.equal(matchesOrderCharge("AWAITING_P1", 21_700_001, payment), true);
  assert.equal(matchesOrderCharge("AWAITING_P1", 21_700_001, { ...payment, amountDue: 10_875_001 }), false);
  assert.equal(matchesOrderCharge("AWAITING_P1", undefined, payment), false);
  const balance = { ...payment, stage: "FINAL_P3", paidAmount: payment.amountDue, amountDue: 10_900_000 };
  assert.equal(matchesOrderCharge("IN_PRODUCTION", 21_700_001, balance), false);
  assert.equal(matchesOrderCharge("READY_FOR_HANDOVER", 21_700_001, balance), true);
  assert.equal(matchesOrderCharge("READY_FOR_HANDOVER", 21_700_001, { ...balance, paidAmount: balance.orderTotal }), false);
});

test("deposit summaries separate the fee from today's payment and never assume free delivery", () => {
  const summary = { kind: "placed-order", orderReference: "A", productTotal: 7_250_001, amountDue: 3_625_001, pickup: false };
  const rows = (options) => folioDocumentRows({ ...summary, ...options });
  assert.deepEqual(rows({ estimatedDeliveryFee: 50_000 }).map(line => line.amount), [7_250_001, 3_625_001, 50_000, 3_675_000]);
  assert.deepEqual(rows({ pickup: true, estimatedDeliveryFee: 50_000 }).map(line => line.amount), [7_250_001, 3_625_001, 0, 3_625_000]);
  assert.equal(rows({})[2].amount, null);
  assert.match(rows({})[3].label, /before delivery fee/);
  assert.equal(rows({ amountDue: null }).length, 1);
});
