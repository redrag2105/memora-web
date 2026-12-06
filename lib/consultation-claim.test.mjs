import assert from "node:assert/strict";
import test from "node:test";
import { encodeAccountSession } from "../server/account/session.ts";
import { guestSessionCookie } from "../server/guest/session.ts";

const origin = "https://web.example";
const api = "https://backend.example/api/v1";
const secret = Buffer.alloc(32, 9);
const guest = `gs_${"A".repeat(43)}`;
const account = "fixture-account";
const at = "2026-12-07T12:00:00Z";
const thread = (n) => ({ id: `f5000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  title: "Private conversation", status: "ACTIVE", startedAt: at, lastMessageAt: null });
const first = thread(1), second = thread(2);
const json = (data) => Response.json({ statusCode: 200, data });
const cookie = (accessToken = account) => `memora_account_session=${encodeAccountSession({ accessToken,
  accessExpiresAt: Date.now() + 60_000, expiresAt: Date.now() + 90_000,
  cookies: [{ name: "refresh", value: "fixture", path: "/api/v1/auth", httpOnly: true }],
}, secret)}`;
const guestCookie = () => guestSessionCookie({ token: guest, expiresAt: Date.now() + 90_000 }, secret, true).split(";")[0];
const req = (audience, stored, review, from = origin) => new Request(`${origin}/api/${audience}/consultation/claim`, {
  method: review ? "POST" : "GET",
  headers: { ...(stored && { Cookie: stored }), ...(review && { Origin: from, "X-Consultation-Claim": review }) },
});

function setup(t, send) {
  const env = { MEMORA_ACCOUNT_API_BASE_URL: api, MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"),
    MEMORA_GUEST_CONSULTATION: "true", MEMORA_ACCOUNT_AI_CONSULTATION: "true" };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (address, init) => {
    const url = new URL(address);
    const headers = new Headers(init.headers);
    assert.equal(url.origin, "https://backend.example");
    assert.equal(headers.has("Cookie"), false);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    assert.equal(init.body, undefined);
    const call = { path: url.pathname.slice("/api/v1".length), cursor: url.searchParams.get("cursor"),
      method: init.method, bearer: headers.get("Authorization"), guest: headers.get("X-Guest-Session") };
    calls.push(call);
    return send(call);
  });
  return calls;
}

async function routes() {
  const accountRoute = await import("../app/api/account/consultation/claim/route.ts");
  const guestRoute = await import("../app/api/guest/consultation/claim/route.ts");
  return { accountRoute, guestRoute };
}

async function review({ accountRoute, guestRoute }) {
  const { key } = await (await accountRoute.GET(req("account", cookie()))).json();
  const preview = await (await guestRoute.GET(req("guest", guestCookie()))).json();
  const command = `${key}.${preview.revision}`;
  const staged = await guestRoute.POST(req("guest", guestCookie(), command));
  assert.equal(staged.status, 204);
  const bridge = staged.headers.get("Set-Cookie");
  assert.match(bridge, /Path=\/api\/account\/consultation\/claim;.*HttpOnly/);
  assert.equal(bridge.includes(guest), false);
  return { command, preview, bridge: bridge.split(";")[0] };
}

test("AI-005 moves the exact reviewed guest conversations and verifies their account scope after a lost reply", async (t) => {
  let moved = false;
  const calls = setup(t, ({ path, cursor, guest: actor }) => {
    if (path.endsWith("/claim-guest")) { moved = true; throw new Error("Connection reset"); }
    if (actor) return json(moved ? { items: [], nextCursor: null }
      : cursor ? { items: [first], nextCursor: null } : { items: [second], nextCursor: "next" });
    return json(cursor ? { items: [first], nextCursor: null } : { items: [second], nextCursor: "next" });
  });
  const handlers = await routes();
  const { command, preview, bridge } = await review(handlers);
  assert.equal(preview.count, 2);
  assert.doesNotMatch(JSON.stringify(preview), /Private conversation|f5000000/);
  const response = await handlers.accountRoute.POST(req("account", `${cookie()}; ${bridge}`, command));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { count: 2 });
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  assert.doesNotMatch(response.headers.get("Set-Cookie"), /memora_guest_session/);
  assert.deepEqual(calls.filter(({ method }) => method === "POST"), [{ path: "/ai/conversations/claim-guest", cursor: null,
    method: "POST", bearer: `Bearer ${account}`, guest }]);
});

test("AI-005 rejects an unreviewed guest history and a different account before moving any conversations", async (t) => {
  let current = first;
  const calls = setup(t, () => json({ items: [current], nextCursor: null }));
  const handlers = await routes();
  const { command, bridge } = await review(handlers);
  assert.equal((await handlers.accountRoute.POST(req("account", `${cookie("new-account")}; ${bridge}`, command))).status, 409);
  assert.equal((await handlers.accountRoute.POST(req("account", `${cookie()}; ${bridge}`, command, "https://evil.example"))).status, 403);
  current = second;
  assert.equal((await handlers.accountRoute.POST(req("account", `${cookie()}; ${bridge}`, command))).status, 409);
  assert.equal(calls.some(({ method }) => method === "POST"), false);
});

test("AI-005 requires the staged proof and treats an unexpected moved count as uncertain", async (t) => {
  let moved = false;
  const calls = setup(t, ({ path, guest: actor }) => {
    if (path.endsWith("/claim-guest")) { moved = true; return json({ claimedCount: 2 }); }
    return json({ items: (actor ? !moved : moved) ? [first] : [], nextCursor: null });
  });
  const handlers = await routes();
  assert.deepEqual(await (await handlers.guestRoute.GET(req("guest"))).json(), { count: 0 });
  assert.equal(calls.length, 0);
  const { command, bridge } = await review(handlers);
  assert.equal((await handlers.accountRoute.POST(req("account", cookie(), command))).status, 409);
  assert.equal((await handlers.accountRoute.POST(req("account", `${cookie()}; ${bridge}`, command))).status, 502);
  assert.equal(calls.filter(({ method }) => method === "POST").length, 1);
});
