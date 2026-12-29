import assert from "node:assert/strict";
import test from "node:test";
import { accountDestination } from "./account-destination.ts";
import { readInitialDeposit } from "./orders/initial-deposit.ts";

const id = "1f327d3a-d942-4e08-9404-a1f46478a740";
const time = "2026-12-28T12:00:00Z";
const now = Date.parse(time);
const payment = { stage: "DEPOSIT_P1", amountDue: 2_750_000, orderTotal: 5_600_000, currency: "VND", paidAmount: 0, canPay: true };
const attempt = (status, paymentStage = "DEPOSIT_P1") => ({ status, paymentStage, transactionType: "PAYMENT" });
const ready = (value) => ({ state: "ready", value });
const view = (next = payment, attempts = []) => ({ order: { id, status: "AWAITING_P1", productTotal: 5_500_000, fulfillmentMode: "DELIVERY", estimatedDeliveryFee: 100_000 }, nextPayment: ready(next), payments: ready(attempts) });

test("the first deposit uses the exact owned order and the recorded payable terms", () => {
  assert.deepEqual(readInitialDeposit(view(), id, now), { state: "payable", due: 2_750_000, productTotal: 5_500_000, pickup: false, estimatedDeliveryFee: 100_000 });
  assert.throws(() => readInitialDeposit(view(), "wrong order", now), /do not match/);
  for (const status of ["AWAITING_P2", "AWAITING_P3", "CANCELLED", "COMPLETED", "DESIGN_IN_PROGRESS"]) {
    assert.equal(readInitialDeposit({ ...view(), order: { id, status } }, id, now), null);
  }
  assert.equal(readInitialDeposit(view({ ...payment, stage: "MILESTONE_P2" }), id, now), null);
  assert.equal(readInitialDeposit(view(payment, [attempt("SUCCEEDED", "P1")]), id, now), null);
});

test("pending, expired and unsuccessful attempts each have separate outcomes", () => {
  assert.deepEqual(readInitialDeposit(view({ ...payment, pendingAttempt: {} }), id, now), { state: "pending" });
  assert.deepEqual(readInitialDeposit(view(payment, [attempt("PENDING")]), id, now), { state: "pending" });
  assert.deepEqual(readInitialDeposit(view({ ...payment, pendingAttempt: { expiresAt: time } }), id, now), { state: "expired" });
  assert.deepEqual(readInitialDeposit(view({ ...payment, expiresAt: time }), id, now), { state: "expired" });
  assert.deepEqual(readInitialDeposit(view(payment, [attempt("FAILED")]), id, now), { state: "failed", due: 2_750_000, productTotal: 5_500_000, pickup: false, estimatedDeliveryFee: 100_000 });
  assert.deepEqual(readInitialDeposit(view({ ...payment, canPay: false }, [attempt("FAILED")]), id, now), { state: "check" });
});

test("missing payment evidence and conflicting payable terms fail closed", () => {
  assert.deepEqual(readInitialDeposit({ ...view(), payments: { state: "unavailable" } }, id, now), { state: "check" });
  for (const patch of [{ currency: "USD" }, { amountDue: 2_800_000 }, { amountDue: 2_749_999 }, { amountDue: 0 }, { paidAmount: 1 }, { amountDue: 6_000_000 }]) {
    assert.deepEqual(readInitialDeposit(view({ ...payment, ...patch }), id, now), { state: "check" });
  }
  assert.deepEqual(readInitialDeposit(view(payment, [attempt("UNKNOWN")]), id, now), { state: "check" });
});

test("sign-in returns to the intended shopping workspace tab", () => {
  assert.equal(accountDestination("/cart?tab=deposit"), "/cart?tab=deposit");
  assert.equal(accountDestination("/cart?tab=designs"), "/cart?tab=designs");
  assert.equal(accountDestination("/cart?tab=deposit&tab=designs"), undefined);
  assert.equal(accountDestination("/cart?tab=unknown"), undefined);
});
