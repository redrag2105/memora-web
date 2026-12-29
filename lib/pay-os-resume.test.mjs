import assert from "node:assert/strict";
import test from "node:test";
import { GET as accountView } from "../app/api/account/orders/route.ts";
import { GET as guestView } from "../app/api/guest/orders/route.ts";
import { POST as accountResume } from "../app/api/account/orders/payment-resume/route.ts";
import { POST as guestResume } from "../app/api/guest/orders/payment-resume/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";

const origin = "https://customer.example.test";
const baseUrl = "https://gateway.example.test/api/v1";
const orderId = "0ec7dafe-961a-4cf3-9b75-c00f68868614";
const paymentId = "337de330-4d60-44aa-9f91-93611b4dc3e1";
const quoteId = "e117865c-1c3a-4036-a57f-4b82e3514a47";
const otherId = "87e3bd9a-eb6d-4d13-b57b-ae4a97eb2e06";
const guestToken = "ga_" + "g".repeat(43);
const checkoutUrl = "https://pay.payos.vn/web/pl_fixture";
const expiresAt = "2026-12-10T02:14:00Z";
const amount = 4_000_000;

function setup(t) {
  const now = Date.parse("2026-12-10T02:00:00Z");
  const key = Buffer.from("c1".repeat(32), "hex");
  t.mock.method(Date, "now", () => now);
  for (const [name, value] of Object.entries({ MEMORA_ACCOUNT_API_BASE_URL: baseUrl, MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_ACCOUNT_SESSION_SECRET: key.toString("hex"), MEMORA_GUEST_ORDERS: "true", MEMORA_GUEST_ORDER_PAYMENTS: "true", NODE_ENV: "production" })) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => previous === undefined ? delete process.env[name] : process.env[name] = previous);
  }
  const account = ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken: "local-account-bearer", accessExpiresAt: now + 600_000, expiresAt: now + 900_000,
    cookies: [{ name: "refreshToken", value: "local-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, key);
  const guest = guestOrderCookie({ kind: "access", credential: guestToken, expiresAt: now + 600_000, identityId: otherId }, key, true, now).split(";")[0];
  return { account, guest };
}

function response(data) { return Response.json({ statusCode: 200, data }); }
function order({ pendingAttempt = { transactionId: paymentId, expiresAt }, currentQuoteId = quoteId, ...overrides } = {}) {
  return response({ id: orderId, orderNo: "ORDER-FIXTURE", fulfillmentMode: "PICKUP", status: "READY_FOR_HANDOVER",
    createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-03T00:00:00Z", items: [{ id: otherId, itemNo: 1, templateName: "Fixture Ring",
      currentVersionId: otherId, versionNo: 1, personalizationPackage: "NONE" }],
    productTotal: 2 * amount, currentQuote: { quoteId: currentQuoteId, quoteType: "FINAL", status: "ACCEPTED", currency: "VND" },
    nextPayment: { stage: "FINAL_P3", amountDue: amount, paidAmount: amount, orderTotal: 2 * amount, currency: "VND", canPay: true, pendingAttempt }, ...overrides });
}
function payment(overrides) {
  return response({ id: paymentId, orderId, paymentStage: "FINAL_P3", transactionType: "PAYMENT", amount,
    paymentMethod: "PAYOS", provider: "PAYOS", currency: "VND", status: "PENDING", requestedAt: "2026-12-10T01:59:00Z",
    metadataJson: JSON.stringify({ checkoutUrl, qrCode: "private-qr", paymentLinkId: "private-provider-id" }), ...overrides });
}
function call(route, scope, cookie, input, requestOrigin = origin) {
  const url = `${origin}/api/${scope}/orders${input ? "/payment-resume" : `?order=${orderId}&payment=${paymentId}`}`;
  return route(new Request(url, { method: input ? "POST" : "GET", headers: { Origin: requestOrigin, Cookie: cookie, "Content-Type": "application/json" },
    body: input && JSON.stringify({ orderId, paymentId, amount, ...input }),
  }));
}

test("both canonical payment views disclose eligibility only and resuming performs three authenticated BE reads", async (t) => {
  const { account, guest } = setup(t);
  let scope = "account";
  const paths = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.method ?? "GET", "GET");
    const headers = new Headers(options.headers);
    assert.equal(headers.get("Authorization"), scope === "account" ? "Bearer local-account-bearer" : null);
    assert.equal(headers.get("X-Guest-Access"), scope === "guest" ? guestToken : null);
    paths.push(url);
    if (url === `${baseUrl}/orders/${orderId}`) return order();
    assert.equal(url, `${baseUrl}/orders/${orderId}/payments/${paymentId}`);
    return payment();
  });
  for (const [view, resume, audience] of [[accountView, accountResume, "account"], [guestView, guestResume, "guest"]]) {
    scope = audience;
    const cookie = `${account}; ${guest}`;
    const detail = await (await call(view, scope, cookie)).json();
    assert.equal(detail.canResumePayOs, true);
    assert.doesNotMatch(JSON.stringify(detail), /pay\.payos|private-qr|private-provider/);
    paths.length = 0;
    const result = await call(resume, scope, cookie, {});
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("Cache-Control"), "private, no-store");
    assert.deepEqual(await result.json(), { url: checkoutUrl, expiresAt });
    assert.deepEqual(paths, [`${baseUrl}/orders/${orderId}`, `${baseUrl}/orders/${orderId}/payments/${paymentId}`, `${baseUrl}/orders/${orderId}`]);
  }
});

test("stale or mismatched payment, quote, expiry, amount and untrusted URL never expose the hosted link", async (t) => {
  const { account, guest } = setup(t);
  let read = 0;
  let nextOrder = () => order();
  let nextPayment = () => payment();
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.method ?? "GET", "GET");
    if (url === `${baseUrl}/orders/${orderId}`) return nextOrder(++read);
    return nextPayment();
  });
  assert.equal((await call(accountResume, "account", account, {}, "https://cross-origin.example.test")).status, 403);
  assert.equal((await call(accountResume, "account", guest, {})).status, 401);
  assert.equal((await call(guestResume, "guest", account, {})).status, 401);
  assert.equal(read, 0);
  assert.equal((await call(accountResume, "account", account, { amount: 3_000_000 })).status, 409);
  nextOrder = (reads) => order({ currentQuoteId: reads === 2 ? otherId : quoteId });
  read = 0;
  assert.equal((await call(accountResume, "account", account, {})).status, 409);
  nextOrder = (reads) => order({ pendingAttempt: { transactionId: reads === 2 ? otherId : paymentId, expiresAt } });
  read = 0;
  assert.equal((await call(accountResume, "account", account, {})).status, 409);
  nextOrder = () => order({ pendingAttempt: { transactionId: paymentId, expiresAt: "2026-12-10T01:59:00Z" } });
  assert.equal((await call(accountResume, "account", account, {})).status, 409);
  nextOrder = () => order();
  nextPayment = () => payment({ status: "SUCCEEDED" });
  assert.equal((await call(accountResume, "account", account, {})).status, 409);
  nextPayment = () => payment({ metadataJson: JSON.stringify({ checkoutUrl: "https://pay.payos.vn.attacker.example/web/pl_fixture" }) });
  assert.equal((await call(accountResume, "account", account, {})).status, 409);
});
