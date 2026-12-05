import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST } from "../app/api/account/consultation/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const base = "http://127.0.0.1:4010/api/v1";
const origin = "https://web.example";
const secret = "c4".repeat(32);
const thread = "986f32a9-9fd5-46e3-aa4d-9a83119f7127";
const message = "e9f60d3d-ee79-422a-9d89-9c4a5a0c9442";
const at = "2026-12-03T03:00:00Z";
const answer = { messageId: message, answer: "Ask about your ring.", answered: true, clarifyingQuestion: null };

function setup(t) {
  const settings = {
    MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_SESSION_SECRET: secret,
    MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_AI_CONSULTATION: "true",
  };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const expiry = Date.now() + 300000;
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "fixture-bearer", accessExpiresAt: expiry, expiresAt: expiry,
    cookies: [{ name: "upstream_refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, Buffer.from(secret, "hex"))}`;
  const calls = [];
  let status = 200;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.ok(url.startsWith(base));
    const method = init.method ?? "GET";
    const path = url.slice(base.length);
    calls.push([method, path, init.body ? JSON.parse(init.body) : undefined]);
    const headers = new Headers(init.headers);
    assert.equal(headers.get("Authorization"), "Bearer fixture-bearer");
    assert.equal(headers.get("X-Guest-Session"), null);
    assert.equal(headers.get("Cookie"), null);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    assert.equal(init.credentials, "omit");
    assert.ok(init.signal instanceof AbortSignal);
    if (status !== 200) return Response.json({ message: "private upstream error" }, { status });
    const success = (data, statusCode = 200) => Response.json({ statusCode, message: "Success", data }, { status: statusCode });
    if (path === "/ai/conversations?limit=20") {
      return success({ items: [{ id: thread, title: null, status: "ACTIVE", startedAt: at, lastMessageAt: null, ownerId: "private" }], nextCursor: "opaque-next" });
    }
    if (path === `/ai/conversations/${thread}/messages?limit=30&cursor=opaque-next`) {
      return success({ items: [{ id: message, role: "ASSISTANT", content: "Hello", clarifyingQuestion: "What size?", createdAt: at,
        references: [{ title: "private" }], rawUrl: "private" }], nextCursor: null });
    }
    if (method === "POST" && path === "/ai/conversations") return success({ conversationId: thread, startedAt: at, guestToken: "private" }, 201);
    if (method === "POST" && path === `/ai/conversations/${thread}/messages`) {
      return success({ ...answer, actions: [{ type: "LINK", code: "VIEW_ORDERS", href: "private" }], references: [{ title: "private" }] }, 201);
    }
    assert.fail(`Unexpected request ${method} ${path}`);
  });
  return {
    calls,
    setStatus(value) { status = value; },
    read(query = "", auth = cookie) {
      return GET(new Request(`${origin}/api/account/consultation?${query}`, { headers: { Cookie: auth, Authorization: "Bearer injected", "X-Guest-Session": "injected" } }));
    },
    write(body, requestOrigin = origin, auth = cookie) {
      return POST(new Request(`${origin}/api/account/consultation`, { method: "POST", headers: {
        Cookie: auth, Origin: requestOrigin, "Content-Type": "application/json", "X-Guest-Session": "injected",
      }, body: JSON.stringify(body) }));
    },
  };
}

test("feature flag, signed-in cookie, same-origin writes and strict selectors gate all consultation calls", async (t) => {
  const { read, write, calls } = setup(t);
  process.env.MEMORA_ACCOUNT_AI_CONSULTATION = "false";
  assert.equal((await read()).status, 404);
  process.env.MEMORA_ACCOUNT_AI_CONSULTATION = "true";
  assert.equal((await read("", "")).status, 401);
  assert.equal((await write({ action: "create" }, "https://other.example")).status, 403);
  assert.equal((await write({ action: "create", title: "private" })).status, 400);
  assert.equal((await write({ action: "send", conversationId: thread, question: "x".repeat(2001) })).status, 400);
  for (const bad of ["conversation=../orders", "cursor=x&cursor=y", "host=untrusted"]) assert.equal((await read(bad)).status, 400);
  assert.deepEqual(calls, []);
});

test("owner-scoped conversation and forward-cursor history strip all protocol extras", async (t) => {
  const { read, calls } = setup(t);
  const list = await read();
  assert.equal(list.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await list.json(), {
    items: [{ id: thread, title: null, status: "ACTIVE", startedAt: at, lastMessageAt: null }], nextCursor: "opaque-next",
  });
  assert.deepEqual(await (await read(`conversation=${thread}&cursor=opaque-next`)).json(), {
    items: [{ id: message, role: "ASSISTANT", content: "Hello", clarifyingQuestion: "What size?", createdAt: at }], nextCursor: null,
  });
  assert.deepEqual(calls.map(([method, path]) => [method, path]), [
    ["GET", "/ai/conversations?limit=20"], ["GET", `/ai/conversations/${thread}/messages?limit=30&cursor=opaque-next`],
  ]);
});

test("creates conversations without storing a private question as title and sends the exact validated message", async (t) => {
  const { write, calls } = setup(t);
  assert.deepEqual(await (await write({ action: "create" })).json(), { conversationId: thread, startedAt: at });
  const response = await write({ action: "send", conversationId: thread, question: " Ring size? " });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), answer);
  assert.deepEqual(calls, [
    ["POST", "/ai/conversations", {}], ["POST", `/ai/conversations/${thread}/messages`, { question: "Ring size?" }],
  ]);
});

test("auth, owner denial, rate limits and uncertain writes use safe local messages without replay", async (t) => {
  const { write, read, setStatus, calls } = setup(t);
  setStatus(401);
  assert.equal((await read()).status, 401);
  setStatus(404);
  assert.equal((await read(`conversation=${thread}`)).status, 404);
  for (const status of [429, 503, 504]) {
    setStatus(status);
    const response = await write({ action: "send", conversationId: thread, question: "What size?" });
    assert.equal(response.status, status);
    const payload = await response.text();
    assert.doesNotMatch(payload, /private upstream/);
    if (status >= 500) assert.match(payload, /check the conversation/i);
  }
  assert.equal(calls.length, 5);
});
