import assert from "node:assert/strict";
import test from "node:test";
import { POST as accountQr } from "../app/api/account/orders/pickup-qr/route.ts";
import { POST as guestQr } from "../app/api/guest/orders/pickup-qr/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";

const orderId = "0ec7dafe-961a-4cf3-9b75-c00f68868614";
const sessionId = "337de330-4d60-44aa-9f91-93611b4dc3e1";
const appointmentId = "e117865c-1c3a-4036-a57f-4b82e3514a47";
const differentId = "28e6656c-d6d2-4e5b-aea4-545de710eec1";
const origin = "https://customer.example.test";
const base = "https://gateway.example.test/api/v1";
const now = Date.parse("2026-12-09T19:00:00Z"); // 10 December at the Store.
const expiresAt = "2026-12-10T02:30:00Z";
const guestToken = "ga_" + "g".repeat(43);
const qrToken = "T".repeat(43);
const orderPath = `/orders/${orderId}`;
const progressPath = `${orderPath}/handover`;
const sessionPath = `/fulfillment/handover-sessions/${sessionId}`;

function setup(t) {
  const secret = Buffer.from("c1".repeat(32), "hex");
  t.mock.method(Date, "now", () => now);
  for (const [key, value] of Object.entries({ MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true", MEMORA_PRODUCTION: "true" })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const account = ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken: "local-bearer", accessExpiresAt: now + 600_000, expiresAt: now + 900_000,
    cookies: [{ name: "refreshToken", value: "local-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret);
  const guest = guestOrderCookie({ kind: "access", credential: guestToken, expiresAt: now + 600_000 }, secret, true, now).split(";")[0];
  return { account, guest };
}

function call(route, cookie, input = { orderId }, source = origin) {
  return route(new Request(`${origin}/api/${route === guestQr ? "guest" : "account"}/orders/pickup-qr`, {
    method: "POST", headers: { Origin: source, Cookie: cookie, "Content-Type": "application/json" }, body: JSON.stringify(input),
  }));
}

function response(data) { return Response.json({ statusCode: 200, data }); }
const item = { id: differentId, itemNo: 1, templateName: "Aurelia", currentVersionId: differentId, versionNo: 1 };
const order = { id: orderId, fulfillmentMode: "PICKUP", status: "READY_FOR_HANDOVER", orderNo: "MEM-FIXTURE",
  createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-08T00:00:00Z", items: [{ ...item, personalizationPackage: "NONE" }] };
const progress = { status: "CREATED", handoverStatus: "CREATED", orderStatus: order.status, sessionId,
  appointment: { appointmentId, date: "2026-12-10", status: "SCHEDULED" }, availablePickupDates: [] };
const session = { sessionId, status: "CREATED", expiresAt, qrToken, recipientName: "private" };

test("account and verified guest reveal the same-day QR only for their exact current pickup session", async (t) => {
  const { account, guest } = setup(t);
  const calls = [];
  let personal = true;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    assert.equal(headers.get("Authorization"), personal ? "Bearer local-bearer" : null);
    assert.equal(headers.get("X-Guest-Access"), personal ? null : guestToken);
    assert.equal(headers.get("Cookie"), null);
    assert.equal(options.method ?? "GET", "GET");
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
    const path = url.slice(base.length);
    calls.push(path);
    if (path === orderPath) return response(personal ? { ...order, items: [{ ...item, personalizationPackage: "FINGERPRINT" }] } : order);
    return response(path === progressPath ? progress : session);
  });
  for (const route of [accountQr, guestQr]) {
    personal = route === accountQr;
    const reply = await call(route, `${account}; ${guest}`);
    assert.equal(reply.status, 200);
    assert.equal(reply.headers.get("Cache-Control"), "private, no-store");
    assert.deepEqual(await reply.json(), { orderId, qrToken, expiresAt });
    assert.deepEqual(calls.splice(0), [orderPath, progressPath, sessionPath, progressPath]);
  }
});

test("invalid scope, order mode, appointment day and guest package cannot load the session token", async (t) => {
  const { account, guest } = setup(t);
  let record = order;
  const paths = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    paths.push(url.slice(base.length));
    if (paths.at(-1) === orderPath) return response(record);
    if (paths.at(-1) === progressPath) return response({ ...progress, appointment: { ...progress.appointment, date: "2026-12-11" } });
    assert.fail("An ineligible request reached the QR read");
  });
  assert.equal((await call(accountQr, account, { orderId }, "https://different.example.test")).status, 403);
  assert.equal((await call(guestQr, account)).status, 401);
  assert.equal((await call(accountQr, account, { orderId, sessionId })).status, 400);
  assert.deepEqual(paths, []);
  record = { ...order, items: [{ ...item, personalizationPackage: "SOUNDWAVE" }] };
  assert.equal((await call(guestQr, guest)).status, 404);
  record = { ...order, fulfillmentMode: "DELIVERY" };
  assert.equal((await call(accountQr, account)).status, 404);
  record = order;
  assert.equal((await call(accountQr, account)).status, 409);
  assert.deepEqual(paths, [orderPath, orderPath, orderPath, progressPath]);
});

test("expired, swapped, and after-sales receipts and changed current appointments never expose the token", async (t) => {
  const { account } = setup(t);
  let reads = 0;
  let result = session;
  let latest = progress;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith(orderPath)) return response(order);
    if (url.endsWith(progressPath)) return response(++reads === 1 ? progress : latest);
    return response(result);
  });
  for (const update of [{ sessionId: differentId }, { status: "VERIFIED" }, { expiresAt: "2026-12-09T18:00:00Z" }, { claimId: differentId }]) {
    reads = 0;
    result = { ...session, ...update };
    const rejected = await call(accountQr, account);
    assert.equal(rejected.status, 409);
    assert.doesNotMatch(await rejected.text(), new RegExp(qrToken));
  }
  result = session;
  for (const update of [{ sessionId: differentId }, { appointment: { ...progress.appointment, appointmentId: differentId } }]) {
    reads = 0;
    latest = { ...progress, ...update };
    const rejected = await call(accountQr, account);
    assert.equal(rejected.status, 409);
    assert.doesNotMatch(await rejected.text(), new RegExp(qrToken));
  }
});
