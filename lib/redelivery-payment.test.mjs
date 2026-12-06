import assert from "node:assert/strict";
import test from "node:test";
import { GET as accountGet, POST as accountPost } from "../app/api/account/orders/redelivery-payment/route.ts";
import { GET as guestGet, POST as guestPost } from "../app/api/guest/orders/redelivery-payment/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";

const origin = "https://customer.example.test";
const base = "https://gateway.example.test/api/v1";
const orderId = "0ec7dafe-961a-4cf3-9b75-c00f68868614";
const deliveryId = "337de330-4d60-44aa-9f91-93611b4dc3e1";
const quoteId = "e117865c-1c3a-4036-a57f-4b82e3514a47";
const transactionId = "87e3bd9a-eb6d-4d13-b57b-ae4a97eb2e06";
const otherId = "28e6656c-d6d2-4e5b-aea4-545de710eec1";
const guestToken = "ga_" + "g".repeat(43);
const checkoutUrl = "https://pay.payos.vn/web/pl_fixture";
const expiresAt = "2026-12-10T02:14:00Z";
const price = { amount: 30000, currency: "VND" };

function setup(t) {
  const now = Date.parse("2026-12-10T02:00:00Z");
  const key = Buffer.from("c1".repeat(32), "hex");
  t.mock.method(Date, "now", () => now);
  for (const [name, value] of Object.entries({ MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_ACCOUNT_SESSION_SECRET: key.toString("hex"), MEMORA_GUEST_ORDERS: "true", MEMORA_PRODUCTION: "true" })) {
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

function call(route, scope, cookie, input, source = origin) {
  return route(new Request(`${origin}/api/${scope}/orders/redelivery-payment${input ? "" : `?order=${orderId}`}`, {
    method: input ? "POST" : "GET", headers: { Origin: source, Cookie: cookie, "Content-Type": "application/json" },
    body: input && JSON.stringify({ orderId, ...input }),
  }));
}
function response(data, code = 200) { return Response.json({ statusCode: code, data }, { status: code }); }
function order(overrides) {
  return response({ id: orderId, fulfillmentMode: "DELIVERY", status: "READY_FOR_HANDOVER", items: [{ personalizationPackage: "NONE" }],
    currentQuote: { quoteId, quoteType: "FINAL", status: "ACCEPTED", currency: "VND" }, ...overrides });
}
function handover(overrides) {
  return response({ orderStatus: "READY_FOR_HANDOVER", status: "CANCELLED", handoverStatus: "CANCELLED", sessionId: otherId,
    redeliveryId: deliveryId, redeliveryAmountDue: price.amount, ...overrides });
}
function transaction(overrides) {
  return { id: transactionId, orderId, paymentStage: "REDELIVERY_FEE", transactionType: "PAYMENT", ...price, paymentMethod: "PAYOS",
    status: "PENDING", requestedAt: "2026-12-10T01:59:00Z", ...overrides };
}
function detail(overrides = {}, metadata = { redeliveryId: deliveryId, checkoutUrl }) {
  return response(transaction({ metadataJson: JSON.stringify(metadata), ...overrides }));
}
function receipt(overrides) {
  return response({ transactionId, paymentStage: "REDELIVERY_FEE", status: "PENDING", ...price, checkoutUrl, expiresAt,
    qrCode: "private-fixture", ...overrides }, 201);
}

test("order payments send only the exact reviewed redelivery fee and verify the resulting PayOS link for either owner", async (t) => {
  const { account, guest } = setup(t);
  let activeScope = "account";
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    assert.equal(headers.get("Authorization"), activeScope === "account" ? "Bearer local-account-bearer" : null);
    assert.equal(headers.get("X-Guest-Access"), activeScope === "guest" ? guestToken : null);
    assert.equal(headers.get("Cookie"), null);
    assert.equal(options.redirect, "error");
    if (url === `${base}/orders/${orderId}`) return order();
    if (url.endsWith("/handover")) return handover();
    if (url.endsWith(`/payments/${transactionId}`)) return detail();
    if (options.method === "GET") return response({ orderId, currency: "VND" });
    assert.equal(url, `${base}/orders/${orderId}/payments`);
    assert.equal(options.method, "POST");
    const back = `${origin}/order-status?order=${orderId}${activeScope === "guest" ? "&view=guest" : ""}`;
    assert.deepEqual(JSON.parse(options.body), { expectedQuoteId: quoteId, deliveryId, paymentStage: "REDELIVERY_FEE", returnUrl: back, cancelUrl: back });
    writes++;
    return receipt();
  });
  for (const [get, post, scope] of [[accountGet, accountPost, "account"], [guestGet, guestPost, "guest"]]) {
    activeScope = scope;
    const cookie = `${account}; ${guest}`;
    const read = await call(get, scope, cookie);
    assert.equal(read.headers.get("Cache-Control"), "private, no-store");
    const view = await read.json();
    assert.deepEqual(view, { state: "due", ...price, snapshot: view.snapshot });
    const written = await call(post, scope, cookie, { snapshot: view.snapshot });
    assert.equal(written.status, 200);
    assert.deepEqual(await written.json(), { state: "checkout", ...price, checkoutUrl, expiresAt });
  }
  assert.equal(writes, 2);
});

test("a lost response needs a fresh read, reports only the exact paid fee, and never creates another paid attempt", async (t) => {
  const { account } = setup(t);
  let stored = false;
  let paid = false;
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === `${base}/orders/${orderId}`) return order();
    if (url.endsWith("/handover")) return handover();
    if (url.endsWith(`/payments/${otherId}`)) return detail({ id: otherId, status: "SUCCEEDED", completedAt: "2026-12-10T02:00:00Z" }, { redeliveryId: otherId });
    if (url.endsWith(`/payments/${transactionId}`)) return detail(paid ? { status: "SUCCEEDED", completedAt: "2026-12-10T02:00:00Z" } : {});
    if (options.method === "GET") return response({ orderId, currency: "VND", payments: [
      transaction({ id: otherId, status: "SUCCEEDED" }), ...(stored ? [transaction()] : []),
    ] });
    stored = true;
    if (++writes === 1) throw new Error("Lost PayOS link response");
    return receipt();
  });
  const check = async () => await (await call(accountGet, "account", account)).json();
  const { snapshot, state } = await check();
  assert.equal(state, "due");
  assert.equal((await call(accountPost, "account", account, { snapshot })).status, 502);
  assert.equal(writes, 1);
  assert.deepEqual(await check(), { state: "pending", ...price, snapshot });
  assert.equal((await (await call(accountPost, "account", account, { snapshot })).json()).state, "checkout");
  paid = true;
  assert.deepEqual(await check(), { state: "paid", ...price });
  assert.deepEqual(await (await call(accountPost, "account", account, { snapshot })).json(), { state: "paid", ...price });
  assert.equal(writes, 2);
});

test("stale fee and quote, wrong delivery, mismatched link and a non-PayOS host fail closed", async (t) => {
  const { account, guest } = setup(t);
  let progress = {};
  let offer = {};
  let record = { redeliveryId: deliveryId, checkoutUrl };
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === `${base}/orders/${orderId}`) return order();
    if (url.endsWith("/handover")) return handover(progress);
    if (url.endsWith(`/payments/${transactionId}`)) return detail({}, record);
    if (options.method === "GET") return response({ orderId, currency: "VND" });
    writes++;
    return receipt(offer);
  });
  const { snapshot } = await (await call(accountGet, "account", account)).json();
  const submit = () => call(accountPost, "account", account, { snapshot });
  assert.equal((await call(accountPost, "account", account, { snapshot }, "https://foreign.example.test")).status, 403);
  assert.equal((await call(guestPost, "guest", account, { snapshot })).status, 401);
  assert.equal((await call(guestPost, "guest", guest, { snapshot })).status, 409);
  progress = { redeliveryAmountDue: 29000 };
  assert.equal((await submit()).status, 409);
  progress = { redeliveryId: otherId };
  assert.equal((await submit()).status, 409);
  assert.equal(writes, 0);
  progress = {};
  offer = { checkoutUrl: "https://pay.payos.vn.attacker.example/web/pl_fixture" };
  assert.equal((await submit()).status, 502);
  offer = { amountDue: 29000 };
  assert.equal((await submit()).status, 502);
  offer = {};
  record = { redeliveryId: otherId, checkoutUrl };
  assert.equal((await submit()).status, 409);
  record = { redeliveryId: deliveryId, checkoutUrl: `${checkoutUrl}_mismatch` };
  assert.equal((await submit()).status, 502);
});
