import assert from "node:assert/strict";
import test from "node:test";
import { applyPlainOrderEvent, canUseReceivingQr, createPlainOrder, plainOrderStatus } from "./prototype/plain-order.ts";
import { canRequestOrderChange } from "./prototype/pre-lock-change.ts";

const at = (minute) => `2026-12-02T03:${String(minute).padStart(2, "0")}:00Z`;
const apply = (order, event, minute = 10) => applyPlainOrderEvent(order, event, at(minute));
const quote = { type: "issue-quote", id: "q1", total: 8_900_000 };
const confirm = { type: "confirm-quote", quoteId: "q1" };
const authorize = { type: "authorize-production", quoteId: "q1" };
const start = { type: "start-production", quoteId: "q1" };
const qc = { type: "record-final-qc" };
const settle = { type: "settle-final", quoteId: "q1", reference: "pay-1", amount: quote.total, method: "PAYOS" };
const book = { type: "book-date", id: "book-1", date: "2026-12-02", credential: "secret" };
const handover = { type: "record-handover", appointmentId: book.id, credential: book.credential, reference: "proof" };
const create = () => createPlainOrder({ method: "PICKUP" });
const confirmed = () => apply(apply(create(), quote, 1), confirm, 2);
const locked = () => apply(confirmed(), authorize, 3);
const started = () => apply(locked(), start, 4);
const ready = () => apply(started(), qc, 5);
const request = (id = "request-1", lockQuoteId = "q1") => ({
  type: "request-cancellation", id, lockQuoteId, reason: "Change of plans",
});
const approve = { type: "review-cancellation", requestId: "request-1", decision: "approved", reason: "Review complete.", stage: "in-production" };
const decline = { ...approve, decision: "declined", reason: "The order can still be collected." };
const close = { type: "close-cancellation", requestId: "request-1", evidence: "settlement-1" };

test("authorization creates a separate immutable lock and closes the pre-lock change path", () => {
  const order = confirmed();
  assert.equal(apply(order, start), order);
  const authorized = apply(order, authorize);
  assert.deepEqual(authorized.productionLock, { quoteId: "q1", at: at(10) });
  assert.equal(plainOrderStatus(authorized), "production-authorized");
  assert.equal(canRequestOrderChange({ plain: authorized }), false);
  assert.equal(apply(authorized, authorize), authorized);
  assert.equal(apply(authorized, start, 9), authorized);
  assert.equal(apply(authorized, start, 11).productionLock, authorized.productionLock);
});

test("pre-lock cancellation is free even after confirmation and retains quote and change history", () => {
  const before = confirmed();
  const order = { ...before, changeReview: { requests: [{ id: "change-1" }] } };
  const cmd = { ...request(), lockQuoteId: undefined, reason: undefined };
  const cancelled = apply(order, cmd);
  assert.equal(plainOrderStatus(cancelled), "cancelled");
  assert.equal(cancelled.cancellations[0].decision.deduction, 0);
  assert.equal(cancelled.cancellations[0].decision.refund, 0);
  assert.equal(cancelled.quote, before.quote);
  assert.equal(cancelled.confirmation, before.confirmation);
  assert.equal(cancelled.changeReview, order.changeReview);
  assert.equal(canRequestOrderChange({ plain: cancelled }), false);
  for (const event of [cmd, authorize, quote, confirm, settle, book]) assert.equal(apply(cancelled, event, 11), cancelled);
  assert.equal(apply(order, cmd, 1), order);
});

test("a post-lock request needs the current lock and a reason, and decline preserves the order", () => {
  const authorized = locked();
  assert.equal(apply(authorized, { ...request(), lockQuoteId: undefined }), authorized);
  assert.equal(apply(authorized, { ...request(), reason: "  " }), authorized);
  const pending = apply(authorized, request());
  assert.equal(plainOrderStatus(pending), "cancellation-review");
  assert.equal(apply(pending, request("new")), pending);
  assert.equal(apply(pending, { ...approve, requestId: "stale" }), pending);
  assert.equal(apply(pending, { ...decline, reason: "" }), pending);
  const progressed = apply(pending, start, 11);
  const declined = apply(progressed, decline, 12);
  assert.equal(plainOrderStatus(declined), "production");
  assert.equal(declined.productionLock, authorized.productionLock);
  assert.equal(declined.cancellations[0].decision.reason, decline.reason);
  assert.equal(apply(declined, request(), 13), declined);
  assert.equal(apply(declined, request("new"), 13).cancellations.length, 2);
  assert.equal(apply(declined, qc, 13).readyAt, at(13));
});

test("approval with zero credit places a production hold and closes without any charge", () => {
  const order = started();
  const pending = apply(order, request());
  assert.equal(apply(pending, { ...approve, stage: "authorized" }, 11), pending);
  const approved = apply(pending, approve, 11);
  assert.equal(plainOrderStatus(approved), "cancellation-processing");
  assert.equal(approved.productionLock, order.productionLock);
  assert.equal(approved.productionStartedAt, order.productionStartedAt);
  assert.deepEqual(
    [approved.cancellations[0].decision.stage, approved.cancellations[0].decision.deduction, approved.cancellations[0].decision.refund],
    ["in-production", 0, 0],
  );
  assert.equal(apply(approved, qc, 12), approved);
  assert.equal(apply(approved, { ...close, evidence: "" }, 12), approved);
  assert.equal(apply(approved, { ...close, refund: { reference: "unexpected", amount: 1 } }, 12), approved);
  const cancelled = apply(approved, close, 12);
  assert.equal(plainOrderStatus(cancelled), "cancelled");
  assert.equal(cancelled.cancellations[0].closure.evidence, close.evidence);
  assert.equal(apply(cancelled, close, 13), cancelled);
});

test("paid ready orders require terms, revoke booking on approval and require exact refund evidence", () => {
  const paid = apply(apply(ready(), book, 6), settle, 7);
  assert.equal(canUseReceivingQr(paid, paid.payment.at, at(10)), true);
  const pending = apply(paid, request());
  assert.equal(apply(pending, approve, 11), pending);
  const terms = { stageFee: 900_000, paymentReference: "pay-1" };
  const decisionEvent = { ...approve, stage: "ready-for-handover", appointmentId: book.id, terms };
  assert.equal(apply(pending, { ...decisionEvent, appointmentId: "other" }, 11), pending);
  assert.equal(apply(pending, { ...decisionEvent, terms: { ...terms, paymentReference: "stale" } }, 11), pending);
  const reviewed = apply(pending, decisionEvent, 11);
  const decision = reviewed.cancellations[0].decision;
  assert.equal(decision.refund, 8_000_000);
  assert.equal(decision.deduction, 900_000);
  assert.equal(reviewed.payment, paid.payment);
  assert.equal(reviewed.appointment, undefined);
  assert.equal(reviewed.pastAppointments.at(-1), paid.appointment);
  assert.equal(canUseReceivingQr(reviewed, reviewed.payment.at, at(11)), false);
  assert.equal(apply(reviewed, handover, 12), reviewed);
  assert.equal(apply(reviewed, close, 12), reviewed);
  assert.equal(apply(reviewed, { ...close, refund: { reference: "pay-1", amount: decision.refund } }, 12), reviewed);
  assert.equal(apply(reviewed, { ...close, refund: { reference: "refund", amount: 1 } }, 12), reviewed);
  assert.equal(plainOrderStatus(apply(reviewed, { ...close, refund: { reference: "refund", amount: decision.refund } }, 12)), "cancelled");
  const capped = apply(pending, { ...decisionEvent, terms: { ...terms, stageFee: quote.total + 10 } }, 11);
  assert.equal(capped.cancellations[0].decision.deduction, quote.total);
  assert.equal(capped.cancellations[0].decision.refund, 0);
});

test("handover wins over an undecided request, while local cash needs reconciliation", () => {
  const booked = apply(ready(), book, 6);
  const cash = apply(booked, { ...settle, method: "CASH" }, 7);
  const pending = apply(cash, request());
  assert.equal(apply(pending, { ...approve, stage: "ready-for-handover", appointmentId: book.id,
    terms: { stageFee: 0, paymentReference: "pay-1" } }, 11), pending);
  const completed = apply(pending, handover, 11);
  assert.equal(plainOrderStatus(completed), "completed");
  assert.equal(apply(completed, decline, 12), completed);
  assert.equal(apply(completed, request("second"), 12), completed);
  const legacy = { ...started(), productionLock: undefined };
  assert.equal(plainOrderStatus(apply(legacy, request())), "cancellation-review");
});
