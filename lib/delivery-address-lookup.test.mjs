import assert from "node:assert/strict";
import test from "node:test";
import { POST as memberLookup } from "../app/api/account/orders/delivery-address/route.ts";
import { POST as guestLookup } from "../app/api/guest/orders/delivery-address/route.ts";
import { POST as guestCartLookup } from "../app/api/guest/cart/delivery-address/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";
import { guestSessionCookie } from "../server/guest/session.ts";

const origin = "https://customer.example.test";
const gateway = "https://gateway.example.test/api/v1";
const guestToken = "ga_" + "g".repeat(43);
const cartToken = "gs_" + "c".repeat(43);
const point = { latitude: 10.776, longitude: 106.701 };
const address = "12 Nguyễn Huệ, Phường Sài Gòn";
const refId = "place/A+b?details=x";

function fixture(t) {
  const secret = Buffer.alloc(32, 85);
  const config = {
    MEMORA_ACCOUNT_API_BASE_URL: gateway, MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true", MEMORA_GUEST_CART: "true",
  };
  for (const [name, value] of Object.entries(config)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => previous === undefined ? delete process.env[name] : process.env[name] = previous);
  }
  const now = Date.now();
  const account = ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken: "account-fixture", accessExpiresAt: now + 60_000, expiresAt: now + 90_000,
    cookies: [{ name: "refresh", value: "unused", path: "/api/v1/auth", httpOnly: true }],
  }, secret);
  const guest = guestOrderCookie({ kind: "access", credential: guestToken, expiresAt: now + 60_000,
    identityId: "dd16df81-06d0-4a32-a40e-b7ac493b9f50" }, secret, true).split(";")[0];
  const challenge = guestOrderCookie({ kind: "challenge", credential: "x".repeat(43), expiresAt: now + 60_000 }, secret, true).split(";")[0];
  const cart = guestSessionCookie({ token: cartToken, expiresAt: now + 60_000 }, secret, true).split(";")[0];
  const expiredCart = guestSessionCookie({ token: cartToken, expiresAt: now - 1 }, secret, true).split(";")[0];
  return { account, guest, challenge, cart, expiredCart };
}

function send(input, { scope = "account", cookie, source = origin, query = "" } = {}) {
  const route = scope === "account" ? memberLookup : scope === "guest-cart" ? guestCartLookup : guestLookup;
  const path = scope === "guest-cart" ? "/api/guest/cart" : `/api/${scope}/orders`;
  return route(new Request(`${origin}${path}/delivery-address${query}`, {
    method: "POST", headers: { Origin: source, Cookie: cookie ?? "", "Content-Type": "application/json",
      Authorization: "Bearer spoofed", "X-Guest-Access": "spoofed", "X-Guest-Session": "spoofed" },
    body: JSON.stringify(input),
  }));
}

function api(data, status = 200) {
  return Response.json({ statusCode: status, data }, { status });
}

test("the address picker reads wards, account suggestions and one exact place without exposing credentials or coordinates", async (t) => {
  const { account, guest } = fixture(t);
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    assert.equal(options.cache, "no-store");
    assert.equal(headers.get("cookie"), null);
    assert.equal(headers.get("x-guest-access"), null);
    calls.push(url);
    if (url === `${gateway}/delivery-areas/wards`) {
      assert.equal(headers.get("authorization"), null);
      return api({ provinceCode: "12", wards: [{ code: "18700", name: "Sài Gòn", nameWithType: "Phường Sài Gòn" }],
        attribution: "Administrative data provided by VietMap", version: "2026-12-06" });
    }
    assert.equal(headers.get("authorization"), "Bearer account-fixture");
    if (url.includes("/suggestions?")) {
      assert.deepEqual(Object.fromEntries(new URL(url).searchParams), { text: "12 Nguyễn Huệ", wardCode: "18700" });
      return api({ items: [{ refId, display: address, provinceCode: "12", oldDisplay: "Quận 1", debug: "private" }] });
    }
    assert.equal(url, `${gateway}/delivery-addresses/places/${encodeURIComponent(refId)}`);
    return api({ ...point, display: address, provinceCode: "12", inServiceArea: true, roadDistanceKm: 2.18 });
  });
  const cookie = `${account}; ${guest}`;
  const wards = await send({ action: "wards" }, { cookie });
  assert.equal(wards.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await wards.json(), { result: "wards", wards: [{ code: "18700", nameWithType: "Phường Sài Gòn" }],
    attribution: "Administrative data provided by VietMap" });
  assert.deepEqual(await (await send({ action: "suggest", text: " 12 Nguyễn Huệ ", wardCode: "18700" }, { cookie })).json(),
    { result: "suggestions", items: [{ refId, display: address, oldDisplay: "Quận 1" }] });
  assert.deepEqual(await (await send({ action: "place", refId }, { cookie })).json(),
    { result: "coverage", display: address, coverage: "served", roadDistanceKm: 2.18 });
  assert.equal(calls.length, 3);
});

test("guest reverse lookup uses only a verified guest credential and preserves negative or unconfirmed coverage", async (t) => {
  const { account, guest, challenge } = fixture(t);
  let result = { display: address, provinceCode: "12", outOfAreaReason: "TOO_FAR", roadDistanceKm: 82 };
  const upstream = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.deepEqual(Object.fromEntries(new URL(url).searchParams), { latitude: String(point.latitude), longitude: String(point.longitude) });
    assert.equal(new URL(url).pathname, "/api/v1/delivery-addresses/reverse");
    const headers = new Headers(options.headers);
    assert.equal(headers.get("authorization"), null);
    assert.equal(headers.get("x-guest-access"), guestToken);
    return api(result);
  });
  const reverse = { action: "reverse", ...point };
  assert.equal((await send(reverse, { scope: "guest", cookie: `${account}; ${challenge}` })).status, 401);
  assert.equal((await send(reverse, { scope: "guest", cookie: account })).status, 401);
  assert.equal(upstream.mock.callCount(), 0);
  const read = () => send(reverse, { scope: "guest", cookie: `${account}; ${guest}` });
  assert.deepEqual(await (await read()).json(), { result: "coverage", display: address, coverage: "TOO_FAR", roadDistanceKm: 82 });
  result = { display: address, provinceCode: "12", outOfAreaReason: "ROUTING_UNAVAILABLE" };
  assert.equal((await (await read()).json()).coverage, "ROUTING_UNAVAILABLE");
  result = { display: "Outside", provinceCode: "10", inServiceArea: true };
  assert.equal((await (await read()).json()).coverage, "unconfirmed");
});

test("pre-checkout lookup requires an existing guest cart session and forwards only its credential", async (t) => {
  const { account, guest, cart, expiredCart } = fixture(t);
  const calls = [];
  const upstream = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.ok(url.startsWith(gateway));
    const { pathname } = new URL(url);
    const headers = new Headers(options.headers);
    assert.equal(headers.get("authorization"), null);
    assert.equal(headers.get("x-guest-access"), null);
    assert.equal(headers.get("x-guest-session"), pathname.endsWith("/wards") ? null : cartToken);
    assert.equal(headers.get("cookie"), null);
    assert.equal(options.cache, "no-store");
    calls.push(pathname);
    if (pathname.endsWith("/wards")) return api({ provinceCode: "12", wards: [{ code: "18700", nameWithType: "Phường Sài Gòn" }],
      attribution: "VietMap" });
    if (pathname.endsWith("/suggestions")) return api({ items: [{ refId, display: address, provinceCode: "12" }] });
    if (pathname.includes("/places/")) return api({ ...point, display: address, provinceCode: "12", inServiceArea: true });
    return api({ display: address, provinceCode: "12", outOfAreaReason: "OFF_ROAD" });
  });
  const lookup = (input, cookie = `${cart}; ${guest}; ${account}`, source) => send(input, { scope: "guest-cart", cookie, source });
  const search = { action: "suggest", text: "Nguyễn Huệ", wardCode: "18700" };
  assert.equal((await lookup(search, "")).status, 401);
  assert.equal((await lookup(search, `${guest}; ${account}`)).status, 401);
  assert.equal((await lookup(search, expiredCart)).status, 401);
  assert.equal((await lookup(search, cart, "https://other.example")).status, 403);
  const configuredSecret = process.env.MEMORA_ACCOUNT_SESSION_SECRET;
  delete process.env.MEMORA_ACCOUNT_SESSION_SECRET;
  assert.equal((await lookup(search)).status, 404);
  process.env.MEMORA_ACCOUNT_SESSION_SECRET = configuredSecret;
  assert.equal(upstream.mock.callCount(), 0);

  assert.equal((await lookup({ action: "wards" })).status, 200);
  const response = await lookup(search);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("set-cookie"), null);
  assert.deepEqual(await response.json(), { result: "suggestions", items: [{ refId, display: address }] });
  assert.deepEqual(await (await lookup({ action: "place", refId })).json(), { result: "coverage", display: address, coverage: "served" });
  assert.equal((await (await lookup({ action: "reverse", ...point })).json()).coverage, "OFF_ROAD");
  assert.deepEqual(calls, ["/api/v1/delivery-areas/wards", "/api/v1/delivery-addresses/suggestions",
    `/api/v1/delivery-addresses/places/${encodeURIComponent(refId)}`, "/api/v1/delivery-addresses/reverse"]);
});

test("cross-origin, path escapes, malformed locations and untrusted response shapes fail without forwarding private errors", async (t) => {
  const { account } = fixture(t);
  let failure = api({ message: "private URL", raw: "storage credentials" }, 429);
  const upstream = t.mock.method(globalThis, "fetch", async () => failure);
  const read = (input, extra = {}) => send(input, { cookie: account, ...extra });
  assert.equal((await read({ action: "wards" }, { source: "https://other.example" })).status, 403);
  assert.equal((await read({ action: "wards" }, { query: "?forward=host" })).status, 403);
  assert.equal((await read({ action: "place", refId: ".." })).status, 400);
  assert.equal((await read({ action: "reverse", latitude: 91, longitude: 1 })).status, 400);
  assert.equal((await read({ action: "reverse", latitude: 0, longitude: 0 })).status, 400);
  assert.equal((await read({ action: "suggest", text: "abc", wardCode: "not-a-ward" })).status, 400);
  assert.equal(upstream.mock.callCount(), 0);
  const limited = await read({ action: "place", refId });
  assert.equal(limited.status, 429);
  assert.doesNotMatch(await limited.text(), /private URL|storage credentials/);
  failure = api({ items: [{ refId, display: address, provinceCode: "99" }] });
  assert.equal((await read({ action: "suggest", text: "abc" })).status, 502);
  failure = api({ display: address, provinceCode: "12", latitude: 99, longitude: 10, inServiceArea: true });
  assert.equal((await read({ action: "place", refId })).status, 502);
});
