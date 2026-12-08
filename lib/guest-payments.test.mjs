import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { GET } from "../app/api/guest/orders/route.ts";
import { readGuestPayment, readGuestPaymentHistory, readGuestReceipt } from "./guest-payments.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";

const orderId = "a6bc1b1d-1883-4418-88d2-dc1ebcd205c0";
const attemptId = "c83f89ea-29e8-4014-8a84-864a200617de";
const anotherId = "97383171-fbcc-45ad-b931-39e0c2542755";
const time = "2026-12-05T07:30:00Z";
const payment = {
  id: attemptId, orderId, paymentStage: "FULL_PAYMENT", transactionType: "PAYMENT",
  status: "PENDING", amount: 1500000, currency: "VND", requestedAt: time, paymentMethod: "PAYOS",
  providerReference: "private ref", failureReason: "private error",
};
const display = { id: attemptId, paymentStage: "FULL_PAYMENT", status: "PENDING", amount: 1500000, currency: "VND", requestedAt: time, paymentMethod: "PAYOS" };
const envelope = (data) => ({ statusCode: 200, data });
const summary = {
  receiptNo: "MEM-RC-239", issuedAt: time, amount: display.amount, currency: display.currency,
  paymentMethod: "PAYOS", completedAt: time,
};
const receipt = {
  ...summary, orderId, transactionId: attemptId, orderNo: "MEM-239", paymentStage: "FULL_PAYMENT",
  recipientName: "Private buyer", downloadUrl: "https://api.example.test/private.pdf", providerReference: "private ref",
};

test("guest payment history exposes only distinct exact-order sale payment attempts", () => {
  const history = (payments) => envelope({ orderId, payments, totalPaidAmount: 9999999 });
  assert.deepEqual(readGuestPaymentHistory(history(undefined), orderId), []);
  assert.deepEqual(readGuestPaymentHistory(history([
    payment, { ...payment, id: anotherId, paymentStage: "SERVICE_FEE" },
    { ...payment, id: orderId, transactionType: "REFUND" },
  ]), orderId), [display]);
  const stages = ["DEPOSIT_P1", "FINAL_P3", "MILESTONE_P2"];
  assert.deepEqual(stages.map((paymentStage) => readGuestPayment(envelope({ ...payment, paymentStage }), orderId, attemptId)?.paymentStage),
    ["DEPOSIT_P1", "FINAL_P3", undefined]);
  assert.throws(() => readGuestPaymentHistory(history([payment, payment]), orderId), /Unexpected payment history/);
  assert.throws(() => readGuestPaymentHistory(history([{ ...payment, orderId: anotherId }]), orderId), /Unexpected payment history/);
  assert.throws(() => readGuestPaymentHistory(envelope({ orderId: anotherId }), orderId), /Unexpected payment history/);
});

test("a payment status refresh binds the returned order, transaction and transaction scope", () => {
  assert.deepEqual(readGuestPayment(envelope({ ...payment, status: "FAILED", failedAt: time }), orderId, attemptId),
    { ...display, status: "FAILED", failedAt: time });
  for (const changes of [{ id: anotherId }, { orderId: anotherId }, { transactionType: "REFUND" }, { paymentStage: "SERVICE_FEE" }]) {
    assert.equal(readGuestPayment(envelope({ ...payment, ...changes }), orderId, attemptId), null);
  }
});

test("guest receipts must match the sale order and successful attempt and expose only summary fields", () => {
  const order = { id: orderId, orderNo: receipt.orderNo };
  const succeeded = { ...display, status: "SUCCEEDED" };
  assert.deepEqual(readGuestReceipt(envelope(receipt), order, succeeded), summary);
  for (const changes of [
    { orderId: anotherId }, { transactionId: anotherId }, { orderNo: "MEM-240" }, { paymentStage: "FINAL_P3" }, { paymentStage: "SERVICE_FEE" },
    { amount: 0 }, { amount: 20000 }, { currency: "USD" }, { paymentMethod: "OTHER" },
  ]) {
    assert.throws(() => readGuestReceipt(envelope({ ...receipt, ...changes }), order, succeeded), /Unexpected guest payment receipt/);
  }
  assert.throws(() => readGuestReceipt(envelope(receipt), order, display), /Unexpected guest payment receipt/);
});

test("guest payment routes are opt-in reads isolated to a verified All-NONE order", async (t) => {
  const origin = "https://shop.example.test";
  const baseUrl = "https://api.example.test/api/v1";
  const secret = randomBytes(32);
  const token = "ga_" + randomBytes(32).toString("base64url");
  const cookie = guestOrderCookie({ kind: "access", credential: token, expiresAt: Date.now() + 300000 }, secret, true).split(";")[0];
  const env = {
    MEMORA_PRODUCTION: "true", MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_API_BASE_URL: baseUrl,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true", MEMORA_GUEST_ORDER_PAYMENTS: "true",
  };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const order = {
    id: orderId, orderNo: "MEM-239", status: "READY_FOR_HANDOVER", createdAt: time, updatedAt: time,
    items: [{ id: anotherId, itemNo: 1, templateName: "Aurelia", currentVersionId: anotherId, versionNo: 1, personalizationPackage: "NONE" }],
  };
  const calls = [];
  let denied = false;
  let stage = "FULL_PAYMENT";
  let status = "PENDING";
  let receiptStatus = 200;
  let loseAccessAfterReceipt = false;
  const path = "/orders/" + orderId;
  const paymentPath = path + "/payments/" + attemptId;
  const receiptPath = paymentPath + "/receipt";
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.ok(url.startsWith(baseUrl));
    assert.equal(init.method ?? "GET", "GET");
    assert.deepEqual([...new Headers(init.headers)], [["accept", "application/json"], ["x-guest-access", token]]);
    const upstream = url.slice(baseUrl.length);
    calls.push(upstream);
    if (upstream === path) return denied ? new Response(null, { status: 404 }) : Response.json(envelope(order));
    if (upstream === path + "/quotes") return Response.json(envelope({ orderId }));
    if (upstream === path + "/payments") return Response.json(envelope({ orderId, payments: [payment] }));
    if (upstream === paymentPath) return Response.json(envelope({ ...payment, paymentStage: stage, status }));
    if (upstream === receiptPath) {
      if (loseAccessAfterReceipt) denied = true;
      return receiptStatus === 200 ? Response.json(envelope(receipt)) : new Response(null, { status: receiptStatus });
    }
    assert.fail("Unexpected request " + upstream);
  });
  const get = (query, Cookie = cookie) => GET(new Request(origin + "/api/guest/orders?order=" + orderId + query, { headers: { Cookie } }));
  assert.equal((await get("&payments=history", "memora_guest_session=anonymous")).status, 401);
  assert.equal((await get("&receipt=" + attemptId, "memora_guest_session=anonymous")).status, 401);
  assert.equal((await get("&payments=history&payment=" + attemptId)).status, 400);
  process.env.MEMORA_GUEST_ORDER_PAYMENTS = "false";
  assert.equal((await get("&payments=history")).status, 404);
  assert.equal((await get("&receipt=" + attemptId)).status, 404);
  assert.deepEqual(calls, []);
  process.env.MEMORA_GUEST_ORDER_PAYMENTS = "true";
  assert.equal((await (await get("")).json()).paymentsAvailable, true);
  assert.deepEqual(calls, [path, path + "/quotes"]);
  calls.length = 0;
  assert.deepEqual(await (await get("&payments=history")).json(), { orderId, payments: [display] });
  assert.deepEqual(calls, [path, path + "/payments"]);
  calls.length = 0;
  assert.equal((await get("&receipt=" + attemptId)).status, 404);
  assert.deepEqual(calls, [path, paymentPath]);
  status = "SUCCEEDED";
  const refresh = await get("&payment=" + attemptId);
  assert.deepEqual(await refresh.json(), { orderId, payment: { ...display, status: "SUCCEEDED" }, receiptAvailable: true });
  assert.equal(refresh.headers.get("Cache-Control"), "private, no-store");
  calls.length = 0;
  const issued = await get("&receipt=" + attemptId);
  assert.deepEqual(await issued.json(), { orderId, paymentId: attemptId, receipt: { state: "ready", value: summary } });
  assert.equal(issued.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(calls, [path, paymentPath, receiptPath]);
  receiptStatus = 404;
  calls.length = 0;
  assert.deepEqual(await (await get("&receipt=" + attemptId)).json(), { orderId, paymentId: attemptId, receipt: { state: "not-issued" } });
  assert.deepEqual(calls, [path, paymentPath, receiptPath, path, paymentPath]);
  receiptStatus = 401;
  assert.equal((await get("&receipt=" + attemptId)).status, 401);
  receiptStatus = 404;
  loseAccessAfterReceipt = true;
  assert.equal((await get("&receipt=" + attemptId)).status, 404);
  denied = false;
  stage = "SERVICE_FEE";
  assert.equal((await get("&payment=" + attemptId)).status, 404);
  denied = true;
  calls.length = 0;
  assert.equal((await get("&payment=" + attemptId)).status, 404);
  assert.deepEqual(calls, [path]);
});
