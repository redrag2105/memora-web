import assert from "node:assert/strict";
import test from "node:test";
import { POST as issueGuest, DELETE as revokeGuest } from "../app/api/guest/cart/design-code/manage/route.ts";
import { POST as issueAccount, DELETE as revokeAccount } from "../app/api/account/cart/design-code/manage/route.ts";
import { POST as issuePreview, DELETE as revokePreview } from "../app/api/account/cart/preview-link/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestSessionCookie } from "../server/guest/session.ts";

const origin = "https://customer.example.test";
const gateway = "https://api.example.test/api/v1";
const guestToken = "gs_" + "b".repeat(43);
const draftId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const linkId = "e117865c-1c3a-4036-a57f-4b82e3514a47";
const cartId = "337de330-4d60-44aa-9f91-93611b4dc3e1";
const code = "DC-" + "a".repeat(32);
const expiresAt = "2027-01-08T10:00:00Z";
const issued = { linkId, code, status: "ACTIVE", expiresAt };

function fixture(t) {
  const now = Date.parse("2027-01-01T10:00:00Z");
  const secret = Buffer.from("ac".repeat(32), "hex");
  t.mock.method(Date, "now", () => now);
  for (const [key, value] of Object.entries({ MEMORA_PRODUCTION: "true", MEMORA_GUEST_CART: "true", MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_ACCOUNT_API_BASE_URL: gateway, MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex") })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const guest = guestSessionCookie({ token: guestToken, expiresAt: now + 60_000 }, secret, true).split(";")[0];
  const account = ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken: "test-account-access", accessExpiresAt: now + 60_000, expiresAt: now + 120_000,
    cookies: [{ name: "refreshToken", value: "test-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret);
  return { guest, account };
}

function activeCart(includeDraft = true) {
  return Response.json({ statusCode: 200, data: {
    id: cartId, status: "ACTIVE", currency: "VND", itemsCount: includeDraft ? 1 : 0,
    totalEstimatedPrice: includeDraft ? 1_900_000 : 0, items: includeDraft ? [{
      draftId, templateVariantId: linkId, targetSize: 8, personalizationPackage: "FINGERPRINT",
      estimatedPrice: 1_900_000, currency: "VND", status: "IN_CART",
    }] : [],
  } });
}

function call(route, cookie, input = { draftId }, source = origin) {
  const guest = route === issueGuest || route === revokeGuest;
  const revoke = route === revokeGuest || route === revokeAccount;
  return route(new Request(`${origin}/api/${guest ? "guest" : "account"}/cart/design-code/manage`, {
    method: revoke ? "DELETE" : "POST", headers: { Origin: source, Cookie: cookie, "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }));
}

test("Design Code actions verify actor ownership, request the Design Code purpose and project only the needed receipt", async (t) => {
  const { guest, account } = fixture(t);
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    assert.equal(headers.get("Cookie"), null);
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
    calls.push([url, options.method, headers.get("X-Guest-Session"), headers.get("Authorization")]);
    if (options.method === "GET") return activeCart();
    if (options.method === "POST") {
      assert.deepEqual(JSON.parse(options.body), { purpose: "DESIGN_CODE" });
      return Response.json({ statusCode: 201, data: { ...issued, orderId: cartId, shareUrl: "https://private.example.test" } }, { status: 201 });
    }
    assert.equal(options.body, undefined);
    return Response.json({ statusCode: 200, data: { success: true, message: "server-only text" } });
  });
  const cookies = `${guest}; ${account}`;
  const newCode = await call(issueGuest, cookies);
  assert.equal(newCode.status, 201);
  assert.match(newCode.headers.get("Cache-Control"), /private, no-store/);
  assert.deepEqual(await newCode.json(), { linkId, code, expiresAt });
  const revoked = await call(revokeAccount, cookies, { draftId, linkId });
  assert.equal(revoked.status, 200);
  assert.deepEqual(await revoked.json(), { success: true });
  assert.deepEqual(calls, [
    [`${gateway}/cart`, "GET", guestToken, null],
    [`${gateway}/design/drafts/${draftId}/share-links`, "POST", guestToken, null],
    [`${gateway}/cart`, "GET", null, "Bearer test-account-access"],
    [`${gateway}/design/drafts/${draftId}/share-links/${linkId}?purpose=DESIGN_CODE`, "DELETE", null, "Bearer test-account-access"],
  ]);
});

test("invalid credentials, foreign origins and drafts missing from the active cart cannot write share links", async (t) => {
  const { guest, account } = fixture(t);
  const fetchMock = t.mock.method(globalThis, "fetch", async (url, { method }) => {
    assert.equal(url, `${gateway}/cart`);
    assert.equal(method, "GET");
    return activeCart(false);
  });
  assert.equal((await call(issueGuest, account)).status, 401);
  assert.equal((await call(issueAccount, guest)).status, 401);
  assert.equal((await call(issueAccount, account, { draftId }, "https://foreign.example.test")).status, 403);
  assert.equal((await call(issueAccount, account, { draftId, purpose: "PREVIEW_LINK" })).status, 400);
  assert.equal((await call(revokeGuest, guest, { draftId, linkId: "bad" })).status, 400);
  assert.equal(fetchMock.mock.callCount(), 0);
  assert.equal((await call(issueAccount, account)).status, 409);
  assert.equal((await call(revokeGuest, guest, { draftId, linkId })).status, 409);
  assert.equal(fetchMock.mock.callCount(), 2);
});

test("preview-link writes reuse the exact draft ownership check and never forward the supplied upstream URL", async (t) => {
  const { account } = fixture(t);
  const shareToken = "memora-3d-" + "a".repeat(24);
  let includeDraft = true;
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(new Headers(options.headers).get("Authorization"), "Bearer test-account-access");
    if (options.method === "GET") return activeCart(includeDraft);
    writes.push([url, options.method, options.body && JSON.parse(options.body)]);
    if (options.method === "POST") return Response.json({ statusCode: 201, data: {
      ...issued, code: shareToken, shareUrl: "https://other.example/redirect",
    } }, { status: 201 });
    return Response.json({ statusCode: 200, data: { success: true } });
  });
  const issue = await issuePreview(new Request(`${origin}/api/account/cart/preview-link`, {
    method: "POST", headers: { Origin: origin, Cookie: account, "Content-Type": "application/json" }, body: JSON.stringify({ draftId }),
  }));
  assert.equal(issue.status, 201);
  assert.deepEqual(await issue.json(), { linkId, code: shareToken, expiresAt });
  const revoke = () => revokePreview(new Request(`${origin}/api/account/cart/preview-link`, {
    method: "DELETE", headers: { Origin: origin, Cookie: account, "Content-Type": "application/json" }, body: JSON.stringify({ draftId, linkId }),
  }));
  assert.equal((await revoke()).status, 200);
  includeDraft = false;
  assert.equal((await revoke()).status, 409);
  const path = `${gateway}/design/drafts/${draftId}/share-links`;
  assert.deepEqual(writes, [[path, "POST", { purpose: "PREVIEW_LINK" }], [`${path}/${linkId}?purpose=PREVIEW_LINK`, "DELETE", undefined]]);
});

test("invalid issue receipts and unconfirmed revoke receipts are never reported as success", async (t) => {
  const { guest } = fixture(t);
  let result = () => Response.json({ statusCode: 201, data: { ...issued, status: "REVOKED" } }, { status: 201 });
  t.mock.method(globalThis, "fetch", async (_, { method }) => method === "GET" ? activeCart() : result());
  assert.equal((await call(issueGuest, guest)).status, 502);
  result = () => Response.json({ statusCode: 200, data: { success: false } });
  assert.equal((await call(revokeGuest, guest, { draftId, linkId })).status, 502);
  result = () => Response.json({ message: "internal exception", code }, { status: 429 });
  const rejected = await call(issueGuest, guest);
  assert.equal(rejected.status, 429);
  assert.doesNotMatch(await rejected.text(), /internal exception|DC-a/);
});
