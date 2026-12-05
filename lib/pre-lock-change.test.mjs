import assert from "node:assert/strict";
import test from "node:test";
import { applyOrderChange, plainQuoteRings } from "./prototype/pre-lock-change.ts";
import { applyPlainOrderEvent, createPlainOrder, plainOrderStatus } from "./prototype/plain-order.ts";
import {
  applyPersonalizedOrderEvent, currentRingVersions, personalizedPaidCredit,
  readyForFinalQuote, secondPaymentDue,
} from "./prototype/personalized-order.ts";

const at = (minute) => `2026-12-02T03:${String(minute).padStart(2, "0")}:00Z`;
const pickup = { method: "PICKUP" };
const transform = { orbit: 0, scale: 1, rotate: 0 };
const items = [
  { id: "first", size: "7", personalization: "SoundWave", personalizationConfirmed: true, transform },
  { id: "second", size: "8", personalization: "No personalization", personalizationConfirmed: false, transform },
];
const total = 20_000_000;
const benefits = { first: { memoryEnabled: true } };
const estimate = { total, benefits, ringTotals: { first: total / 2, second: total / 2 } };
const base = { id: "order", items, total, createdAt: at(0), provisionalQuote: estimate };
const terms = { ringVersions: { first: 1, second: 1 }, total };
const personalized = {
  estimate: total, fulfillment: pickup, p1Paid: 6_000_000, lastQuoteVersion: 1, previousQuotes: [],
  rings: [
    { id: "first", package: "soundwave", previous: [], current: {
      version: 1, state: "approved", transform, soundWaveStartMs: 500,
      submittedAt: at(1), review: { decision: "approved", at: at(2) },
    } },
    { id: "second", package: "none", previous: [], current: { version: 1, state: "review-not-required", transform } },
  ],
  quote: { ...terms, benefits, version: 1, fulfillment: pickup, issuedAt: at(3) },
  confirmation: { quoteVersion: 1, confirmedAt: at(4), ringVersions: terms.ringVersions },
  payments: [{ id: "p2", amount: 8_000_000, quoteVersion: 1, outcome: "succeeded", at: at(5) }],
};
const request = (record, change, minute = 6, id = "cr") =>
  applyOrderChange(record, { type: "request-change", id, change }, at(minute));
const decide = (record, decision = "approved", minute = 7, id = "cr") =>
  applyOrderChange(record, { type: "review-change", id, decision, reason: "Atelier review complete." }, at(minute));

test("an unresolved request pauses stale quote actions and rejection restores the original agreement", () => {
  const original = { ...base, personalized };
  const pending = request(original, { kind: "receiving", fulfillment: { method: "DELIVERY", address: "  12 Nguyen Hue  " } });
  assert.notEqual(pending, original);
  assert.equal(pending.personalized.quote, personalized.quote);
  assert.equal(applyPersonalizedOrderEvent(pending.personalized, { type: "authorize-production", quoteVersion: 1 }, at(7)), pending.personalized);
  assert.equal(decide(pending, "approved", 7, "other"), pending);
  assert.equal(decide(pending, "approved", 4), pending);
  assert.equal(decide(pending, "rejected").personalized.quote, personalized.quote);
  const rejected = decide(pending, "rejected");
  assert.equal(rejected.personalized.confirmation, personalized.confirmation);
  assert.deepEqual(rejected.personalized.fulfillment, pickup);
  assert.equal(decide(rejected), rejected);
  assert.ok(applyPersonalizedOrderEvent(rejected.personalized, { type: "authorize-production", quoteVersion: 1 }, at(8)).productionLock);
});

test("a paid-care change versions the published quote and carries the successful installments forward", () => {
  const change = { kind: "care", ringId: "second", enabled: true };
  const approved = decide(request({ ...base, personalized }, change));
  const order = approved.personalized;
  assert.equal(order.quote, undefined);
  assert.equal(order.confirmation, undefined);
  assert.equal(order.previousQuotes[0].quote, personalized.quote);
  assert.equal(order.previousQuotes[0].confirmation, personalized.confirmation);
  assert.equal(approved.provisionalQuote, estimate);
  assert.equal(order.changeReview.benefits.second.maintenancePrice, 550_000);
  assert.equal(order.estimate, 20_550_000);
  assert.equal(personalizedPaidCredit(order), 14_000_000);
  assert.deepEqual(currentRingVersions(order), terms.ringVersions);
  assert.equal(applyPersonalizedOrderEvent(order, { type: "authorize-production", quoteVersion: 1 }, at(8)), order);
  const oldQuoteForm = {
    type: "issue-quote", previousVersion: 1, ringVersions: terms.ringVersions,
    total, benefits,
  };
  assert.equal(applyPersonalizedOrderEvent(order, oldQuoteForm, at(8)), order);
  const revised = applyPersonalizedOrderEvent(order, {
    ...oldQuoteForm, approvedChangeId: "cr", total: order.estimate, benefits: order.changeReview.benefits,
  }, at(8));
  assert.equal(revised.quote.version, 2);
  assert.equal(secondPaymentDue(revised), 385_000);
  assert.equal(applyPersonalizedOrderEvent(revised, { type: "confirm-quote", quoteVersion: 1 }, at(9)), revised);
  assert.equal(applyPersonalizedOrderEvent(revised, {
    type: "record-p2", id: "next", quoteVersion: 2, amount: 385_000, outcome: "succeeded",
  }, at(9)), revised);
});

test("only the resized ring gets a new version and a personalized ring must be reviewed again", () => {
  const original = { ...base, personalized };
  const approved = decide(request(original, { kind: "size", ringId: "first", size: "9" }));
  const order = approved.personalized;
  const [ring, other] = order.rings;
  assert.equal(approved.items[0].size, "9");
  assert.equal(approved.items[0].personalizationConfirmed, false);
  assert.equal(approved.items[1], items[1]);
  assert.equal(other, personalized.rings[1]);
  assert.equal(ring.current.version, 2);
  assert.equal(ring.current.size, "9");
  assert.equal(ring.current.state, "draft");
  assert.equal(ring.current.soundWaveStartMs, 500);
  assert.equal(ring.previous[0].state, "superseded");
  assert.equal(ring.previous[0].size, "7");
  assert.equal(ring.previous[0].review.decision, "approved");
  assert.equal(readyForFinalQuote(order), false);
  const none = decide(request(original, { kind: "size", ringId: "second", size: "9" })).personalized;
  assert.equal(none.rings[1].current.version, 2);
  assert.equal(readyForFinalQuote(none), true);
});

test("All-NONE replaces the confirmed quote only on approval and closes changes at Production Lock", () => {
  const first = applyPlainOrderEvent(createPlainOrder(pickup), { type: "issue-quote", id: "q1", total }, at(1));
  const plain = applyPlainOrderEvent(first, { type: "confirm-quote", quoteId: "q1" }, at(2));
  const record = { ...base, items: [items[1]], plain };
  const pending = request(record, { kind: "receiving", fulfillment: { method: "DELIVERY", address: "  12 Nguyen Hue  " } });
  assert.equal(plainOrderStatus(pending.plain), "order-change-review");
  assert.equal(applyPlainOrderEvent(pending.plain, { type: "start-production", quoteId: "q1" }, at(7)), pending.plain);
  const approved = decide(pending);
  assert.equal(approved.plain.confirmation, undefined);
  assert.equal(approved.plain.pastQuotes[0].id, "q1");
  assert.equal(approved.plain.pastQuotes[0].confirmedAt, at(2));
  assert.deepEqual(approved.plain.pastQuotes[0].fulfillment, pickup);
  assert.deepEqual(approved.plain.pastQuotes[0].rings, { second: { version: 1, size: "8" } });
  assert.deepEqual(approved.plain.fulfillment, { method: "DELIVERY", address: "12 Nguyen Hue" });
  assert.equal(applyPlainOrderEvent(approved.plain, { type: "issue-quote", id: "q1", total, approvedChangeId: "cr" }, at(8)), approved.plain);
  const nextQuote = { type: "issue-quote", id: "q2", total };
  assert.equal(applyPlainOrderEvent(approved.plain, nextQuote, at(8)), approved.plain);
  const issued = applyPlainOrderEvent(approved.plain, { ...nextQuote, approvedChangeId: "cr" }, at(8));
  const confirmed = applyPlainOrderEvent(issued, { type: "confirm-quote", quoteId: "q2" }, at(9));
  const authorized = applyPlainOrderEvent(confirmed, { type: "authorize-production", quoteId: "q2" }, at(10));
  const locked = { ...approved, plain: authorized };
  assert.equal(request(locked, { kind: "size", ringId: "second", size: "9" }, 11, "next"), locked);
  const started = applyPlainOrderEvent(authorized, { type: "start-production", quoteId: "q2" }, at(11));
  assert.equal(started.productionStartedAt, at(11));
});

test("only valid, changed terms can enter review, and approval before the first quote leaves version one available", () => {
  const record = { ...base, personalized };
  const invalid = [
    { kind: "size", ringId: "first", size: "7" },
    { kind: "size", ringId: "second", size: "16" },
    { kind: "size", ringId: "other", size: "9" },
    { kind: "receiving", fulfillment: { method: "DELIVERY", address: "  " } },
    { kind: "receiving", fulfillment: pickup },
    { kind: "memory", ringId: "second", enabled: true },
  ];
  for (const change of invalid) assert.equal(request(record, change), record);
  const initial = { ...base, personalized: { ...personalized, quote: undefined, confirmation: undefined, payments: [], lastQuoteVersion: 0 } };
  assert.equal(applyPersonalizedOrderEvent(initial.personalized, {
    type: "set-fulfillment", fulfillment: { method: "DELIVERY", address: "123 Nguyen Hue" },
  }, at(6)), initial.personalized);
  const pending = request(initial, { kind: "memory", ringId: "first", enabled: false });
  assert.equal(request(pending, { kind: "size", ringId: "first", size: "9" }, 7, "next"), pending);
  assert.equal(decide(pending).personalized.lastQuoteVersion, 0);
  assert.deepEqual(decide(pending).personalized.changeReview.benefits, {});
  const locked = { ...base, personalized: applyPersonalizedOrderEvent(personalized, { type: "authorize-production", quoteVersion: 1 }, at(6)) };
  assert.equal(request(locked, { kind: "size", ringId: "first", size: "9" }, 7), locked);
});

test("an All-NONE quote only snapshots the resized configuration after approval", () => {
  const initial = { ...base, items: [items[1]], plain: createPlainOrder(pickup) };
  const pending = request(initial, { kind: "size", ringId: "second", size: "9" });
  assert.deepEqual(plainQuoteRings(pending.items, pending.plain.changeReview), { second: { version: 1, size: "8" } });
  const approved = decide(pending);
  const rings = plainQuoteRings(approved.items, approved.plain.changeReview);
  const quoted = applyPlainOrderEvent(approved.plain, { type: "issue-quote", id: "q1", total, rings, approvedChangeId: "cr" }, at(8));
  assert.deepEqual(quoted.quote.rings, { second: { version: 2, size: "9" } });
  assert.deepEqual(quoted.quote.fulfillment, pickup);
});
