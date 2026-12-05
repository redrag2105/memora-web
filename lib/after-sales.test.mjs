import assert from "node:assert/strict";
import test from "node:test";
import { applyAfterSalesEvent, claimStatus, claimServiceDue } from "./prototype/after-sales.ts";

const received = "2026-12-01T03:00:00Z";
const now = "2026-12-02T03:00:00Z";
const credit = 12_000_000;
const sale = {
  id: "sale", source: "customer", items: [
    { id: "a", name: "Ring A", personalization: "No personalization" },
    { id: "b", name: "Ring B", personalization: "No personalization" },
  ],
  provisionalQuote: { total: credit, ringTotals: { a: 7_000_000, b: 5_000_000 }, benefits: {} },
  plain: { quote: { id: "quote", total: credit }, confirmation: { quoteId: "quote" },
    payment: { quoteId: "quote", amount: credit, method: "PAYOS", reference: "original-payment" },
    appointment: { id: "original", date: "2026-12-01", credential: "original-token" },
    handover: { reference: "sale-proof", appointmentId: "original", ringItemIds: ["a", "b"], at: received } },
};
const evidence = { id: "photo", name: "ring.png", type: "image/png", size: 114 };
const issue = { category: "DEFECT", description: "The setting is loose.", discoveredDate: "2026-12-01", evidence: [evidence] };
const submit = { type: "submit-claim", id: "claim", ringId: "a", proofReference: "sale-proof", issue };
const command = (state, action, at = now) => applyAfterSalesEvent(state, { claimId: "claim", ...action }, at);
const open = (order = sale, changes = {}, at = now) => command(order, { ...submit, ...changes }, at);
const current = (order) => order.afterSales.claims[0];
const review = (outcome, serviceScope = "OTHER") => ({ type: "resolve-claim", outcome, serviceScope, reason: "Inspection supports this path." });
const intake = { type: "record-intake", ringId: "a", reference: "store-intake" };
const quote = (id, total) => ({ type: "issue-service-quote", quoteId: id, amount: total, scope: "Inspect and secure the setting" });
const answer = (quoteId, accepted) => ({ type: "answer-service-quote", quoteId, accepted });
const payment = (quoteId, amount, reference, outcome = "succeeded") => ({ type: "pay-service", quoteId, amount, reference, outcome });

test("only a guest order with full handover can open a ring-specific claim", () => {
  const pending = { ...sale, plain: { ...sale.plain, handover: undefined } };
  assert.equal(open(pending), pending);
  const partial = { ...sale, plain: { ...sale.plain, handover: { ...sale.plain.handover, ringItemIds: ["a"] } } };
  assert.equal(open(partial), partial);
  const mock = { ...sale, source: "mock" };
  assert.equal(open(mock), mock);
  assert.equal(open(sale, { ringId: "missing" }), sale);
  assert.equal(open(sale, { proofReference: "other" }), sale);
  const order = open();
  assert.equal(claimStatus(current(order)), "Submitted");
  assert.equal(order.plain, sale.plain);
  assert.equal(current(order).ringId, "a");
  assert.equal(open(order, { id: "duplicate" }), order);
  assert.equal(open(order, { id: "separate", ringId: "b", issue: { ...issue, evidence: [] } }).afterSales.claims.length, 2);
});

test("evidence replies bind the current request and preserve the original submission", () => {
  const order = open();
  const asked = command(order, { type: "request-evidence", requestId: "e1", message: "Please photograph the underside." });
  assert.equal(claimStatus(current(asked)), "More information needed");
  assert.equal(command(asked, review("WARRANTY")), asked);
  assert.equal(command(asked, { type: "reply-evidence", requestId: "stale", note: "Here" }), asked);
  assert.equal(command(asked, { type: "reply-evidence", requestId: "e1", note: "", evidence: [evidence] }), asked);
  const answered = command(asked, { type: "reply-evidence", requestId: "e1", note: "The underside is also scratched.", evidence: [] });
  assert.equal(claimStatus(current(answered)), "Under review");
  assert.deepEqual(current(answered).issue, issue);
});

test("coverage is captured at submission and direct return stays limited to qualifying issues", () => {
  const within = open();
  const lateDecision = command(within, review("WARRANTY"), "2028-01-01T00:00:00Z");
  assert.equal(current(lateDecision).decision.outcome, "WARRANTY");
  const expired = open(sale, {}, "2028-01-01T00:00:00Z");
  assert.equal(command(expired, review("WARRANTY"), "2028-01-01T00:00:00Z"), expired);
  const care = open(sale, { issue: { ...issue, category: "CARE" } });
  assert.equal(command(care, review("RETURN")), care);
  assert.equal(command(care, review("MAINTENANCE")).afterSales.claims[0].decision.outcome, "MAINTENANCE");
});

test("paid service requires current acceptance and credit, carries forward prior settled payments and ignores failures", () => {
  const start = { type: "start-service", reference: "service" };
  const reviewed = command(open(), review("MAINTENANCE"));
  const held = command(reviewed, intake);
  const quoted = command(held, quote("q1", 300_000));
  assert.equal(command(quoted, start), quoted);
  assert.equal(command(quoted, payment("q1", 300_000, "early")), quoted);
  const accepted = command(quoted, answer("q1", true));
  const failure = command(accepted, payment("q1", 300_000, "failed", "failed"));
  assert.equal(claimServiceDue(current(failure)), 300_000);
  const paid = command(failure, payment("q1", 300_000, "paid"));
  const revised = command(paid, quote("q2", 500_000));
  assert.equal(command(revised, answer("q1", true)), revised);
  assert.equal(command(revised, payment("q2", 200_000, "early")), revised);
  const newAccepted = command(revised, answer("q2", true));
  assert.equal(claimServiceDue(current(newAccepted)), 200_000);
  assert.equal(command(newAccepted, payment("q2", 200_000, "paid")), newAccepted);
  assert.equal(command(newAccepted, payment("q2", 500_000, "wrong")), newAccepted);
  const newPaid = command(newAccepted, payment("q2", 200_000, "difference"));
  assert.equal(claimStatus(current(command(newPaid, start))), "Service in progress");
  assert.equal(newPaid.plain.payment, sale.plain.payment);
});

test("service closes only after QC and separate same-day handback of the claimed ring", () => {
  const held = command(command(open(), review("WARRANTY")), intake);
  const started = command(held, { type: "start-service", reference: "new-work" });
  const book = { type: "claim-receiving", event: { type: "book-date", id: "new-book", credential: "service-token", date: "2026-12-02" } };
  const collect = { type: "claim-receiving", event: {
    type: "record-handover", appointmentId: "new-book", reference: "service-proof", credential: "service-token", ringItemIds: ["a"],
  } };
  assert.equal(command(started, book), started);
  const passed = command(started, { type: "pass-service-qc", reference: "service-qc", workReference: "new-work" });
  const ready = command(passed, { type: "choose-handback", fulfillment: { method: "PICKUP" } });
  assert.equal(command(ready, { ...book, event: { ...book.event, credential: "original-token" } }), ready);
  const booked = command(ready, book);
  assert.equal(command(booked, { ...collect, event: { ...collect.event, ringItemIds: ["b"] } }), booked);
  assert.equal(command(booked, collect, "2026-12-03T03:00:00Z"), booked);
  const done = command(booked, collect);
  assert.equal(claimStatus(current(done)), "Closed");
  assert.deepEqual(current(done).receiving.handover.ringItemIds, ["a"]);
  assert.equal(done.plain.handover, sale.plain.handover);
  const followUp = open(done, { id: "follow-up", previousClaimId: "claim", issue: { ...issue, evidence: [] } });
  assert.equal(followUp.afterSales.claims[1].previousClaimId, "claim");
  assert.equal(followUp.afterSales.claims[0], current(done));
});

test("a direct return settles only the claimed ring after intake and disposition", () => {
  const approved = command(open(), review("RETURN"));
  const refund = { type: "record-claim-refund", reference: "refund", amount: 7_000_000, outcome: "succeeded" };
  const close = { type: "close-claim", reference: "closed" };
  assert.equal(command(approved, refund), approved);
  const returned = command(command(approved, intake), { type: "record-return-disposition", reference: "inspection-and-disposition" });
  assert.equal(command(returned, { ...refund, amount: credit }), returned);
  const pending = command(returned, { ...refund, outcome: "pending" });
  assert.equal(command(pending, { ...refund, reference: "duplicate-payout" }), pending);
  assert.equal(command(pending, close), pending);
  assert.equal(current(command(pending, refund)).refunds.at(-1).outcome, "succeeded");
  const failed = command(returned, { ...refund, reference: "failed-refund", outcome: "failed" });
  assert.equal(command(failed, close), failed);
  const refunded = command(failed, refund);
  const done = command(refunded, close);
  assert.equal(claimStatus(current(done)), "Closed");
  assert.equal(done.plain, sale.plain);
  assert.equal(done.items, sale.items);
  assert.equal(open(done, { id: "second-refund", issue: { ...issue, evidence: [] } }), done);
});

test("personalized orders share the claim gate and delivery respects the HCMC minimum date", () => {
  const version = 1;
  const personalized = { ...sale, plain: undefined, personalized: {
    quote: { version, total: credit }, invoice: { quoteVersion: version, total: credit, issuedAt: received },
    productionLock: { quoteVersion: version }, p1Paid: 3_600_000, payments: [{ amount: 4_800_000, outcome: "succeeded" }],
    finalPaymentAttempts: [{ amount: 3_600_000, outcome: "succeeded" }], handover: sale.plain.handover,
  }};
  const opened = open(personalized);
  const held = command(command(opened, review("WARRANTY")), intake);
  const started = command(held, { type: "start-service", reference: "service" });
  const passed = command(started, { type: "pass-service-qc", reference: "qc", workReference: "service" });
  const ready = command(passed, { type: "choose-handback", fulfillment: { method: "DELIVERY", address: "  15 Nguyen Hue  " } });
  const book = { type: "claim-receiving", event: { type: "book-date", id: "delivery", date: "2026-12-03", credential: "new" } };
  assert.equal(command(ready, book), ready);
  const booked = command(ready, { ...book, event: { ...book.event, date: "2026-12-04" } });
  assert.equal(current(booked).fulfillment.address, "15 Nguyen Hue");
  assert.equal(current(booked).receiving.appointment.date, "2026-12-04");
  assert.equal(booked.personalized, personalized.personalized);
});

test("declining a revised paid quote requires the prior service credit to be refunded before handback", () => {
  const held = command(command(open(), review("MAINTENANCE")), intake);
  const quoted = command(held, quote("q1", 300_000));
  const paid = command(command(quoted, answer("q1", true)), payment("q1", 300_000, "paid"));
  const declined = command(command(paid, quote("q2", 500_000)), answer("q2", false));
  const choose = { type: "choose-handback", fulfillment: { method: "PICKUP" } };
  assert.equal(command(declined, choose), declined);
  assert.equal(command(declined, { type: "start-service", reference: "work" }), declined);
  const refunded = command(declined, { type: "record-claim-refund", amount: 300_000, reference: "refund-paid", outcome: "succeeded" });
  assert.equal(command(refunded, choose).afterSales.claims[0].fulfillment.method, "PICKUP");
  assert.equal(refunded.plain.payment.amount, credit);
});

test("a failed warranty repair can move to return after seven days with exact customer consent and new receipt", () => {
  const late = "2026-12-16T03:00:00Z";
  const apply = (record, event) => command(record, event, late);
  const submitted = open(sale, {}, late);
  assert.equal(apply(submitted, review("RETURN")), submitted);
  const held = apply(apply(submitted, review("WARRANTY")), intake);
  const work = apply(held, { type: "start-service", reference: "work" });
  const blocked = apply(work, { type: "record-warranty-failure", workReference: "work", reference: "fail", reason: "The setting is beyond repair." });
  const offered = apply(blocked, { type: "offer-warranty-return", offerId: "offer", note: "Return for refund." });
  const approval = { type: "approve-warranty-return", offerId: "offer", reference: "approval" };
  assert.equal(apply(offered, approval), offered);
  assert.equal(apply(offered, { type: "answer-warranty-return", offerId: "old", accepted: true }), offered);
  const accepted = apply(offered, { type: "answer-warranty-return", offerId: "offer", accepted: true });
  const approved = apply(accepted, approval);
  const disposition = { type: "record-return-disposition", reference: "disposition" };
  assert.equal(apply(approved, disposition), approved);
  const returned = apply(approved, { type: "record-warranty-return-receipt", ringId: "a", reference: "new-receipt" });
  const approvedRefund = apply(returned, disposition);
  const refunded = apply(approvedRefund, { type: "record-claim-refund", amount: 7_000_000, reference: "refunded", outcome: "succeeded" });
  const closed = apply(refunded, { type: "close-claim", reference: "closed" });
  assert.equal(claimStatus(current(closed)), "Closed");
  assert.equal(current(closed).decision.outcome, "WARRANTY");
  assert.equal(closed.plain, sale.plain);
});

test("polishing requires exact activation and consumes two uses only after verified same-ring closure", () => {
  const plan = { maintenancePlan: "LIFETIME_POLISHING" };
  const planned = { ...sale, plain: { ...sale.plain, quote: { ...sale.plain.quote, benefits: { a: plan } } } };
  const polishing = { ...issue, category: "CARE", evidence: [] };
  let order = open(planned, { issue: polishing });
  order = command(command(order, review("MAINTENANCE", "STANDARD_POLISHING")), intake);
  assert.equal(command(order, quote("q1", 400_000)), order);
  assert.equal(command(order, { type: "start-service", reference: "work" }), order);
  assert.equal(command(order, { type: "activate-polishing", ringId: "b", reference: "activation" }), order);
  order = command(order, { type: "activate-polishing", ringId: "a", reference: "activation" });
  const resized = command(command(open(planned, { issue: polishing }), { type: "activate-polishing", ringId: "a", reference: "activation" }),
    review("MAINTENANCE"));
  const receivedForResize = command(resized, intake);
  assert.equal(command(receivedForResize, { type: "start-service", reference: "work" }), receivedForResize);
  assert.equal(current(command(receivedForResize, quote("paid-resize", 400_000))).quotes.length, 1);
  function finish(state, id) {
    const apply = (next, event) => command(next, { ...event, claimId: id });
    const started = apply(state, { type: "start-service", reference: "work-" + id });
    assert.ok(started.afterSales.claims.at(-1).work.polishingPeriod);
    const qc = apply(started, { type: "pass-service-qc", workReference: "work-" + id, reference: "qc-" + id });
    const ready = apply(qc, { type: "choose-handback", fulfillment: { method: "PICKUP" } });
    const booked = apply(ready, { type: "claim-receiving", event: { type: "book-date", id, credential: "qr-" + id, date: "2026-12-02" } });
    return apply(booked, { type: "claim-receiving", event: {
      type: "record-handover", appointmentId: id, credential: "qr-" + id, reference: "done-" + id, ringItemIds: ["a"],
    } });
  }
  order = finish(order, "claim");
  order = open(order, { id: "second", issue: polishing });
  order = command(command(order, { ...review("MAINTENANCE", "STANDARD_POLISHING"), claimId: "second" }), { ...intake, claimId: "second" });
  order = finish(order, "second");
  order = open(order, { id: "third", issue: polishing });
  order = command(command(order, { ...review("MAINTENANCE", "STANDARD_POLISHING"), claimId: "third" }), { ...intake, claimId: "third" });
  assert.equal(command(order, { type: "start-service", claimId: "third", reference: "third-attempt" }), order);
  assert.equal(command(order, { ...quote("q1", 400_000), claimId: "third" }).afterSales.claims.at(-1).quotes.length, 1);
});
