import assert from "node:assert/strict";
import test from "node:test";
import { belongsInOrders, depositCartHref, productDeposit } from "./orders/mainflow.ts";
import { designProgressList, matchProgress, effectiveProgress, decisionFor, validResult } from "./catalog/design-progress.ts";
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

test("Only confirmed purchases reach the order list, search and detail", () => {
  const orders = [
    { status: "AWAITING_P1" }, { status: "CANCELLED" }, { status: "READY_FOR_PICKUP", depositVerified: false },
    { status: "AWAITING_P3" }, { status: "COMPLETED" }, { status: "CANCELLED", depositVerified: true },
  ];
  assert.deepEqual(orders.filter(belongsInOrders), orders.slice(3));
  assert.equal(depositCartHref(true,"id"), "/cart?tab=deposit&view=guest&checkout=id");
  assert.equal(depositCartHref(false), "/cart?tab=deposit");
});

test("Never offer another deposit after confirmation or while one is pending", () => {
  const order = { id: "one", status: "AWAITING_P1", productTotal: 10001 };
  const nextPayment = { state:"ready", value: { stage:"DEPOSIT_P1", currency:"VND", amountDue:5001, paidAmount:0, orderTotal:60001, canPay:true } };
  const read = (status, extra) => readInitialDeposit({ order:{...order,...extra}, nextPayment,
    payments:{state:"ready",value:[{paymentStage:"DEPOSIT_P1",transactionType:"PAYMENT",status}]} }, order.id, Date.now());
  assert.equal(read("PENDING").state, "pending");
  assert.equal(read("FAILED").due, productDeposit(order.productTotal));
  assert.equal(read("SUCCEEDED"), null);
  assert.equal(read("FAILED", { depositVerified:true }), null);
  assert.equal(read("FAILED", { status:"AWAITING_P3" }), null);
});

const prepared = { designKey:"custom", revision:"v1", updatedAt:1, stage:"ready" };
const checking = { ...prepared, stage:"checking", requestId:"r1", requestRevision:"locked" };
const quote = { ...checking, stage:"quoted", quoteId:"q", quoteVersion:1, amount:10001, expiresAt:"2099-01-01T00:00:00Z" };
const accepted = { ...quote, stage:"accepted", checkoutRings:["9b910858-2a40-49bc-947e-8e717a353ddd"] };

test("Custom state is bound to a unique revision and account, never inherited by Guest", () => {
  const list = designProgressList.parse({ owner:"person", items:[quote] });
  assert.deepEqual(matchProgress(list,"person","custom",1), quote);
  assert.equal(matchProgress(list,"guest","custom",1), undefined);
  assert.equal(matchProgress(list,"person","custom",2), undefined);
  assert.equal(matchProgress({...list,items:[quote,quote]},"person","custom",1), undefined);
  assert.throws(()=>designProgressList.parse({owner:"person",items:[{...accepted, checkoutRings:[...accepted.checkoutRings,...accepted.checkoutRings]}]}));
});

test("Request locks the design, only the matching live quote can open checkout", () => {
  const now = Date.now();
  assert.equal(decisionFor(prepared,"request","",now).revision,"v1");
  assert.ok(validResult(prepared,checking,"request"));
  assert.equal(decisionFor(checking,"request","",now),undefined);
  assert.equal(decisionFor({...checking,stage:"clarify"},"reply"," ",now),undefined);
  assert.equal(decisionFor(quote,"accept","",now).quoteVersion,1);
  assert.ok(validResult(quote,accepted,"accept"));
  for(const mismatch of [{revision:"new"},{amount:1},{requestRevision:"another"},{quoteVersion:2}])
    assert.equal(validResult(quote,{...accepted,...mismatch},"accept"),false);
  assert.ok(validResult(quote,{...checking,stage:"declined"},"decline"));
  const expiry = Date.parse(quote.expiresAt);
  assert.equal(effectiveProgress(quote,expiry).stage,"expired");
  assert.equal(decisionFor(quote,"accept","",expiry),undefined);
  assert.equal(decisionFor(quote,"renew","",expiry).requestRevision,"locked");
});
