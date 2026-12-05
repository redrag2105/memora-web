import assert from "node:assert/strict";
import test from "node:test";
import { POST } from "../app/api/account/memory/pin/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const id = "0bbdc53c-b9a2-4dd7-92b6-1ae0bd164b82";
const origin = "https://web.example";
const secret = Buffer.alloc(32, 47);
const card = {
  id, ringItemId: "b58b03cb-1bd9-4d94-945e-cc74ff0bec2a", status: "ACTIVE",
  isOwner: true, hasPin: false, isLocked: false, createdAt: "2026-12-02T12:00:00Z",
};

test("PIN settings verify scope and card state before submitting the exact setup or change payload", async (t) => {
  const settings = {
    MEMORA_ACCOUNT_API_BASE_URL: "https://fixture.example/api/v1",
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"),
    MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_MEMORY_PIN_SETTINGS: "true",
  };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const now = Date.now();
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "fixture-token", accessExpiresAt: now + 60_000, expiresAt: now + 60_000,
    cookies: [{ name: "refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret)}`;
  const calls = [];
  let upstreamCard = card;
  let rejectPin = false;
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    assert.equal(url.origin, "https://fixture.example");
    assert.equal(url.search, "");
    const headers = new Headers(init.headers);
    assert.equal(headers.get("Authorization"), "Bearer fixture-token");
    assert.equal(headers.get("Cookie"), null);
    calls.push({ path: url.pathname, method: init.method, body: init.body && JSON.parse(init.body) });
    if (url.pathname.endsWith("/pin")) {
      if (rejectPin) return Response.json({ message: "upstream-private" }, { status: 401 });
      return Response.json({ data: { success: true, message: "upstream-private", updatedAt: card.createdAt } });
    }
    return Response.json({ data: upstreamCard });
  });
  const setup = { cardId: id, action: "setup", pin: "000012" };
  const change = { cardId: id, action: "change", currentPin: "000012", newPin: "3456" };
  const request = (body, { session = cookie, from = origin } = {}) => POST(new Request(origin + "/api/account/memory/pin", {
    method: "POST", headers: { Origin: from, Cookie: session, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));

  process.env.MEMORA_MEMORY_PIN_SETTINGS = "false";
  assert.equal((await request(setup)).status, 404);
  process.env.MEMORA_MEMORY_PIN_SETTINGS = "true";
  assert.equal((await request(setup, { from: "https://other.example" })).status, 403);
  assert.equal((await request(setup, { session: "" })).status, 401);
  assert.equal((await request({ ...setup, pin: "12" })).status, 400);
  assert.deepEqual(calls, []);

  upstreamCard = { ...card, isOwner: false };
  assert.equal((await request(setup)).status, 404);
  upstreamCard = { ...card, status: "PENDING" };
  assert.equal((await request(setup)).status, 409);
  upstreamCard = { ...card, isLocked: true };
  assert.equal((await request(setup)).status, 409);
  assert.equal(calls.filter(({ path }) => path.endsWith("/pin")).length, 0);

  upstreamCard = card;
  const response = await request(setup);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { success: true });
  assert.deepEqual(calls.at(-1), { path: `/api/v1/memory/cards/${id}/pin`, method: "POST", body: { pin: "000012" } });

  upstreamCard = { ...card, hasPin: true };
  assert.equal((await request(setup)).status, 409);
  rejectPin = true;
  const rejected = await request(change);
  assert.equal(rejected.status, 400);
  assert.equal((await rejected.text()).includes("upstream-private"), false);
  rejectPin = false;
  assert.equal((await request(change)).status, 200);
  assert.deepEqual(calls.at(-1), { path: `/api/v1/memory/cards/${id}/pin`, method: "PUT", body: { currentPin: "000012", newPin: "3456" } });
});
