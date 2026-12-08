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
    MEMORA_MEMORY_PIN_SETTINGS: "false",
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

  delete process.env.MEMORA_ACCOUNT_API_BASE_URL;
  assert.equal((await request(setup)).status, 404);
  process.env.MEMORA_ACCOUNT_API_BASE_URL = settings.MEMORA_ACCOUNT_API_BASE_URL;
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

test("forgot PIN issues a challenge only for the exact active owned card with an existing PIN, including when locked", async (t) => {
  const challengeId = "91a7eae4-bd49-4062-b265-3e61a3f96d2d";
  let upstreamCard = { ...card, hasPin: true, isLocked: true };
  const { request, calls } = resetFixture(t, ({ path }) => path.endsWith("/challenge")
    ? Response.json({ statusCode: 202, data: { challengeId, expiresInSeconds: 300, retryAfterSeconds: 60,
      maskedEmail: "a***@example.test", otp: "private-code", email: "alice@example.test" } }, { status: 202 })
    : Response.json({ data: upstreamCard }));
  const action = { action: "reset-challenge", cardId: id };

  assert.equal((await request(action, { from: "https://elsewhere.example" })).status, 403);
  assert.equal((await request(action, { session: "" })).status, 401);
  assert.equal((await request({ ...action, email: "someone@example.test" })).status, 400);
  assert.equal(calls.length, 0);
  for (const change of [{ id: challengeId }, { isOwner: false }, { status: "DISABLED" }, { hasPin: false }]) {
    upstreamCard = { ...card, hasPin: true, isLocked: true, ...change };
    assert.ok([404, 409].includes((await request(action)).status));
  }
  assert.ok(calls.every(({ method }) => method === undefined));

  upstreamCard = { ...card, hasPin: true, isLocked: true };
  const response = await request(action);
  assert.equal(response.status, 202);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { challengeId, expiresInSeconds: 300, retryAfterSeconds: 60, maskedEmail: "a***@example.test" });
  assert.deepEqual(calls.at(-1), { path: `/api/v1/memory/cards/${id}/pin/reset/challenge`, method: "POST", body: undefined });
});

test("forgot PIN rejects malformed credentials and submits each deliberate reset once", async (t) => {
  const challengeId = "91a7eae4-bd49-4062-b265-3e61a3f96d2d";
  let write = () => Response.json({ message: "private upstream data" }, { status: 401 });
  const { request, calls } = resetFixture(t, ({ method }) => method === "POST" ? write() : Response.json({ data: { ...card, hasPin: true, isLocked: true } }));
  const action = { action: "reset", cardId: id, challengeId, otp: "001234", newPin: "0042" };
  assert.equal((await request({ ...action, otp: "1234" })).status, 400);
  assert.equal((await request({ ...action, newPin: "123X" })).status, 400);
  assert.equal(calls.length, 0);

  const rejected = await request(action);
  assert.equal(rejected.status, 422);
  assert.equal((await rejected.text()).includes("private upstream data"), false);
  assert.deepEqual(calls.at(-1), { path: `/api/v1/memory/cards/${id}/pin/reset`, method: "POST", body: { challengeId, otp: "001234", newPin: "0042" } });

  write = () => { throw new Error("Connection lost after request"); };
  const interrupted = await request(action);
  assert.equal(interrupted.status, 502);
  assert.equal((await interrupted.json()).code, "uncertain");
  assert.equal(calls.filter(({ method }) => method === "POST").length, 2);

  write = () => Response.json({ statusCode: 200, data: { success: true, updatedAt: card.createdAt, newPin: "0042" } });
  const accepted = await request(action);
  assert.equal(accepted.status, 200);
  assert.deepEqual(await accepted.json(), { success: true });
  assert.equal(calls.filter(({ method }) => method === "POST").length, 3);
});

test("forgot PIN reports uncertain delivery and does not expose an unmasked recipient", async (t) => {
  const { request, calls } = resetFixture(t, ({ method }) => method === "POST"
    ? Response.json({ statusCode: 202, data: { challengeId: id, expiresInSeconds: 300, retryAfterSeconds: 60,
      maskedEmail: "alice@example.test" } }, { status: 202 })
    : Response.json({ data: { ...card, hasPin: true } }));
  const response = await request({ action: "reset-challenge", cardId: id });
  assert.equal(response.status, 502);
  const body = await response.json();
  assert.equal(body.code, "uncertain");
  assert.equal(JSON.stringify(body).includes("alice@example.test"), false);
  assert.equal(calls.filter(({ method }) => method === "POST").length, 1);
});

function resetFixture(t, upstream) {
  const settings = {
    MEMORA_ACCOUNT_API_BASE_URL: "https://fixture.example/api/v1", MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"),
    MEMORA_ACCOUNT_ORIGIN: origin,
  };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const accountCookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "fixture-token", accessExpiresAt: Date.now() + 60_000, expiresAt: Date.now() + 90_000,
    cookies: [{ name: "refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret)}`;
  const calls = [];
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    const headers = new Headers(init.headers);
    assert.equal(url.origin, "https://fixture.example");
    assert.equal(url.search, "");
    assert.equal(init.redirect, "error");
    assert.equal(headers.get("Authorization"), "Bearer fixture-token");
    assert.equal(headers.get("Cookie"), null);
    const call = { path: url.pathname, method: init.method, body: init.body && JSON.parse(init.body) };
    calls.push(call);
    return upstream(call);
  });
  const request = (body, { session = accountCookie, from = origin } = {}) => POST(new Request(origin + "/api/account/memory/pin", {
    method: "POST", headers: { Origin: from, Cookie: session, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  return { request, calls };
}
