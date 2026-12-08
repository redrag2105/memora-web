import assert from "node:assert/strict";
import test from "node:test";
import {
  applyPersonalizedOrderEvent, createPersonalizedOrder, currentRingVersions, finalPaymentDue, secondPaymentDue,
} from "./prototype/personalized-order.ts";
import { applyPersonalizedReceivingEvent } from "./prototype/plain-order.ts";

const initialTransform = { orbit: 0.15, scale: 1, rotate: 0 };
const items = [
  { id: "fp", personalization: "FingerPrint", transform: initialTransform },
  { id: "sw", personalization: "SoundWave", transform: initialTransform },
  { id: "none", personalization: "No personalization", transform: initialTransform },
];
const at = "2026-12-01T03:00:00.000Z";
const apply = (order, event) => applyPersonalizedOrderEvent(order, event, at);
const start = (credit = 300, fulfillment = { method: "PICKUP" }) => createPersonalizedOrder(items.slice(0, 2), [], 1000, credit, fulfillment);
const submit = (order, ringId, version, soundWaveStartMs) => apply(order, { type: "submit-design", ringId, version,
  transform: initialTransform, soundWaveStartMs, soundWaveDurationMs: 6000 });
const review = (order, ringId, version, decision, reason) => apply(order, { type: "review-design", ringId, version, decision, reason });
const quote = (order, total) => apply(order, { type: "issue-quote", total,
  previousVersion: order.lastQuoteVersion, ringVersions: currentRingVersions(order) });
const confirm = (order, quoteVersion) => apply(order, { type: "confirm-quote", quoteVersion });
const payment = (order, id, amount, outcome, quoteVersion = 1) => apply(order, { type: "record-p2", id, amount, outcome, quoteVersion });

function approved(credit, fulfillment) {
  let order = start(credit, fulfillment);
  order = review(submit(order, "fp", 1), "fp", 1, "approved");
  return review(submit(order, "sw", 1, 1000), "sw", 1, "approved");
}

test("ring review is independent and a change request creates a controlled next version", () => {
  let order = start();
  assert.equal(review(order, "fp", 1, "approved"), order);
  order = review(submit(order, "fp", 1), "fp", 1, "approved");
  assert.equal(quote(order, 1000), order);
  assert.equal(submit(order, "sw", 1, 3001), order);
  order = submit(order, "sw", 1, 1500);
  assert.equal(review(order, "sw", 1, "changes-requested", " "), order);
  order = review(order, "sw", 1, "changes-requested", "Use a clearer part of the recording.");
  const sw = order.rings.find((ring) => ring.id === "sw");
  assert.equal(sw.current.version, 2);
  assert.equal(sw.current.state, "draft");
  assert.equal(sw.previous[0].review.reason, "Use a clearer part of the recording.");
  assert.equal(sw.previous[0].soundWaveStartMs, 1500);
  assert.equal(submit(order, "sw", 1, 2000), order);
  order = submit(order, "sw", 2, 2000);
  assert.equal(review(order, "sw", 1, "approved"), order);
  order = quote(review(order, "sw", 2, "approved"), 1000);
  assert.deepEqual(order.quote.ringVersions, { fp: 1, sw: 2 });
});

test("requote keeps payment credit and requires confirmation of the current version", () => {
  let order = quote(approved(), 1001);
  assert.equal(payment(order, "early", 401, "succeeded"), order);
  assert.equal(confirm(order, 2), order);
  order = confirm(order, 1);
  assert.equal(secondPaymentDue(order), 401);
  assert.equal(payment(order, "wrong", 400, "succeeded"), order);
  order = payment(order, "paid", 401, "succeeded");
  assert.equal(secondPaymentDue(order), 0);
  order = quote(order, 1200);
  assert.equal(order.confirmation, undefined);
  assert.equal(order.previousQuotes[0].confirmation.quoteVersion, 1);
  assert.equal(order.p1Paid, 300);
  assert.equal(secondPaymentDue(order), 139);
  assert.equal(confirm(order, 1), order);
  assert.equal(payment(order, "stale", 139, "succeeded"), order);
  order = confirm(order, 2);
  assert.equal(payment(order, "paid", 139, "succeeded", 2), order);
  order = payment(order, "difference", 139, "succeeded", 2);
  assert.equal(secondPaymentDue(order), 0);
  assert.equal(order.productionLock, undefined);
});

test("failed attempts stay retryable and production locks only after current confirmation and credit", () => {
  let order = confirm(quote(approved(), 1000), 1);
  const lock = { type: "authorize-production", quoteVersion: 1 };
  assert.equal(apply(order, lock), order);
  order = payment(order, "failed", 400, "failed");
  assert.equal(secondPaymentDue(order), 400);
  assert.equal(payment(order, "failed", 400, "succeeded"), order);
  order = payment(order, "retry", 400, "succeeded");
  assert.equal(order.payments.length, 2);
  order = apply(order, lock);
  assert.deepEqual(order.productionLock.ringVersions, { fp: 1, sw: 1 });
  assert.equal(quote(order, 1500), order);
  assert.equal(apply(order, { type: "start-production", quoteVersion: 2 }), order);
  order = apply(order, { type: "start-production", quoteVersion: 1 });
  assert.equal(order.productionStartedAt, at);
});

test("sufficient credit skips a zero transaction and approval does not select fulfillment for old orders", () => {
  let order = { ...approved(800), fulfillment: undefined };
  assert.equal(quote(order, 1000), order);
  assert.equal(apply(order, { type: "set-fulfillment", fulfillment: { method: "DELIVERY", address: " " } }), order);
  order = apply(order, { type: "set-fulfillment", fulfillment: { method: "PICKUP" } });
  order = confirm(quote(order, 1000), 1);
  assert.equal(secondPaymentDue(order), 0);
  assert.equal(payment(order, "zero", 0, "succeeded"), order);
  assert.equal(order.payments.length, 0);
  assert.ok(apply(order, { type: "authorize-production", quoteVersion: 1 }).productionLock);
});

test("a NONE ring skips review and an old quote action cannot overwrite new terms", () => {
  let order = createPersonalizedOrder([items[0], items[2]], [], 1000, 300, { method: "PICKUP" });
  assert.equal(submit(order, "none", 1), order);
  assert.equal(apply(order, { type: "submit-design", ringId: "fp", version: 1,
    transform: { ...initialTransform, orbit: Infinity } }), order);
  order = review(submit(order, "fp", 1), "fp", 1, "approved");
  assert.equal(apply(order, { type: "issue-quote", total: 1000, previousVersion: 0, ringVersions: { fp: 1, none: 2 } }), order);
  order = quote(order, 1000);
  assert.deepEqual(order.quote.ringVersions, { fp: 1, none: 1 });
  assert.equal(apply(order, { type: "issue-quote", total: 1100, previousVersion: 0, ringVersions: { fp: 1, none: 1 } }), order);
});

const check = (ringId, result, reference, version = 1) => ({ type: "record-final-qc", ringId, result, reference, version });
const p3 = (id, amount, outcome = "succeeded") => ({ type: "record-p3", quoteVersion: 1, method: "PAYOS", id, amount, outcome });

function production(method = "PICKUP", total = 1000, credit = 300) {
  const fulfillment = method === "DELIVERY" ? { method, address: "118 Le Loi" } : { method };
  let order = approved(credit, fulfillment);
  order = confirm(quote(order, total), 1);
  if (secondPaymentDue(order)) order = payment(order, "paid-2", secondPaymentDue(order), "succeeded");
  order = apply(order, { type: "authorize-production", quoteVersion: 1 });
  return apply(order, { type: "start-production", quoteVersion: 1 });
}

function finished(order) {
  return apply(apply(order, check("fp", "pass", "QC-1")), check("sw", "pass", "QC-2"));
}

test("only passing the latest inspection on every locked ring opens P3", () => {
  let order = production();
  assert.equal(apply(order, p3("early", 300)), order);
  assert.equal(apply(order, check("fp", "pass", "old", 2)), order);
  order = apply(order, check("fp", "pass", "QC-1"));
  order = apply(order, check("fp", "fail", "QC-2"));
  order = apply(order, check("sw", "pass", "QC-3"));
  assert.equal(order.readyAt, undefined);
  order = apply(order, check("fp", "pass", "QC-4"));
  assert.equal(order.readyAt, at);
  assert.equal(order.qualityChecks.length, 4);
  assert.equal(finalPaymentDue(order), 300);
  assert.equal(apply(order, check("sw", "fail", "QC-5")), order);
});

test("P3 charges only the balance through PayOS and creates one invoice even across retries", () => {
  let order = finished(production());
  assert.equal(apply(order, { ...p3("cash", 300), method: "CASH" }), order);
  assert.equal(apply(order, p3("paid-2", 300)), order);
  assert.equal(apply(order, { ...p3("stale", 300), quoteVersion: 2 }), order);
  assert.equal(apply(order, p3("bad-amount", 1000)), order);
  order = apply(order, p3("failed", 300, "failed"));
  assert.equal(finalPaymentDue(order), 300);
  assert.equal(order.invoice, undefined);
  order = apply(order, p3("retry", 300));
  assert.deepEqual(order.invoice, { quoteVersion: 1, total: 1000, issuedAt: at });
  assert.equal(finalPaymentDue(order), 0);
  assert.equal(apply(order, p3("duplicate", 300)), order);
  const zero = finished(production("PICKUP", 800, 900));
  assert.equal(zero.invoice.total, 800);
  assert.equal(zero.finalPaymentAttempts, undefined);
});

test("personalized pickup may book before P3 and only full handover with the active QR completes", () => {
  const first = { type: "book-date", id: "first", credential: "first-qr", date: "2026-12-01" };
  const applyReceiving = (order, event, time = at) => applyPersonalizedReceivingEvent(order, event, time);
  const handover = { type: "record-handover", appointmentId: "first", credential: "first-qr", reference: "proof", ringItemIds: ["fp", "sw"] };
  const initial = production();
  assert.equal(applyReceiving(initial, first), initial);
  let order = applyReceiving(finished(initial), first);
  assert.equal(order.appointment.id, "first");
  assert.equal(applyReceiving(order, handover), order);
  order = apply(order, p3("payment", 300));
  assert.equal(applyReceiving(order, { ...handover, ringItemIds: ["fp"] }), order);
  assert.equal(applyReceiving(order, handover, "2026-12-02T03:00:00Z"), order);
  const completed = applyReceiving(order, handover);
  assert.deepEqual(completed.handover.ringItemIds, ["fp", "sw"]);
  assert.equal(applyReceiving(completed, handover), completed);
});

test("personalized home delivery follows the HCMC calendar and replaces QR on rebooking", () => {
  const initial = production("DELIVERY");
  const qcAt = "2026-12-01T17:05:00Z";
  const ready = applyPersonalizedOrderEvent(applyPersonalizedOrderEvent(initial, check("fp", "pass", "Q1"), qcAt), check("sw", "pass", "Q2"), qcAt);
  const first = { type: "book-date", id: "a", credential: "qr-a", date: "2026-12-04" };
  const held = applyPersonalizedReceivingEvent(ready, first, qcAt);
  assert.ok(held.appointment.delivery.holdExpiresAt);
  const paid = applyPersonalizedOrderEvent(held, p3("paid", 300), qcAt);
  assert.equal(applyPersonalizedReceivingEvent(paid, { ...first, date: "2026-12-03" }, qcAt), paid);
  const moved = applyPersonalizedReceivingEvent(paid, { ...first, id: "b", credential: "qr-b", date: "2026-12-05" }, qcAt);
  const handoverAt = "2026-12-05T04:00:00Z";
  const finish = { type: "record-handover", appointmentId: "a", credential: "qr-a", reference: "proof", ringItemIds: ["fp", "sw"] };
  assert.equal(applyPersonalizedReceivingEvent(moved, finish, handoverAt), moved);
  assert.equal(applyPersonalizedReceivingEvent(moved, { ...finish, appointmentId: "b", credential: "qr-b" }, handoverAt).handover.reference, "proof");
});
