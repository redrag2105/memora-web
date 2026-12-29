import assert from "node:assert/strict";
import test from "node:test";
import { POST } from "../app/api/guest/session/route.ts";
import { guestSessionCookie, readGuestSession, readGuestSessionOffer } from "../server/guest/session.ts";

const secret = Buffer.alloc(32, 8);
const origin = "https://memora.example.invalid";
const baseUrl = "https://guest-api.example.invalid/api/v1";
const token = "gs_" + "a".repeat(43);
const replacement = "gs_" + "b".repeat(43);
const now = Date.parse("2026-12-04T05:00:00Z");
const deadline = now + 600_000;
const offer = (credential = token) => ({
  statusCode: 201,
  data: { guestSessionToken: credential, expiresAt: new Date(deadline).toISOString() },
});

test("guest cookie seals the exact anonymous token, expires and rejects another secret or duplicate cookie", () => {
  const session = readGuestSessionOffer(offer(), now);
  const header = guestSessionCookie(session, secret, true, now);
  const cookie = header.split(";")[0];
  assert.equal(header.includes(token), false);
  assert.match(header, /Path=\/api\/guest; Max-Age=600; HttpOnly; Secure; SameSite=Lax$/);
  assert.deepEqual(readGuestSession(cookie, secret, now), { token, expiresAt: deadline });
  assert.equal(readGuestSession(cookie, secret, deadline), null);
  assert.equal(readGuestSession(cookie, Buffer.alloc(32, 3), now), null);
  assert.equal(readGuestSession(`${cookie}; ${cookie}`, secret, now), null);
  assert.throws(() => readGuestSessionOffer(offer("ga_" + "a".repeat(43)), now));
  assert.throws(() => readGuestSessionOffer(offer(), deadline));
});

test("session route creates on demand, reuses existing guest credential and restarts only on explicit request", async (t) => {
  t.mock.method(Date, "now", () => now);
  const settings = {
    MEMORA_ACCOUNT_API_BASE_URL: baseUrl, MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"),
    MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_GUEST_CART: "true",
  };
  const before = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  let claimCount = 0;
  const mock = t.mock.method(globalThis, "fetch", async (url, request) => {
    assert.equal(url, baseUrl + "/identities/guest/sessions");
    assert.equal(request.method, "POST");
    assert.equal(request.credentials, "omit");
    assert.equal(new Headers(request.headers).get("Cookie"), null);
    assert.equal(new Headers(request.headers).get("Authorization"), null);
    claimCount++;
    return Response.json(offer(claimCount === 1 ? token : replacement), { status: 201 });
  });
  const request = (cookie = "", query = "", host = origin) => POST(new Request(origin + "/api/guest/session" + query, {
    method: "POST", headers: { origin: host, cookie },
  }));
  assert.equal((await request("", "", "https://elsewhere.example.invalid")).status, 403);
  assert.equal((await request("", "?restart=1&restart=1")).status, 400);
  assert.equal((await POST(new Request(origin + "/api/guest/session", {
    method: "POST", headers: { origin }, body: "unexpected",
  }))).status, 400);
  assert.equal(mock.mock.callCount(), 0);

  const first = await POST(new Request(origin + "/api/guest/session", {
    method: "POST", headers: { origin }, duplex: "half",
    body: new ReadableStream({ start(controller) { controller.close(); } }),
  }));
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("cache-control"), "private, no-store");
  const { cartSession, ...state } = await first.json();
  assert.match(cartSession, /^[a-f0-9]{64}$/);
  assert.deepEqual(state, { ready: true });
  const cookie = first.headers.get("Set-Cookie").split(";")[0];
  assert.equal(readGuestSession(cookie, secret, now).token, token);

  const unchanged = await request(cookie);
  assert.equal(unchanged.status, 200);
  assert.equal(unchanged.headers.get("Set-Cookie"), null);
  assert.equal(claimCount, 1);
  const restarted = await request(cookie, "?restart=1");
  assert.equal(restarted.status, 200);
  assert.equal(readGuestSession(restarted.headers.get("Set-Cookie").split(";")[0], secret, now).token, replacement);
  assert.equal(claimCount, 2);
});
