import assert from "node:assert/strict";
import test from "node:test";
import { GET as accountReview, POST as accountPay } from "../app/api/account/orders/payment/route.ts";
import { GET as guestReview, POST as guestPay } from "../app/api/guest/orders/payment/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";
import { readPayOsQrCode, readPayOsTransfer } from "./pay-os-resume.ts";

const origin = "https://customer.example.test";
const base = "https://gateway.example.test/api/v1";
const orderId = "0ec7dafe-961a-4cf3-9b75-c00f68868614";
const paymentId = "337de330-4d60-44aa-9f91-93611b4dc3e1";
const quoteId = "e117865c-1c3a-4036-a57f-4b82e3514a47";
const ringId = "87e3bd9a-eb6d-4d13-b57b-ae4a97eb2e06";
const guestToken = "ga_" + "g".repeat(43);
const checkoutUrl = "https://pay.payos.vn/web/pl_fixture";
const qrCode = "00020101021238560010A0000007270126000697042201121133666688880208QRIBFTTA5303704540740000005802VN62150811MEMORA TEST6304EADF";
const expiresAt = "2026-12-10T02:14:00Z";
const amount = 4_000_000;

test("transfer details come from the checked VietQR and omit an absent recipient name", () => {
  assert.deepEqual(readPayOsTransfer(qrCode, amount), {
    bin: "970422", accountNumber: "113366668888", memo: "MEMORA TEST", recipient: undefined,
  });
  assert.equal(readPayOsTransfer(qrCode, amount + 1), undefined);
  assert.equal(readPayOsTransfer(qrCode.replace("970422", "970436"), amount), undefined);
  const named = qrCode.replace("5802VN", "5802VN5911TEST SELLER").replace(/EADF$/, "2B91");
  const unnamed = qrCode.replace("5802VN", "5802VN5903N/A").replace(/EADF$/, "4F87");
  assert.equal(readPayOsTransfer(named, amount)?.recipient, "TEST SELLER");
  assert.equal(readPayOsTransfer(unnamed, amount)?.recipient, undefined);
});
const orderPath = `${base}/orders/${orderId}`;
const deposit = { stage: "DEPOSIT_P1", status: "AWAITING_P1", personalizationPackage: "FINGERPRINT" };

function setup(t) {
  const now = Date.parse("2026-12-10T02:00:00Z");
  const secret = Buffer.from("c1".repeat(32), "hex");
  t.mock.method(Date, "now", () => now);
  for (const [key, value] of Object.entries({ MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true", MEMORA_GUEST_ORDER_PAYMENTS: "true", NODE_ENV: "production" })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const account = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({ accessToken: "fixture-account-token", accessExpiresAt: now + 600_000,
    expiresAt: now + 900_000, cookies: [{ name: "refreshToken", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }] }, secret)}`;
  const guest = guestOrderCookie({ kind: "access", credential: guestToken, identityId: ringId, expiresAt: now + 600_000 }, secret, true, now).split(";")[0];
  return { account, guest };
}

function response(data, status = 200) {
  return Response.json({ statusCode: status, data }, { status });
}
function order({ stage = "FINAL_P3", status = "READY_FOR_HANDOVER", personalizationPackage = "NONE", pending = false, ...changes } = {}) {
  return response({ id: orderId, status, productTotal: amount * 2, currentQuote: { quoteId, quoteType: "FINAL",
    status: "ACCEPTED", currency: "VND" }, items: [{ id: ringId, itemNo: 1, templateName: "Fixture Ring",
    currentVersionId: ringId, versionNo: 1, personalizationPackage }],
  nextPayment: { stage, paidAmount: stage === "DEPOSIT_P1" ? 0 : amount, orderTotal: amount * 2, amountDue: amount, canPay: true, currency: "VND", ...(pending && { pendingAttempt: { transactionId: paymentId, expiresAt } }) },
  ...changes });
}
function transaction(stage, changes) {
  return response({ id: paymentId, orderId, paymentStage: stage, transactionType: "PAYMENT", status: "PENDING",
    provider: "PAYOS", paymentMethod: "PAYOS", currency: "VND", amount,
    metadataJson: JSON.stringify({ checkoutUrl, qrCode }), ...changes });
}
function request(route, scope, cookie, snapshot, source = origin, quote) {
  const suffix = snapshot ? "" : `?order=${orderId}${quote ? `&quote=${quote}` : ""}`;
  return route(new Request(`${origin}/api/${scope}/orders/payment${suffix}`, {
    method: snapshot ? "POST" : "GET", headers: { Cookie: cookie, Origin: source, "Content-Type": "application/json" },
    body: snapshot && JSON.stringify({ orderId, snapshot, quote }),
  }));
}

test("account and verified All-NONE guest confirm the exact expected quote and amount before exposing the written PayOS link", async (t) => {
  const { account, guest } = setup(t);
  const cookies = `${account}; ${guest}`;
  let scope;
  let fixture;
  let writes;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    assert.equal(headers.get("Authorization"), scope === "account" ? "Bearer fixture-account-token" : null);
    assert.equal(headers.get("X-Guest-Access"), scope === "guest" ? guestToken : null);
    assert.equal(options.cache, "no-store");
    if (url === orderPath) return order({ ...fixture, pending: writes > 0 });
    if (url === `${orderPath}/payments/${paymentId}`) return transaction(fixture.stage);
    assert.equal(url, `${orderPath}/payments`);
    assert.equal(options.method, "POST");
    const destination = `${origin}/orders?order=${orderId}${scope === "guest" ? "&view=guest" : ""}`;
    assert.deepEqual(JSON.parse(options.body), { ...(fixture.pricingSnapshotId ? { expectedPricingSnapshotId: fixture.pricingSnapshotId } : { expectedQuoteId: quoteId }), expectedAmountDue: amount,
      paymentStage: fixture.stage, returnUrl: destination, cancelUrl: destination });
    writes++;
    return response({ transactionId: paymentId, paymentStage: fixture.stage, currency: "VND", status: "PENDING", amount, checkoutUrl,
      expiresAt, qrCode }, 201);
  });

  scope = "account";
  writes = 0;
  fixture = { stage: "MILESTONE_P2", status: "AWAITING_P2", personalizationPackage: "SOUNDWAVE" };
  assert.deepEqual(await (await request(accountReview, scope, account)).json(), {state:"unavailable"});
  assert.equal((await request(accountReview, scope, account, undefined, origin, quoteId)).status, 400);
  assert.equal(writes, 0);
  for (const [review, pay, audience, orderFixture, expectedQuoteId] of [[accountReview, accountPay, "account", deposit],
    [accountReview, accountPay, "account", {stage:"FINAL_P3", personalizationPackage:"FINGERPRINT"}],
    [accountReview, accountPay, "account", { stage: "DEPOSIT_P1", status: "AWAITING_P1" }],
    [guestReview, guestPay, "guest", { stage: "DEPOSIT_P1", status: "AWAITING_P1" }],
    [guestReview, guestPay, "guest", { stage: "DEPOSIT_P1", status: "AWAITING_P1", currentQuote: null, pricingSnapshotId: ringId }],
    [accountReview, accountPay, "account", { stage: "FINAL_P3", currentQuote: null, pricingSnapshotId: ringId }],
    [guestReview, guestPay, "guest", { stage: "FINAL_P3" }]]) {
    scope = audience;
    fixture = orderFixture;
    writes = 0;
    const reviewed = await request(review, scope, cookies, undefined, origin, expectedQuoteId);
    assert.equal(reviewed.headers.get("Cache-Control"), "private, no-store");
    const { snapshot, ...preview } = await reviewed.json();
    assert.deepEqual(preview, { state: "review", amount, stage: fixture.stage, pending: false });
    assert.equal(writes, 0);
    const result = await request(pay, scope, cookies, snapshot, origin, expectedQuoteId);
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { state: "checkout", url: checkoutUrl, expiresAt, qrCode, attemptId: paymentId });
    assert.equal(writes, 1);
    const pending = await (await request(review, scope, cookies, undefined, origin, expectedQuoteId)).json();
    assert.equal(pending.pending, true);
    assert.deepEqual(pending.checkout, { url: checkoutUrl, expiresAt, qrCode, attemptId: paymentId });
    assert.equal((await request(pay, scope, cookies, snapshot, origin, expectedQuoteId)).status, 409);
    const resumed = await request(pay, scope, cookies, pending.snapshot, origin, expectedQuoteId);
    assert.equal(resumed.status, 200);
    assert.equal(writes, 1);
  }
});

test("verified guest and account payments return to the focused checkout only for a first deposit", async (t) => {
  const { account, guest } = setup(t);
  const deadline = "2026-12-11T01:00:00Z";
  let stage = "DEPOSIT_P1";
  let status = "AWAITING_P1";
  let writes = 0;
  let pendingWrite = false;
  let audience = "guest";
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === orderPath) return order({ stage, status, nextPayment: { stage, paidAmount: stage === "DEPOSIT_P1" ? 0 : amount, orderTotal: amount * 2, amountDue: amount,
      currency: "VND", canPay: true, expiresAt: deadline,
      ...(pendingWrite && { pendingAttempt: { transactionId: paymentId, expiresAt } }) } });
    if (url === `${orderPath}/payments/${paymentId}`) return transaction(stage);
    assert.equal(url, `${orderPath}/payments`);
    const destination = `${origin}/checkout?deposit=${orderId}${audience === "account" ? "&scope=account" : ""}`;
    assert.deepEqual(JSON.parse(options.body), { paymentStage: stage, expectedQuoteId: quoteId, expectedAmountDue: amount,
      returnUrl: destination, cancelUrl: destination });
    writes++;
    pendingWrite = true;
    return response({ transactionId: paymentId, paymentStage: stage, amount, currency: "VND", status: "PENDING", checkoutUrl, expiresAt }, 201);
  });
  const write = (handler, scope, cookie, snapshot) => handler(new Request(`${origin}/api/${scope}/orders/payment`, {
    method: "POST", headers: { Cookie: cookie, Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ orderId, snapshot, returnToCheckout: true }),
  }));
  stage = "FINAL_P3";
  status = "READY_FOR_HANDOVER";
  const accountFinalQuote = await (await request(accountReview, "account", account)).json();
  assert.equal((await write(accountPay, "account", account, accountFinalQuote.snapshot)).status, 409);
  const finalQuote = await (await request(guestReview, "guest", guest)).json();
  assert.equal((await write(guestPay, "guest", guest, finalQuote.snapshot)).status, 409);
  assert.equal(writes, 0);
  stage = "DEPOSIT_P1";
  status = "AWAITING_P1";
  const firstQuote = await (await request(guestReview, "guest", guest)).json();
  assert.equal(firstQuote.deadline, deadline);
  assert.equal((await write(guestPay, "guest", guest, firstQuote.snapshot)).status, 200);
  assert.equal(writes, 1);
  pendingWrite = false;
  audience = "account";
  const accountFirstQuote = await (await request(accountReview, "account", account)).json();
  assert.equal((await write(accountPay, "account", account, accountFirstQuote.snapshot)).status, 200);
  assert.equal(writes, 2);
});

test("payment confirmation requires a succeeded PayOS charge for the exact observed order and attempt", async (t) => {
  const { account } = setup(t);
  let changes = { status: "SUCCEEDED" };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.method, "GET");
    return url === orderPath ? order({ status: "DESIGN_IN_PROGRESS" }) : transaction("DEPOSIT_P1", changes);
  });
  const checkAttempt = (attempt = paymentId) => accountReview(new Request(
    `${origin}/api/account/orders/payment?order=${orderId}&attempt=${attempt}`, { headers: { Cookie: account } },
  ));
  assert.deepEqual(await (await checkAttempt()).json(), { state: "confirmed", stage: "DEPOSIT_P1", amount, attemptId: paymentId });
  assert.deepEqual(await (await checkAttempt(ringId)).json(), { state: "unavailable" });
  for (const invalid of [{ status: "FAILED" }, { status: "CANCELLED" }, { orderId: ringId }, { paymentMethod: "CASH" }, { transactionType: "REFUND" }]) {
    changes = { status: "SUCCEEDED", ...invalid };
    assert.deepEqual(await (await checkAttempt()).json(), { state: "unavailable" });
  }
});

test("a malformed or mismatched transfer code cannot be rendered for the pending amount", () => {
  assert.equal(readPayOsQrCode(qrCode, amount), qrCode);
  assert.equal(readPayOsQrCode(qrCode, amount - 1), undefined);
  assert.equal(readPayOsQrCode(qrCode.slice(0, -4) + "0000", amount), undefined);
  assert.equal(readPayOsQrCode(checkoutUrl, amount), undefined);
});

test("stale amounts, crossed scopes, foreign attempts and a non-PayOS link do not redirect or start a new attempt", async (t) => {
  const { account, guest } = setup(t);
  let current = () => order({ pending: true });
  let stored = () => transaction("FINAL_P3");
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls++;
    assert.equal(options.method, "GET");
    if (url === orderPath) return current();
    assert.equal(url, `${orderPath}/payments/${paymentId}`);
    return stored();
  });
  const { snapshot } = await (await request(accountReview, "account", account)).json();
  calls = 0;
  assert.equal((await request(accountPay, "account", account, snapshot, "https://wrong.example.test")).status, 403);
  assert.equal((await request(guestPay, "guest", account, snapshot)).status, 401);
  assert.equal(calls, 0);
  assert.equal((await request(guestPay, "guest", guest, snapshot)).status, 409);
  current = () => order({ nextPayment: { stage: "FINAL_P3", amountDue: amount - 1, canPay: true, currency: "VND",
    pendingAttempt: { transactionId: paymentId, expiresAt } } });
  assert.equal((await request(accountPay, "account", account, snapshot)).status, 409);
  current = () => order({ pending: true });
  for (const patch of [{ orderId: ringId }, { status: "SUCCEEDED" }, { metadataJson: JSON.stringify({ checkoutUrl: "https://bad.example.test/web/a" }) }]) {
    stored = () => transaction("FINAL_P3", patch);
    const result = await request(accountPay, "account", account, snapshot);
    assert.equal(result.status, 502);
    assert.ok(!(await result.json()).url);
  }
  current = () => order(deposit);
  assert.deepEqual(await (await request(guestReview, "guest", guest)).json(), { state: "unavailable" });
});
