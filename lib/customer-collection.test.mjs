import assert from "node:assert/strict";
import test from "node:test";
import { GET as getMemory } from "../app/api/account/memory/route.ts";
import { GET as getOrders } from "../app/api/account/orders/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { collectionFailure, readCollectionIssue } from "./customer-collection.ts";
import { guestOrderSyncHref } from "./guest-order-sync.ts";

const secret = "61".repeat(32);
const time = "2026-12-10T00:00:00.000Z";
const card = {
  id: "1a5acf85-1a26-4746-886a-86907f96208c", ringItemId: "ad6095d0-6929-4317-9418-1e00de6275d3",
  createdAt: time, status: "PENDING", hasPin: false, isLocked: false,
};
const orderList = "/orders?page=1&limit=12";
const memoryList = "/memory/cards?page=1&limit=12";
const missing = { message: "Actor customer identity id is required", code: "BAD_REQUEST" };
const envelope = (data, meta) => ({ statusCode: 200, data, ...(meta && { meta }) });
const response = (data, status = 200) => Response.json(data, { status });

function setup(t) {
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: "https://fixture.example/api/v1", MEMORA_ACCOUNT_SESSION_SECRET: secret,
    MEMORA_ACCOUNT_ORIGIN: "https://web.example" };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const expiresAt = Date.now() + 300_000;
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "fixture-access", accessExpiresAt: expiresAt, expiresAt,
    cookies: [{ name: "fixture_refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, Buffer.from(secret, "hex"))}`;
  const requests = [];
  const upstream = new Map();
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const target = new URL(url);
    const path = target.pathname.slice("/api/v1".length) + target.search;
    requests.push(path);
    assert.equal(new Headers(init.headers).get("Authorization"), "Bearer fixture-access");
    assert.equal(init.cache, "no-store");
    const handler = upstream.get(path);
    assert.ok(handler, path);
    return handler();
  });
  const read = (collection, query = "", signedIn = true) => (collection === "orders" ? getOrders : getMemory)(
    new Request(`https://web.example/api/account/${collection}${query}`, { headers: signedIn ? { Cookie: cookie } : {} }),
  );
  return { read, requests, upstream };
}

for (const [collection, list] of [["orders", orderList], ["memory", memoryList]]) {
  test(`${collection} classifies identity only from the confirmed Gateway contract`, async (t) => {
    const { read, requests, upstream } = setup(t);
    assert.equal((await read(collection, "", false)).status, 401);
    assert.deepEqual(requests, []);
    upstream.set(list, () => response(missing, 400));
    function identity(data) {
      upstream.set("/identities/me", () => response(envelope(data)));
    }
    identity({ primary: null, guestOrderSync: { status: "NONE" }, private: "do-not-expose" });
    const noIdentity = await read(collection);
    assert.equal(noIdentity.status, 403);
    assert.equal(noIdentity.headers.get("Cache-Control"), "private, no-store");
    const body = await noIdentity.json();
    assert.equal(readCollectionIssue(noIdentity.status, body), "identity");
    assert.doesNotMatch(JSON.stringify(body), /do-not-expose|Actor customer/);
    assert.deepEqual(requests.splice(0), [list, "/identities/me"]);

    identity({ primary: null, guestOrderSync: { status: "PENDING" } });
    const pending = await read(collection);
    assert.equal(pending.status, 409);
    assert.equal(readCollectionIssue(pending.status, await pending.json()), "guest-sync");
    assert.deepEqual(requests.splice(0), [list, "/identities/me"]);

    for (const data of [{ primary: null }, { primary: { id: card.id }, guestOrderSync: { status: "NONE" } }]) {
      identity(data);
      const unknown = await read(collection);
      assert.equal(unknown.status, 502);
      assert.equal((await unknown.json()).code, collectionFailure.upstream);
    }
    upstream.set("/identities/me", () => response({}, 401));
    assert.equal((await read(collection)).status, 401);
    requests.length = 0;

    upstream.set(list, () => response({ code: "BAD_REQUEST", message: "Invalid page" }, 400));
    assert.equal((await read(collection)).status, 502);
    assert.deepEqual(requests.splice(0), [list]);
    upstream.set(list, () => response({ code: "CONFLICT", message: "GUEST_ORDER_SYNC_REQUIRED" }, 409));
    const conflict = await read(collection, collection === "orders" ? "?history=complete" : "");
    assert.equal(conflict.status, 409);
    assert.equal((await conflict.json()).code, "GUEST_ORDER_SYNC_REQUIRED");
    assert.deepEqual(requests, [list]);
  });

  test(`${collection} keeps permission and transport failures separate from an empty result`, async (t) => {
    const { read, requests, upstream } = setup(t);
    for (const [status, expected] of [[401, "signed-out"], [403, "forbidden"], [404, "forbidden"], [503, "upstream"]]) {
      upstream.set(list, () => response({ message: "private upstream error" }, status));
      const result = await read(collection);
      const body = await result.json();
      assert.equal(readCollectionIssue(result.status, body), expected);
      assert.doesNotMatch(JSON.stringify(body), /private upstream error/);
    }
    upstream.set(list, () => { throw new DOMException("Connection timed out", "TimeoutError"); });
    const timedOut = await read(collection);
    assert.equal((await timedOut.json()).code, collectionFailure.network);
    for (const invalid of [{ data: null }, envelope([], { page: 2, totalPages: 0 }), envelope([], { page: 1, total: 1, totalPages: 0 })]) {
      upstream.set(list, () => response(invalid));
      const result = await read(collection);
      assert.equal(result.status, 502);
      assert.equal((await result.json()).code, collectionFailure.invalid);
    }
    upstream.set(list, () => response(envelope([], { page: 1, totalPages: 0 })));
    const empty = await read(collection);
    assert.equal(empty.status, 200);
    assert.deepEqual(await empty.json(), { [collection === "orders" ? "orders" : "cards"]: [], page: 1, totalPages: 0 });
    assert.ok(requests.every((path) => path === list));
  });
}

test("an out-of-range Memory page and a pending card are distinguishable and a denied detail stays protected", async (t) => {
  const { read, requests, upstream } = setup(t);
  upstream.set(memoryList, () => response(envelope([card], { page: 1, totalPages: 1 })));
  upstream.set("/memory/cards?page=3&limit=12", () => response(envelope([], { page: 3, totalPages: 1 })));
  assert.equal((await (await read("memory")).json()).cards[0].status, "PENDING");
  assert.deepEqual(await (await read("memory", "?page=3")).json(), { cards: [], page: 3, totalPages: 1 });

  const detail = `/memory/cards/${card.id}`;
  upstream.set(detail, () => response(missing, 403));
  const denied = await read("memory", `?card=${card.id}`);
  assert.equal(denied.status, 404);
  assert.deepEqual(requests, [memoryList, "/memory/cards?page=3&limit=12", detail]);
});

test("guest sync uses the existing validated return intent for each collection", () => {
  for (const destination of ["/order-status", "/account/memory?page=2"]) {
    const link = new URL(guestOrderSyncHref(destination), "https://web.example");
    assert.equal(link.pathname, "/profile/guest-orders");
    assert.equal(link.searchParams.get("next"), destination);
  }
  assert.equal(guestOrderSyncHref("//example.com"), "/profile/guest-orders");
});
