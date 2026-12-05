import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST } from "../app/api/guest/consultation/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestSessionCookie } from "../server/guest/session.ts";

const base = "http://127.0.0.1:4011/api/v1";
const origin = "https://web.example";
const token = "gs_" + "A".repeat(43);
const secret = Buffer.from("d4".repeat(32), "hex");
const thread = "986f32a9-9fd5-46e3-aa4d-9a83119f7127";
const message = "e9f60d3d-ee79-422a-9d89-9c4a5a0c9442";
const at = "2026-12-03T03:00:00Z";
const answer = { messageId: message, answer: "Consider a plain band.", answered: true, clarifyingQuestion: null };

function setup(t) {
  const settings = {
    MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"),
    MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_GUEST_CONSULTATION: "true",
  };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const expiresAt = Date.now() + 60_000;
  const account = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "fixture-account-token", accessExpiresAt: expiresAt, expiresAt,
    cookies: [{ name: "upstream_refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret)}`;
  const guest = guestSessionCookie({ token, expiresAt }, secret, true).split(";")[0];
  const expired = guestSessionCookie({ token, expiresAt: Date.now() - 1000 }, secret, true).split(";")[0];
  const calls = [];
  let upstreamError;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.ok(url.startsWith(base));
    const headers = new Headers(init.headers);
    assert.equal(headers.get("X-Guest-Session"), token);
    assert.equal(headers.get("Authorization"), null);
    assert.equal(headers.get("Cookie"), null);
    assert.equal(init.credentials, "omit");
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    assert.ok(init.signal instanceof AbortSignal);
    const path = url.slice(base.length);
    calls.push([init.method, path, init.body ? JSON.parse(init.body) : undefined]);
    if (upstreamError) return Response.json({ message: "untrusted upstream detail", token }, { status: upstreamError });
    const success = (data, statusCode = 200) => Response.json({ statusCode, data }, { status: statusCode });
    if (init.method === "GET" && path === "/ai/conversations?limit=20") {
      return success({ items: [{ id: thread, title: "Ring advice", status: "ACTIVE", startedAt: at, lastMessageAt: null, ownerId: "private-owner" }], nextCursor: "next" });
    }
    if (init.method === "GET" && path === `/ai/conversations/${thread}/messages?limit=30&cursor=next`) {
      return success({ items: [{ id: message, role: "ASSISTANT", content: "Consider a plain band.", clarifyingQuestion: null, createdAt: at, rawUrl: "private-link" }], nextCursor: null });
    }
    if (init.method === "POST" && path === "/ai/conversations") return success({ conversationId: thread, startedAt: at, token }, 201);
    if (init.method === "POST" && path === `/ai/conversations/${thread}/messages`) {
      return success({ ...answer, references: [{ title: "private-reference" }] }, 201);
    }
    assert.fail(`Unexpected guest consultation request ${init.method} ${path}`);
  });
  const target = `${origin}/api/guest/consultation`;
  function browserHeaders(cookie) {
    return { Cookie: cookie, Authorization: "Bearer injected", "X-Guest-Session": "client-injected-guest-token" };
  }
  return {
    account, guest, expired, calls,
    failWith(status) { upstreamError = status; },
    read(query = "", cookie = guest) {
      return GET(new Request(`${target}?${query}`, { headers: browserHeaders(cookie) }));
    },
    write(body, requestOrigin = origin) {
      return POST(new Request(target, {
        method: "POST",
        headers: { ...browserHeaders(guest), Origin: requestOrigin, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }));
    },
  };
}

test("anonymous consultation only accepts its enabled scope, live guest cookie and same-origin commands", async (t) => {
  const { read, write, account, expired, calls } = setup(t);
  process.env.MEMORA_GUEST_CONSULTATION = "false";
  assert.equal((await read()).status, 404);
  process.env.MEMORA_GUEST_CONSULTATION = "true";
  assert.equal((await read("", account)).status, 401);
  assert.equal((await read("", expired)).status, 401);
  assert.equal((await read("", "")).status, 401);
  assert.equal((await write({ action: "create" }, "https://other.example")).status, 403);
  assert.equal((await write({ action: "create", title: "private" })).status, 400);
  for (const bad of ["conversation=../orders", "cursor=x&cursor=y", "guestToken=x"]) assert.equal((await read(bad)).status, 400);
  assert.deepEqual(calls, []);
});

test("anonymous consultation reuses the four validated operations without leaking credentials or signed-in history", async (t) => {
  const { read, write, calls, account, guest } = setup(t);
  const list = await read("", account + "; " + guest);
  assert.equal(list.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await list.json(), {
    items: [{ id: thread, title: "Ring advice", status: "ACTIVE", startedAt: at, lastMessageAt: null }], nextCursor: "next",
  });
  const history = await read(`conversation=${thread}&cursor=next`);
  assert.deepEqual(await history.json(), {
    items: [{ id: message, role: "ASSISTANT", content: "Consider a plain band.", clarifyingQuestion: null, createdAt: at }], nextCursor: null,
  });
  const created = await write({ action: "create" });
  assert.equal(created.status, 201);
  assert.deepEqual(await created.json(), { conversationId: thread, startedAt: at });
  assert.deepEqual(await (await write({ action: "send", conversationId: thread, question: "  Can I choose a plain band?  " })).json(), answer);
  assert.deepEqual(calls, [
    ["GET", "/ai/conversations?limit=20", undefined],
    ["GET", `/ai/conversations/${thread}/messages?limit=30&cursor=next`, undefined],
    ["POST", "/ai/conversations", {}],
    ["POST", `/ai/conversations/${thread}/messages`, { question: "Can I choose a plain band?" }],
  ]);
});

test("guest denial and uncertain writes never issue a fresh session or replay a conversation request", async (t) => {
  const { failWith, read, write, calls } = setup(t);
  failWith(401);
  const denied = await read();
  assert.equal(denied.status, 410);
  assert.doesNotMatch(await denied.text(), /untrusted upstream detail|gs_/);
  failWith(404);
  assert.equal((await read(`conversation=${thread}`)).status, 404);
  failWith(503);
  const lost = await write({ action: "send", conversationId: thread, question: "Plain band?" });
  assert.equal(lost.status, 503);
  assert.match(await lost.text(), /check the conversation/i);
  assert.deepEqual(calls.map(([method]) => method), ["GET", "GET", "POST"]);
});
