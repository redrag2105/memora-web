import assert from "node:assert/strict";
import test from "node:test";
import { DELETE, GET, POST } from "../app/api/account/memory/grants/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const base = "http://127.0.0.1:4010/api/v1";
const cardId = "9507e59d-8f46-4447-bad9-927bd65e390f";
const ringItemId = "3ca9f0fe-4254-43f4-850e-f89834d0b19e";
const grantId = "a66f47bf-7507-4842-8545-34c843a53dcc";
const otherId = "d6041a4d-f166-45a4-b13b-716054f57b67";
const grantEmail = "jane@example.invalid";
const invitedEmail = "friend@example.invalid";
const at = "2026-12-03T10:20:00+07:00";
const cardPath = `/memory/cards/${cardId}`;
const listPath = `${cardPath}/grants`;
const deletePath = `${listPath}/${grantId}`;
const origin = "https://web.example";
const route = `${origin}/api/account/memory/grants`;
const secret = "e1".repeat(32);
const card = { id: cardId, ringItemId, createdAt: at, status: "ACTIVE", hasPin: true, isLocked: false, isOwner: true };
const grant = {
  id: grantId, memoryCardId: cardId, granteeEmail: grantEmail, status: "ACTIVE", createdAt: at,
  acceptedAt: at, ownerCustomerIdentityId: otherId, invitationToken: "hidden-invitation-token", accessSessionId: "hidden-session",
};
const input = { cardId, grantId, recipientEmail: grantEmail, confirmed: true };
const envelope = (data) => Response.json({ statusCode: 200, data });

function setup(t) {
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_SESSION_SECRET: secret };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const expires = Date.now() + 300000;
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "memory-fixture", accessExpiresAt: expires, expiresAt: expires,
    cookies: [{ name: "fixture_refresh", value: "fixture", path: "/api/v1/auth", httpOnly: true }],
  }, Buffer.from(secret, "hex"))}`;
  const override = new Map();
  const calls = [];
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.ok(url.startsWith(base));
    const path = url.slice(base.length);
    calls.push(path);
    if (init.method === "POST") assert.equal(path, listPath);
    else assert.equal(init.method, path === deletePath ? "DELETE" : "GET");
    const headers = new Headers(init.headers);
    assert.equal(headers.get("Authorization"), "Bearer memory-fixture");
    assert.equal(headers.get("Cookie"), null);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    assert.equal(init.credentials, "omit");
    if (init.method === "POST") {
      writes.push(JSON.parse(init.body));
      return (override.get("invite") ?? (() => assert.fail("Unexpected invitation POST")))(init);
    }
    if (override.has(path)) return override.get(path)(init);
    if (path === cardPath) return envelope(card);
    if (path === listPath) return envelope({ items: [grant] });
    assert.fail(`Unexpected upstream request ${path}`);
  });
  return {
    override, calls, writes,
    get(query = `card=${cardId}`, accountCookie = cookie) {
      return GET(new Request(`${route}?${query}`, { headers: { Cookie: accountCookie } }));
    },
    revoke(body = input, options = {}) {
      const { accountCookie = cookie, requestOrigin = origin } = options;
      return DELETE(new Request(route, {
        method: "DELETE",
        headers: { Origin: requestOrigin, Cookie: accountCookie, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }));
    },
    invite(body = { cardId, recipientEmail: invitedEmail, confirmed: true }, options = {}) {
      const { accountCookie = cookie, requestOrigin = origin } = options;
      return POST(new Request(route, {
        method: "POST", headers: { Origin: requestOrigin, Cookie: accountCookie, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }));
    },
  };
}

test("Memory grants verify current ownership, exact card IDs, and return masked authorized data", async (t) => {
  const { get, override, calls } = setup(t);
  assert.equal((await get(undefined, "")).status, 401);
  assert.equal((await get(`card=${cardId}&card=${otherId}`)).status, 400);
  assert.deepEqual(calls, []);

  const result = await get();
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await result.json(), { cardId, grants: [{
    id: grantId, maskedEmail: "j•••@example.invalid", status: "ACTIVE", createdAt: at, acceptedAt: at,
  }] });
  assert.deepEqual(calls.splice(0), [cardPath, listPath]);
  const review = await get(`card=${cardId}&grant=${grantId}`);
  assert.equal(review.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await review.json(), { cardId, grantId, recipientEmail: grantEmail });
  assert.deepEqual(calls.splice(0), [cardPath, listPath]);

  override.set(cardPath, () => envelope({ ...card, isOwner: false }));
  assert.equal((await get(`card=${cardId}&grant=${grantId}`)).status, 404);
  assert.deepEqual(calls.splice(0), [cardPath]);
  override.set(cardPath, () => envelope({ ...card, status: "DISABLED" }));
  assert.equal((await get()).status, 409);
  assert.deepEqual(calls.splice(0), [cardPath]);
  override.delete(cardPath);
  assert.equal((await get(`card=${cardId}&grant=${otherId}`)).status, 404);
  override.set(listPath, () => envelope({ items: [{ ...grant, memoryCardId: otherId }] }));
  assert.equal((await get()).status, 502);
  override.set(listPath, () => envelope({}));
  assert.deepEqual(await (await get()).json(), { cardId, grants: [] });
});

test("revoke proves the exact recipient and shows success only after the grant is read back", async (t) => {
  const { revoke, override, calls } = setup(t);
  assert.equal((await revoke(input, { requestOrigin: "https://other.example" })).status, 403);
  assert.equal((await revoke({ ...input, confirmed: false })).status, 400);
  assert.deepEqual(calls, []);
  assert.equal((await revoke({ ...input, recipientEmail: "jill@example.invalid" })).status, 409);
  assert.deepEqual(calls.splice(0), [cardPath, listPath]);
  assert.equal((await revoke({ ...input, grantId: otherId })).status, 404);
  assert.deepEqual(calls.splice(0), [cardPath, listPath]);
  override.set(listPath, () => envelope({ items: [{ ...grant, status: "EXPIRED" }] }));
  assert.equal((await revoke()).status, 409);
  assert.deepEqual(calls.splice(0), [cardPath, listPath]);
  override.delete(listPath);

  override.set(deletePath, (init) => {
    assert.equal(init.body, undefined);
    return envelope({ success: true });
  });
  assert.equal((await revoke()).status, 502);
  assert.deepEqual(calls.splice(0), [cardPath, listPath, deletePath, listPath]);
  override.set(deletePath, () => {
    override.set(listPath, () => envelope({ items: [{ ...grant, status: "REVOKED" }] }));
    return envelope({ success: true, message: "private" });
  });
  const reply = await revoke({ ...input, recipientEmail: " JANE@example.invalid " });
  assert.equal(reply.status, 200);
  assert.equal((await reply.json()).grants[0].status, "REVOKED");
  assert.deepEqual(calls.splice(0), [cardPath, listPath, deletePath, listPath]);
  assert.equal((await revoke()).status, 200);
  assert.deepEqual(calls, [cardPath, listPath]);
});

test("creating a seven-day invitation checks ownership, sends one exact request and discloses no access credentials", async (t) => {
  const { invite, override, calls, writes } = setup(t);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  override.set("invite", (init) => {
    assert.equal(new Headers(init.headers).get("Content-Type"), "application/json");
    override.set(listPath, () => envelope({ items: [grant, { ...grant, id: otherId, granteeEmail: invitedEmail, status: "PENDING", inviteExpiresAt: expiresAt }] }));
    return Response.json({ statusCode: 201, data: { grantId: otherId, memoryCardId: cardId, granteeEmail: invitedEmail, expiresAt,
      invitationToken: "private-token", inviteUrl: "https://web.example/memory/redeem?token=private-token" } }, { status: 201 });
  });

  const response = await invite({ cardId, recipientEmail: " FRIEND@example.invalid ", confirmed: true });
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  const result = await response.json();
  assert.equal(result.invitationId, otherId);
  assert.equal(result.grants[1].maskedEmail, "f•••@example.invalid");
  assert.doesNotMatch(JSON.stringify(result), /private-token|accessSession|friend@/);
  assert.deepEqual(writes, [{ granteeEmail: invitedEmail, ttlDays: 7 }]);
  assert.deepEqual(calls, [cardPath, listPath, listPath, listPath]);
});

test("existing access, pending invitation, wrong origin, and other owners prevent an invitation POST", async (t) => {
  const { invite, override, calls, writes } = setup(t);
  assert.equal((await invite(undefined, { requestOrigin: "https://other.example" })).status, 403);
  assert.equal((await invite(undefined, { accountCookie: "" })).status, 401);
  assert.equal((await invite({ cardId, recipientEmail: "invalid", confirmed: true })).status, 400);
  assert.deepEqual(calls, []);

  override.set(cardPath, () => envelope({ ...card, isOwner: false }));
  assert.equal((await invite()).status, 404);
  assert.deepEqual(calls.splice(0), [cardPath]);
  override.delete(cardPath);
  assert.equal((await invite({ cardId, recipientEmail: grantEmail, confirmed: true })).status, 409);
  override.set(listPath, () => envelope({ items: [{ ...grant, granteeEmail: invitedEmail, status: "PENDING", inviteExpiresAt: new Date(Date.now() + 60000).toISOString() }] }));
  assert.equal((await invite()).status, 409);
  assert.deepEqual(writes, []);
});

test("a lost invitation receipt does not replay or confirm delivery; reread detects an existing pending grant", async (t) => {
  const { invite, override, calls, writes } = setup(t);
  override.set("invite", () => {
    override.set(listPath, () => envelope({ items: [{ ...grant, id: otherId, granteeEmail: invitedEmail, status: "PENDING" }] }));
    throw new Error("Lost response after write");
  });
  const interrupted = await invite();
  assert.equal(interrupted.status, 502);
  assert.match((await interrupted.json()).error, /before sending another one/);
  assert.deepEqual(calls.splice(0), [cardPath, listPath, listPath]);
  assert.equal((await invite()).status, 409);
  assert.deepEqual(calls, [cardPath, listPath]);
  assert.equal(writes.length, 1);
});
