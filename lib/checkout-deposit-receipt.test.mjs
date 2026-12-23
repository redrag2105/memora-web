import assert from "node:assert/strict";
import { test } from "node:test";
import { readCheckoutDepositReceipt } from "./catalog/checkout-deposit-receipt.ts";

const orderId = "b0000000-0000-4000-8000-000000000001";
const attemptId = "b0000000-0000-4000-8000-000000000002";
const other = "b0000000-0000-4000-8000-000000000003";
const context = { scope: "guest", orderId, attemptId, orderReference: "QA-ORDER", deposit: 2_250_000 };
const value = {
  receiptNo: "QA-RECEIPT", amount: 2_250_000, currency: "VND", paymentMethod: "PAYOS",
  completedAt: "2026-12-22T12:00:00Z", issuedAt: "2026-12-22T12:01:00Z",
};

test("the checkout receipt needs an issued document for the exact guest order, payment and amount", () => {
  const payload = { orderId, paymentId: attemptId, receipt: { state: "ready", value } };
  assert.equal(readCheckoutDepositReceipt(payload, context)?.receiptNo, value.receiptNo);
  assert.equal(readCheckoutDepositReceipt({ ...payload, orderId: other }, context), undefined);
  assert.equal(readCheckoutDepositReceipt({ ...payload, paymentId: other }, context), undefined);
  assert.equal(readCheckoutDepositReceipt({ ...payload, receipt: { state: "not-issued" } }, context), undefined);
  assert.equal(readCheckoutDepositReceipt(payload, { ...context, deposit: 2_240_000 }), undefined);
});

test("the account checkout receipt has the recorded order reference, currency and P1 stage", () => {
  const receipt = { ...value, orderNo: context.orderReference, paymentStage: "DEPOSIT_P1" };
  const owner = { ...context, scope: "account" };
  assert.equal(readCheckoutDepositReceipt({ receipt }, owner)?.receiptNo, value.receiptNo);
  for (const invalid of [{ orderNo: "OTHER" }, { currency: "USD" }, { paymentStage: "FINAL_P3" }]) {
    assert.equal(readCheckoutDepositReceipt({ receipt: { ...receipt, ...invalid } }, owner), undefined);
  }
});
