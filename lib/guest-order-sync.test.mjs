import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST } from "../app/api/account/guest-orders/sync/route.ts";
import { accountDestination } from "./account-destination.ts";
import { guestOrderSyncHref } from "./guest-order-sync.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const origin = "https://customer.example.test";
const base = "https://gateway.example.test/api/v1";
const orderId = "0ec7dafe-961a-4cf3-9b75-c00f68868614";
const identityId = "337de330-4d60-44aa-9f91-93611b4dc3e1";
const requestId = "87e3bd9a-eb6d-4d13-b57b-ae4a97eb2e06";
const path = "/api/account/guest-orders/sync";
const createdAt = "2026-12-10T01:00:00Z";

function configure(t) {
  const secret = Buffer.from("c1".repeat(32), "hex");
  for (const [key, value] of Object.entries({ MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), NODE_ENV: "production" })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  return (accessToken) => ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken, accessExpiresAt: Date.now() + 600_000, expiresAt: Date.now() + 900_000,
    cookies: [{ name: "refreshToken", value: "fixture", path: "/api/v1/auth", httpOnly: true }],
  }, secret);
}

function request(cookie, body, query = "", source = origin) {
  return new Request(origin + path + query, { method: body ? "POST" : "GET",
    headers: { Cookie: cookie, Origin: source, "Content-Type": "application/json", "X-Guest-Access": "ignore-guest" },
    body: body && JSON.stringify(body),
  });
}

function reply(data, meta) { return Response.json({ statusCode: 200, data, meta }); }

test("a paginated account-owned preview requires explicit sync and an exact retry uses only the original request ID", async (t) => {
  const cookie = configure(t);
  const writes = [];
  const order = { id: orderId, orderNo: "ORD-TEST", status: "COMPLETED", totalAmount: 1250000, currency: "VND", ringCount: 1, createdAt };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(new Headers(options.headers).get("Authorization"), "Bearer original");
    assert.equal(new Headers(options.headers).get("X-Guest-Access"), null);
    if (url === `${base}/identities/me`) return reply({ primary: null, guestOrderSync: { status: "PENDING", orderCount: 11 } });
    if (url === `${base}/identities/me/guest-orders?page=2&limit=10`) return reply([order], { page: 2, limit: 10, total: 11, totalPages: 2 });
    assert.equal(url, `${base}/identities/me/guest-orders/sync`);
    writes.push(JSON.parse(options.body));
    if (writes.length === 1) throw new Error("Response lost after commit");
    return reply({ customerIdentityId: identityId, userId: orderId, isPrimaryForUser: true, accountLinkedAt: createdAt });
  });
  const original = cookie("original");
  assert.equal((await GET(request(""))).status, 401);
  assert.deepEqual(await (await GET(request(original))).json(), { status: "PENDING", orderCount: 11 });
  const preview = await GET(request(original, undefined, "?page=2"));
  assert.equal(preview.headers.get("Cache-Control"), "private, no-store");
  const data = await preview.json();
  assert.deepEqual(data.orders, [order]);
  assert.equal(data.total, 11);
  const reviewed = { requestId, review: data.review };
  assert.equal((await POST(request(original, reviewed, "", "https://other.example.test"))).status, 403);
  assert.equal((await POST(request(original, { ...reviewed, guestIdentityId: identityId }))).status, 400);
  assert.equal((await POST(request(cookie("changed-account"), reviewed))).status, 409);
  assert.deepEqual(writes, []);
  assert.equal((await POST(request(original, reviewed))).status, 502);
  assert.deepEqual(await (await POST(request(original, reviewed))).json(), { synced: true });
  assert.deepEqual(writes, [{ requestId }, { requestId }]);
});

test("sync links retain approved return paths through login and reject external destinations", () => {
  const destination = `/order-status?order=${orderId}&notice=${requestId}`;
  const href = guestOrderSyncHref(destination);
  assert.equal(new URL(href, origin).searchParams.get("next"), destination);
  assert.equal(accountDestination(href), href);
  assert.equal(guestOrderSyncHref("//other.example.test"), "/profile/guest-orders");
});
