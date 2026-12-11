import assert from "node:assert/strict";
import test from "node:test";
import { POST as accountQr } from "../app/api/account/orders/delivery-qr/route.ts";
import { POST as guestQr } from "../app/api/guest/orders/delivery-qr/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";

const origin = "https://customer.example.test";
const base = "https://gateway.example.test/api/v1";
const now = Date.parse("2026-12-10T02:00:00Z");
const expiresAt = "2026-12-10T02:30:00Z";
const orderId = "0ec7dafe-961a-4cf3-9b75-c00f68868614";
const sessionId = "337de330-4d60-44aa-9f91-93611b4dc3e1";
const replacementId = "e117865c-1c3a-4036-a57f-4b82e3514a47";
const challengeId = "28e6656c-d6d2-4e5b-aea4-545de710eec1";
const requestId = "87e3bd9a-eb6d-4d13-b57b-ae4a97eb2e06";
const guestToken = "ga_" + "g".repeat(43);
const qrToken = "T".repeat(43);

function setup(t) {
  const secret = Buffer.from("c1".repeat(32), "hex");
  t.mock.method(Date, "now", () => now);
  for (const [key, value] of Object.entries({ MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true", NODE_ENV: "production" })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const account = ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken: "local-signed-bearer", accessExpiresAt: now + 600_000, expiresAt: now + 900_000,
    cookies: [{ name: "refreshToken", value: "local-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret);
  const guest = guestOrderCookie({ kind: "access", credential: guestToken, expiresAt: now + 600_000 }, secret, true, now).split(";")[0];
  return { account, guest };
}

function call(route, cookie, input, source = origin) {
  const scope = route === guestQr ? "guest" : "account";
  return route(new Request(`${origin}/api/${scope}/orders/delivery-qr`, {
    method: "POST", headers: { Origin: source, Cookie: cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ orderId, ...input }),
  }));
}

function response(data, status = 200) { return Response.json({ statusCode: status, data }, { status }); }
function order(fulfillmentMode = "DELIVERY") {
  return response({ id: orderId, fulfillmentMode, status: "READY_FOR_HANDOVER", items: [{ personalizationPackage: "NONE" }] });
}
function progress(id = sessionId, status = "CREATED") {
  return response({ orderStatus: "READY_FOR_HANDOVER", status, handoverStatus: status, sessionId: id,
    deliveryAppointment: { appointmentId: requestId, date: "2026-12-10", status: "SCHEDULED", etaUpdatedAt: "private" }, deliveryAddress: "private" });
}
function liveQr(id = sessionId) { return response({ sessionId: id, status: "CREATED", expiresAt, qrToken, privateField: "private" }); }

test("delivery QR uses the exact live session for signed-in and verified guest orders and keeps response private", async (t) => {
  const { account, guest } = setup(t);
  let expected = "account";
  const fetchMock = t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    assert.equal(headers.get("Authorization"), expected === "account" ? "Bearer local-signed-bearer" : null);
    assert.equal(headers.get("X-Guest-Access"), expected === "guest" ? guestToken : null);
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
    if (url === `${base}/orders/${orderId}`) return order();
    if (url === `${base}/orders/${orderId}/handover`) return progress();
    assert.equal(url, `${base}/fulfillment/handover-sessions/${sessionId}`);
    return liveQr();
  });
  for (const [route, scope] of [[accountQr, "account"], [guestQr, "guest"]]) {
    expected = scope;
    const result = await call(route, `${account}; ${guest}`, { action: "view" });
    assert.equal(result.status, 200);
    assert.match(result.headers.get("Cache-Control"), /private, no-store/);
    assert.deepEqual(await result.json(), { state: "ready", sessionId, expiresAt, qrToken, canReplace: true });
  }
  assert.equal(fetchMock.mock.callCount(), 8);
});

test("a completed order closes the delivery QR even when a stale tab requests it", async (t) => {
  const { account, guest } = setup(t);
  const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, `${base}/orders/${orderId}`);
    assert.equal(options.method, "GET");
    return response({ id: orderId, fulfillmentMode: "DELIVERY", status: "COMPLETED", items: [{ personalizationPackage: "NONE" }] });
  });
  for (const [route, cookie] of [[accountQr, account], [guestQr, guest]]) {
    const completed = await call(route, cookie, { action: "view" });
    assert.equal(completed.status, 200);
    assert.deepEqual(await completed.json(), { state: "completed" });
    assert.equal((await call(route, cookie, { action: "challenge", sessionId })).status, 409);
  }
  assert.equal(mock.mock.callCount(), 4);
});

test("delivery QR distinguishes a missing date, an unpublished trip and handover recovery before reading a QR token", async (t) => {
  const { account } = setup(t);
  let appointment;
  let status = "NOT_STARTED";
  let session;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.method, "GET");
    if (url.endsWith(orderId)) return order();
    assert.equal(url, `${base}/orders/${orderId}/handover`);
    return response({ orderStatus: "READY_FOR_HANDOVER", status, handoverStatus: status,
      sessionId: session, deliveryAppointment: appointment });
  });
  const read = () => call(accountQr, account, { action: "view" });
  assert.deepEqual(await (await read()).json(), { state: "waiting", reason: "NO_CURRENT_DELIVERY_DATE" });
  appointment = { appointmentId: requestId, date: "2026-12-11", status: "SCHEDULED" };
  assert.deepEqual(await (await read()).json(), { state: "waiting", reason: "AWAITING_PUBLISHED_TRIP" });
  status = "RECOVERY_IN_PROGRESS";
  assert.deepEqual(await (await read()).json(), { state: "waiting", reason: "RECOVERY_IN_PROGRESS" });
  status = "CREATED";
  assert.deepEqual(await (await read()).json(), { state: "waiting", reason: "SESSION_UNAVAILABLE" });
  status = "EXPIRED";
  session = sessionId;
  appointment = { ...appointment, date: "2026-12-09" };
  assert.deepEqual(await (await read()).json(), { state: "waiting", reason: "EXPIRED" });
});

test("foreign origins, unverified guests, wrong orders and changed sessions cannot expose a QR", async (t) => {
  const { account, guest } = setup(t);
  const mock = t.mock.method(globalThis, "fetch", () => assert.fail("Invalid request contacted upstream"));
  assert.equal((await call(accountQr, account, { action: "view" }, "https://foreign.example.test")).status, 403);
  assert.equal((await call(guestQr, account, { action: "view" })).status, 401);
  assert.equal((await call(accountQr, guest, { action: "view" })).status, 401);
  mock.mock.mockImplementation(async () => order("PICKUP"));
  assert.equal((await call(accountQr, account, { action: "view" })).status, 404);
  let watched = 0;
  mock.mock.mockImplementation(async (url) => {
    if (url.endsWith("/handover")) return progress(++watched === 1 ? sessionId : replacementId);
    return url.endsWith(orderId) ? order() : liveQr();
  });
  const stale = await call(accountQr, account, { action: "view" });
  assert.equal(stale.status, 409);
  assert.doesNotMatch(await stale.text(), new RegExp(qrToken));
});

test("challenge binds the session and owner; reissue verifies the exact replacement and retains request ID for recovery", async (t) => {
  const { account, guest } = setup(t);
  let current = sessionId;
  let replaceCalls = 0;
  const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith(orderId)) return order();
    if (url.endsWith("/handover")) return progress(current);
    if (url.endsWith("/challenge")) {
      assert.deepEqual(JSON.parse(options.body), { expectedSessionId: sessionId });
      return response({ challengeId, retryAfterSeconds: 60, expiresInSeconds: 300, maskedEmail: "m***@example.test", token: qrToken }, 202);
    }
    assert.equal(url, `${base}/orders/${orderId}/handover/qr-reissue`);
    assert.deepEqual(JSON.parse(options.body), { challengeId, expectedSessionId: sessionId, otp: "012345", requestId });
    current = replacementId;
    if (++replaceCalls === 1) throw new Error("Connection interrupted after commit");
    return response({ sessionId: replacementId, expiresAt });
  });
  const challenge = await call(accountQr, account, { action: "challenge", sessionId });
  assert.equal(challenge.status, 202);
  const proof = await challenge.json();
  assert.equal(proof.maskedEmail, "m***@example.test");
  assert.equal(proof.challengeId, challengeId);
  assert.equal(proof.qrToken, undefined);
  const replacement = { action: "replace", sessionId, challengeId, proof: proof.proof, otp: "012345", requestId };
  const prior = mock.mock.callCount();
  assert.equal((await call(guestQr, guest, replacement)).status, 409);
  assert.equal(mock.mock.callCount(), prior);
  assert.equal((await call(accountQr, account, replacement)).status, 502);
  const retry = await call(accountQr, account, replacement);
  assert.equal(retry.status, 200);
  assert.deepEqual(await retry.json(), { state: "replaced" });
  assert.equal(replaceCalls, 2);
});

test("expired sessions can start recovery; an active recipient verification prevents issuing another email code", async (t) => {
  const { account } = setup(t);
  let status = "VERIFIED";
  let challengeCalls = 0;
  const verificationExpiresAt = "2026-12-10T02:05:00Z";
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith(orderId)) return order();
    if (url.endsWith("/handover")) return progress(sessionId, status);
    if (url.endsWith("/challenge")) {
      challengeCalls++;
      return response({ challengeId, retryAfterSeconds: 60, expiresInSeconds: 300, maskedEmail: "m***@example.test" }, 202);
    }
    return response({ sessionId, status, expiresAt, verificationExpiresAt });
  });
  assert.deepEqual(await (await call(accountQr, account, { action: "view" })).json(), { state: "verified" });
  assert.equal((await call(accountQr, account, { action: "challenge", sessionId })).status, 409);
  assert.equal(challengeCalls, 0);
  status = "EXPIRED";
  const expired = await call(accountQr, account, { action: "view" });
  assert.deepEqual(await expired.json(), { state: "waiting", sessionId, reason: "EXPIRED" });
  assert.equal((await call(accountQr, account, { action: "challenge", sessionId })).status, 202);
  assert.equal(challengeCalls, 1);
});

test("store QR recovery uses the same-day appointment and an exact session for either owner", async (t) => {
  const { account, guest } = setup(t);
  let date = "2026-12-11";
  let activeSession = sessionId;
  let state = "EXPIRED";
  let upstreamActions = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith(orderId)) return order("PICKUP");
    if (url.endsWith("/handover")) return response({
      status: state, handoverStatus: state, orderStatus: "READY_FOR_HANDOVER", sessionId: activeSession,
      appointment: { appointmentId: requestId, date, status: "SCHEDULED" },
    });
    if (url.includes("/fulfillment/handover-sessions/")) {
      return state === "VERIFIED" ? response({ sessionId: activeSession, expiresAt, status: state }) : liveQr(activeSession);
    }
    upstreamActions++;
    if (url.endsWith("/challenge")) {
      assert.deepEqual(JSON.parse(options.body), { expectedSessionId: sessionId });
      return response({ challengeId, retryAfterSeconds: 60, expiresInSeconds: 300, maskedEmail: "m***@example.test" }, 202);
    }
    assert.equal(url, `${base}/orders/${orderId}/handover/qr-reissue`);
    assert.deepEqual(JSON.parse(options.body), { expectedSessionId: sessionId, challengeId, requestId, otp: "012345" });
    activeSession = replacementId;
    state = "CREATED";
    return response({ sessionId: activeSession, expiresAt });
  });
  const pickup = (route, cookie, input) => call(route, cookie, { ...input, fulfillmentMode: "PICKUP" });
  const challenge = { action: "challenge", sessionId };
  assert.equal((await pickup(accountQr, account, challenge)).status, 409);
  date = "2026-12-10";
  state = "VERIFIED";
  assert.equal((await pickup(accountQr, account, challenge)).status, 409);
  assert.equal(upstreamActions, 0);
  for (const [route, cookie] of [[accountQr, account], [guestQr, guest]]) {
    activeSession = sessionId;
    state = "EXPIRED";
    assert.deepEqual(await (await pickup(route, cookie, { action: "view" })).json(), { state: "waiting", sessionId });
    const challengeResponse = await pickup(route, cookie, challenge);
    assert.equal(challengeResponse.status, 202);
    const { proof } = await challengeResponse.json();
    const replace = { action: "replace", sessionId, challengeId, proof, otp: "012345", requestId };
    assert.equal((await call(route, cookie, replace)).status, 409);
    assert.deepEqual(await (await pickup(route, cookie, replace)).json(), { state: "replaced" });
    const latest = await (await pickup(route, cookie, { action: "view" })).json();
    assert.equal(latest.sessionId, replacementId);
    assert.equal(latest.qrToken, qrToken);
  }
  assert.equal(upstreamActions, 4);
});
