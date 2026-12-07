import assert from "node:assert/strict";
import test from "node:test";
import { POST as accountAddress } from "../app/api/account/orders/delivery-address/route.ts";
import { GET as accountGet, POST as accountPost } from "../app/api/account/orders/delivery-recipient/route.ts";
import { POST as guestAddress } from "../app/api/guest/orders/delivery-address/route.ts";
import { GET as guestGet, POST as guestPost } from "../app/api/guest/orders/delivery-recipient/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";

const origin = "https://customer.example.test";
const base = "https://gateway.example.test/api/v1";
const orderId = "0ec7dafe-961a-4cf3-9b75-c00f68868614";
const appointmentId = "337de330-4d60-44aa-9f91-93611b4dc3e1";
const otherAppointmentId = "e117865c-1c3a-4036-a57f-4b82e3514a47";
const attemptId = "87e3bd9a-eb6d-4d13-b57b-ae4a97eb2e06";
const guestToken = "ga_" + "g".repeat(43);
const recipient = { name: "Synthetic Recipient", phone: "+84 900 000 001" };
const refId = "vietmap/place+address?one";
const selected = { display: "12 Nguyễn Huệ, Phường Sài Gòn", houseNumber: "12", street: "Nguyễn Huệ",
  ward: "Phường Sài Gòn", wardCode: "18700", provinceCode: "12", latitude: 10.776, longitude: 106.701, inServiceArea: true };

function setup(t) {
  const now = Date.parse("2026-12-10T02:00:00Z");
  const secret = Buffer.from("c1".repeat(32), "hex");
  t.mock.method(Date, "now", () => now);
  for (const [key, value] of Object.entries({ MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true", MEMORA_PRODUCTION: "true" })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const account = ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken: "local-account-bearer", accessExpiresAt: now + 600_000, expiresAt: now + 900_000,
    cookies: [{ name: "refreshToken", value: "local-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret);
  const guest = guestOrderCookie({ kind: "access", credential: guestToken, expiresAt: now + 600_000, identityId: attemptId }, secret, true, now).split(";")[0];
  const guestWithoutIdentity = guestOrderCookie({ kind: "access", credential: guestToken, expiresAt: now + 600_000 }, secret, true, now).split(";")[0];
  const challenge = guestOrderCookie({ kind: "challenge", credential: "x".repeat(43), expiresAt: now + 300_000 }, secret, true, now).split(";")[0];
  return { account, guest, challenge, guestWithoutIdentity };
}

function call(route, scope, cookie, input, source = origin) {
  const pathname = `/api/${scope}/orders/delivery-recipient`;
  return route(new Request(origin + pathname + (input ? "" : `?order=${orderId}`), {
    method: input ? "POST" : "GET", headers: { Origin: source, Cookie: cookie, "Content-Type": "application/json" },
    body: input && JSON.stringify({ orderId, expectedAppointmentId: appointmentId, attemptId, recipient, ...input }),
  }));
}

async function checkAddress(scope, cookie) {
  const route = scope === "guest" ? guestAddress : accountAddress;
  const response = await route(new Request(`${origin}/api/${scope}/orders/delivery-address`, {
    method: "POST", headers: { Origin: origin, Cookie: cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "place", refId, forChange: true }),
  }));
  assert.equal(response.status, 200);
  return response.json();
}

function response(data, status = 200) { return Response.json({ statusCode: status, data }, { status }); }
function order(overrides) {
  return response({ id: orderId, fulfillmentMode: "DELIVERY", status: "READY_FOR_HANDOVER", items: [{ personalizationPackage: "NONE" }], ...overrides });
}
function handover(overrides) {
  return response({ orderStatus: "READY_FOR_HANDOVER", status: "NOT_STARTED", handoverStatus: "NOT_STARTED",
    deliveryAppointment: { appointmentId, date: "2026-12-12", status: "SCHEDULED", latitude: 10, longitude: 106 },
    deliveryRecipient: { name: "Unneeded contact", phone: "0000000000" }, ...overrides });
}

test("the canonical account and guest paths authorize the exact order and submit only the normalized contact change", async (t) => {
  const { account, guest } = setup(t);
  let scope = "account";
  let changes = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    assert.equal(headers.get("Authorization"), scope === "account" ? "Bearer local-account-bearer" : null);
    assert.equal(headers.get("X-Guest-Access"), scope === "guest" ? guestToken : null);
    assert.equal(headers.get("Cookie"), null);
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
    if (url === `${base}/orders/${orderId}`) return order();
    if (url === `${base}/orders/${orderId}/handover`) return handover();
    assert.equal(url, `${base}/orders/${orderId}/delivery-appointment/change-requests`);
    assert.equal(options.method, "POST");
    const body = JSON.parse(options.body);
    assert.match(body.requestId, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
    assert.deepEqual(body, { expectedAppointmentId: appointmentId, requestId: body.requestId, recipient });
    changes++;
    return response({ requestId: body.requestId, appointmentId, status: "PENDING", recipient }, 201);
  });
  for (const [get, post, audience] of [[accountGet, accountPost, "account"], [guestGet, guestPost, "guest"]]) {
    scope = audience;
    const cookie = `${account}; ${guest}`;
    const read = await call(get, scope, cookie);
    assert.equal(read.headers.get("Cache-Control"), "private, no-store");
    assert.deepEqual(await read.json(), { appointment: { appointmentId, date: "2026-12-12" }, change: null });
    const write = await call(post, scope, cookie, { recipient: { ...recipient, name: `  ${recipient.name}  ` } });
    assert.equal(write.status, 200);
    assert.deepEqual(Object.keys(await write.json()), ["requestId", "status"]);
  }
  assert.equal(changes, 2);
});

test("foreign, unverified, personalized guest or changed bookings cannot send a change", async (t) => {
  const { account, guest, challenge, guestWithoutIdentity } = setup(t);
  let detail = {};
  let progress = {};
  const upstream = t.mock.method(globalThis, "fetch", async (url) => {
    if (url === `${base}/orders/${orderId}`) return order(detail);
    if (url === `${base}/orders/${orderId}/handover`) return handover(progress);
    assert.fail("A denied request reached the write endpoint");
  });
  assert.equal((await call(accountPost, "account", account, {}, "https://other.example.test")).status, 403);
  assert.equal((await call(guestPost, "guest", `${account}; ${challenge}`, {})).status, 401);
  assert.equal((await call(guestPost, "guest", `${account}; ${guestWithoutIdentity}`, {})).status, 401);
  assert.equal((await call(accountPost, "account", guest, {})).status, 401);
  assert.equal((await call(accountPost, "account", account, { address: "not in scope" })).status, 400);
  assert.equal(upstream.mock.callCount(), 0);
  detail = { items: [{ personalizationPackage: "FINGERPRINT" }] };
  assert.equal((await call(guestPost, "guest", guest, {})).status, 404);
  detail = { id: otherAppointmentId };
  assert.equal((await call(accountPost, "account", account, {})).status, 404);
  detail = {};
  progress = { deliveryAppointment: { appointmentId: otherAppointmentId, date: "2026-12-12", status: "SCHEDULED" } };
  assert.equal((await call(accountPost, "account", account, {})).status, 409);
  progress = { status: "VERIFIED", handoverStatus: "VERIFIED" };
  assert.equal((await call(accountPost, "account", account, {})).status, 409);
  progress = { deliveryChange: { requestId: attemptId, appointmentId, status: "PENDING" } };
  assert.equal((await call(accountPost, "account", account, {})).status, 409);
});

test("lost commit response recovers the exact durable request and changed contact cannot reuse its receipt", async (t) => {
  const { account } = setup(t);
  let saved;
  let changes = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === `${base}/orders/${orderId}`) return order();
    if (url === `${base}/orders/${orderId}/handover`) return handover({ deliveryChange: saved });
    changes++;
    const { requestId } = JSON.parse(options.body);
    saved = { requestId, appointmentId, status: "PENDING" };
    throw new Error("Transport stopped after commit");
  });
  const recovered = await call(accountPost, "account", account, {});
  assert.equal(recovered.status, 200);
  assert.deepEqual(await recovered.json(), { requestId: saved.requestId, status: "PENDING" });
  const replay = await call(accountPost, "account", account, {});
  assert.equal(replay.status, 200);
  assert.equal((await call(accountPost, "account", account, { recipient: { ...recipient, phone: "+84 900 000 002" } })).status, 409);
  const read = await call(accountGet, "account", account);
  assert.deepEqual(await read.json(), { appointment: null, change: { requestId: saved.requestId, status: "PENDING" } });
  saved.status = "APPROVED";
  const approved = await call(accountPost, "account", account, {});
  assert.deepEqual(await approved.json(), { requestId: saved.requestId, status: "APPROVED" });
  saved.appointmentId = otherAppointmentId;
  const mismatched = await call(accountPost, "account", account, {});
  assert.equal(mismatched.status, 409);
  assert.equal(changes, 1);
});

test("an unknown write stays unconfirmed and an explicit repeat keeps the same upstream request ID", async (t) => {
  const { guest } = setup(t);
  const ids = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === `${base}/orders/${orderId}`) return order();
    if (url === `${base}/orders/${orderId}/handover`) return handover();
    const { requestId } = JSON.parse(options.body);
    ids.push(requestId);
    if (ids.length === 1) throw new Error("No receipt or observable change");
    return response({ requestId, appointmentId, status: "PENDING" }, 201);
  });
  const unknown = await call(guestPost, "guest", guest, {});
  assert.equal(unknown.status, 502);
  assert.equal((await unknown.json()).uncertain, true);
  assert.equal(ids.length, 1);
  assert.equal((await call(guestPost, "guest", guest, {})).status, 200);
  assert.deepEqual(ids, [ids[0], ids[0]]);
});

test("a covered address selected on either order page is rechecked and submitted on the exact booking", async (t) => {
  const { account, guest } = setup(t);
  const ids = [];
  let addressesRead = 0;
  let audience = "account";
  let saved;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    assert.equal(headers.get("Authorization"), audience === "account" ? "Bearer local-account-bearer" : null);
    assert.equal(headers.get("X-Guest-Access"), audience === "guest" ? guestToken : null);
    if (url === `${base}/orders/${orderId}`) return order();
    if (url === `${base}/orders/${orderId}/handover`) return handover({ deliveryChange: saved });
    if (url === `${base}/delivery-addresses/places/${encodeURIComponent(refId)}`) {
      addressesRead++;
      return response(selected);
    }
    assert.equal(url, `${base}/orders/${orderId}/delivery-appointment/change-requests`);
    const body = JSON.parse(options.body);
    assert.deepEqual(body, { requestId: body.requestId, expectedAppointmentId: appointmentId, address: {
      street: "12 Nguyễn Huệ", city: "Ho Chi Minh City", ward: selected.ward, wardCode: selected.wardCode,
      latitude: selected.latitude, longitude: selected.longitude,
    } });
    ids.push(body.requestId);
    saved = { requestId: body.requestId, appointmentId, status: "PENDING" };
    throw new Error("No receipt after the write committed");
  });
  for (const [scope, post] of [["account", accountPost], ["guest", guestPost]]) {
    audience = scope;
    saved = undefined;
    const cookie = `${account}; ${guest}`;
    const result = await checkAddress(scope, cookie);
    assert.equal(result.coverage, "served");
    assert.deepEqual(Object.keys(result), ["result", "display", "coverage", "review"]);
    const command = { address: result.review, recipient: undefined };
    const submitted = await call(post, scope, cookie, command);
    assert.equal(submitted.status, 200);
    assert.deepEqual(await submitted.json(), { requestId: saved.requestId, status: "PENDING" });
    assert.equal((await call(post, scope, cookie, command)).status, 200);
  }
  assert.equal(addressesRead, 4);
  assert.equal(new Set(ids).size, 2);
  assert.equal(ids.length, 2);
});

test("stale coverage, incomplete locations, wrong audience and a lost location never send a proposal", async (t) => {
  const { account, guest } = setup(t);
  let address = response({ ...selected, houseNumber: undefined });
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url === `${base}/orders/${orderId}`) return order();
    if (url === `${base}/orders/${orderId}/handover`) return handover();
    if (url === `${base}/delivery-addresses/places/${encodeURIComponent(refId)}`) return address.clone();
    assert.fail("A stale or unverified address reached the change endpoint");
  });
  assert.equal((await checkAddress("account", account)).review, undefined);
  address = response(selected);
  const { review } = await checkAddress("account", account);
  const command = { address: review, recipient: undefined };
  assert.equal((await call(guestPost, "guest", guest, command)).status, 409);
  assert.equal((await call(accountPost, "account", account, { ...command, expectedAppointmentId: otherAppointmentId })).status, 409);
  address = response({ ...selected, inServiceArea: false, outOfAreaReason: "TOO_FAR" });
  assert.equal((await call(accountPost, "account", account, command)).status, 409);
  address = response({ ...selected, street: "Lê Lợi" });
  assert.equal((await call(accountPost, "account", account, command)).status, 409);
  address = response({}, 404);
  const gone = await call(accountPost, "account", account, command);
  assert.equal(gone.status, 409);
  assert.match((await gone.json()).error, /reviewed address has changed/i);
});
