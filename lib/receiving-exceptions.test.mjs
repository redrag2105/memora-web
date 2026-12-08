import assert from "node:assert/strict";
import test from "node:test";
import { applyPlainOrderEvent, applyPersonalizedReceivingEvent, canUseReceivingQr, plainOrderStatus } from "./prototype/plain-order.ts";
import { ringBenefits, validBenefitSelections } from "./prototype/order-benefits.ts";
import { applyPersonalizedOrderEvent } from "./prototype/personalized-order.ts";

const at = "2026-12-03T02:00:00Z";
const d1 = "2026-12-05T03:00:00Z";
const late = "2026-12-05T13:00:00Z";
const day = "2026-12-06T04:00:00Z";
const ready = {
  fulfillment: { method: "DELIVERY", address: "Fixture address" },
  readyAt: at, quote: { id: "Q", total: 1000, issuedAt: at }, confirmation: { quoteId: "Q", at },
  payment: { quoteId: "Q", amount: 1000, method: "PAYOS", reference: "P", at },
};
const book = (date = "2026-12-06", id = "A", credential = "QR-1") => ({ type: "book-date", date, id, credential });
const appointment = { appointmentId: "A" };
const request = { type: "request-late-rebooking", ...appointment };
const assess = { type: "review-rebooking-fee", ...appointment, decision: "charge", reference: "FEE-1" };
const waive = { ...assess, decision: "waive" };
const accept = { type: "accept-rebooking-fee", ...appointment, feeReference: "FEE-1" };
const settle = { type: "settle-rebooking-fee", ...appointment, feeReference: "FEE-1", reference: "PAY-FEE", amount: 30000, method: "PAYOS" };
const finish = (credential) => ({ type: "record-handover", ...appointment, credential, reference: "PROOF" });

function published(agree) {
  let order = applyPlainOrderEvent(ready, book(), at);
  order = applyPlainOrderEvent(order, { type: "propose-delivery-window", ...appointment, from: "09:00", to: "11:00" }, d1);
  if (agree) order = applyPlainOrderEvent(order, { type: "respond-delivery-notice", ...appointment, notice: "window", choice: "available" }, d1);
  return applyPlainOrderEvent(order, { type: "record-delivery-publication", ...appointment, reference: "TRIP-1" }, d1);
}

test("late rebooking fee is separate from the quote and requires evidence, consent and exact PayOS settlement", () => {
  const scheduled = published(true);
  const nextDate = book("2026-12-08", "B", "QR-2");
  assert.equal(applyPlainOrderEvent(scheduled, request, d1), scheduled);
  assert.equal(applyPlainOrderEvent(scheduled, nextDate, late), scheduled);
  const requested = applyPlainOrderEvent(scheduled, request, late);
  assert.equal(plainOrderStatus(requested, late), "date-change-review");
  assert.equal(canUseReceivingQr(requested, at, day), false);
  let order = applyPlainOrderEvent(requested, assess, late);
  assert.equal(plainOrderStatus(order, late), "rebooking-fee");
  assert.equal(order.appointment.rebooking.review.amount, 30000);
  assert.equal(applyPlainOrderEvent(order, settle, late), order);
  order = applyPlainOrderEvent(order, accept, late);
  assert.equal(applyPlainOrderEvent(order, { ...settle, amount: 29999 }, late), order);
  assert.equal(applyPlainOrderEvent(order, { ...settle, method: "CASH" }, late), order);
  assert.equal(applyPlainOrderEvent(order, { ...settle, reference: "P" }, late), order);
  assert.equal(applyPlainOrderEvent(order, nextDate, late), order);
  order = applyPlainOrderEvent(order, settle, late);
  assert.equal(applyPlainOrderEvent(order, settle, late), order);
  const rebooked = applyPlainOrderEvent(order, nextDate, late);
  assert.equal(plainOrderStatus(rebooked, late), "receive-scheduled");
  assert.equal(rebooked.appointment.id, "B");
  assert.equal(rebooked.quote.total, 1000);
  assert.equal(rebooked.pastAppointments[0].rebooking.payment.amount, 30000);
  assert.equal(applyPlainOrderEvent(rebooked, settle, late), rebooked);
});

test("silence alone cannot result in a fee, while a timely D-1 change is free", () => {
  const requested = applyPlainOrderEvent(published(false), request, late);
  assert.equal(applyPlainOrderEvent(requested, assess, late), requested);
  const nextDate = book("2026-12-08", "B", "QR-2");
  const waived = applyPlainOrderEvent(requested, waive, late);
  assert.equal(applyPlainOrderEvent(waived, nextDate, late).appointment.id, "B");
  let order = applyPlainOrderEvent(ready, book(), at);
  order = applyPlainOrderEvent(order, { type: "propose-delivery-window", ...appointment, from: "09:00", to: "11:00" }, d1);
  order = applyPlainOrderEvent(order, { type: "respond-delivery-notice", ...appointment, notice: "window", choice: "change-date" }, d1);
  assert.equal(applyPlainOrderEvent(order, nextDate, late).appointment.id, "B");
});

test("verified QR recovery is single use and revokes old credentials for personalized delivery", () => {
  const initial = published(true);
  const personalized = { ...initial, quote: { version: 1, fulfillment: initial.fulfillment },
    productionLock: { quoteVersion: 1, ringVersions: { ring1: 1 } }, invoice: { issuedAt: at, quoteVersion: 1 }, payments: [] };
  const apply = (order, event, time = day) => applyPersonalizedReceivingEvent(order, event, time);
  const start = { type: "request-qr-recovery", ...appointment };
  const verify = { type: "verify-qr-recovery", ...appointment, requestedAt: day, reference: "CHECK-1" };
  const replace = { type: "rotate-receiving-qr", ...appointment, verificationReference: "CHECK-1", credential: "QR-NEW" };
  assert.equal(apply(personalized, verify), personalized);
  const pending = apply(personalized, start);
  assert.equal(apply(pending, replace), pending);
  const verified = apply(pending, verify);
  assert.equal(apply(verified, replace, "2026-12-06T04:10:00Z"), verified);
  assert.equal(apply(verified, { ...replace, credential: "QR-1" }), verified);
  const rotated = apply(verified, replace);
  assert.equal(rotated.appointment.credential, "QR-NEW");
  assert.equal(apply(rotated, replace), rotated);
  const later = "2026-12-06T04:15:00Z";
  const another = apply(rotated, start, later);
  assert.equal(apply(another, verify, later), another);
  assert.equal(apply(another, { ...verify, requestedAt: later }, later), another);
  const renewed = apply(pending, start, later);
  assert.equal(apply(renewed, verify, later), renewed);
  assert.equal(apply(rotated, { ...finish("QR-1"), ringItemIds: ["ring1"] }), rotated);
  const handedOver = apply(rotated, { ...finish("QR-NEW"), ringItemIds: ["ring1"] });
  assert.equal(handedOver.handover.reference, "PROOF");
  assert.equal(apply(handedOver, start), handedOver);
});

test("benefits follow each ring and only activate warranty after full handover", () => {
  const items = [{ id: "plain", personalization: "No personalization" }, { id: "personal", personalization: "SoundWave" }];
  const selected = {
    plain: { maintenancePlan: "LIFETIME_POLISHING", memoryEnabled: true },
    personal: { memoryEnabled: true },
  };
  assert.equal(validBenefitSelections(items, selected), false);
  assert.equal(validBenefitSelections(items, { personal: selected.personal }), true);
  assert.equal(validBenefitSelections(items, { missing: selected.personal }), false);
  const pending = ringBenefits(items, selected, undefined);
  assert.deepEqual(pending.map(({ kind, status }) => [kind, status]), [
    ["warranty", "awaiting-handover"], ["maintenance", "awaiting-handover"],
    ["warranty", "awaiting-handover"], ["memory", "awaiting-handover"],
  ]);
  const proof = { at: "2028-02-28T18:00:00Z", appointmentId: "A", reference: "PROOF", ringItemIds: ["plain", "personal"] };
  const active = ringBenefits(items, selected, proof);
  assert.equal(active[0].endsAt, "2029-02-27T18:00:00.000Z");
  assert.deepEqual(active.map(({ status }) => status), ["active", "pending-activation", "active", "pending-activation"]);
  assert.ok(ringBenefits(items, selected, { ...proof, ringItemIds: ["plain"] }).every(({ status }) => status === "awaiting-handover"));
  assert.ok(ringBenefits(items, selected, { ...proof, ringItemIds: undefined }).every(({ status }) => status === "awaiting-handover"));
  assert.equal(ringBenefits(items, undefined, proof).length, 2);
});

test("both quote paths snapshot the supplied ring selections", () => {
  const benefits = { ring1: { maintenancePlan: "LIFETIME_POLISHING" } };
  const plain = applyPlainOrderEvent({ fulfillment: ready.fulfillment },
    { type: "issue-quote", id: "Q1", total: 1000, benefits }, at);
  const draft = {
    p1Paid: 300, fulfillment: ready.fulfillment, lastQuoteVersion: 0,
    rings: [{ id: "ring1", current: { version: 1, state: "approved" } }],
  };
  const both = applyPersonalizedOrderEvent(draft, { type: "issue-quote", previousVersion: 0,
    ringVersions: { ring1: 1 }, total: 1000, benefits }, at);
  assert.deepEqual(plain.quote.benefits, benefits);
  assert.deepEqual(both.quote.benefits, benefits);
  benefits.ring1.maintenancePlan = undefined;
  assert.equal(both.quote.benefits.ring1.maintenancePlan, "LIFETIME_POLISHING");
  assert.equal(plain.quote.benefits.ring1.maintenancePlan, "LIFETIME_POLISHING");
});
