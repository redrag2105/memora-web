import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import * as accountRoute from "../app/api/account/claims/quote-decline/route.ts";
import * as guestRoute from "../app/api/guest/orders/claims/quote-decline/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";

const origin = "https://store.example.test";
const base = "https://api.example.test/api/v1";
const claimId = "a6bc1b1d-1883-4418-88d2-dc1ebcd205c0";
const quoteId = "6176a29d-e063-4791-8079-d48f5a99e107";
const orderId = "0c15728e-2756-4dc5-b5ab-2b280e820834";
const ringItemId = "d9bb6a48-eb09-49fe-96a2-970306c577c2";
const time = "2026-12-08T03:00:00.000Z";
const selected = { claimId, quoteId };
const quote = { id: quoteId, quoteType: "SERVICE", quoteNo: "SQ-FIXTURE", versionNo: 1, totalAmount: 500_000,
  currency: "VND", status: "ISSUED", issuedAt: time };
const commandPath = `/claims/${claimId}/quotes/${quoteId}/decline`;

function configure(t) {
  const secret = randomBytes(32);
  t.mock.timers.enable({ apis: ["Date"], now: new Date(time) });
  const env = { NODE_ENV: "production", MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_API_BASE_URL: base,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true" };
  for (const [key, value] of Object.entries(env)) {
    const before = process.env[key];
    process.env[key] = value;
    t.after(() => before === undefined ? delete process.env[key] : process.env[key] = before);
  }
  const session = (accessToken) => ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken, accessExpiresAt: Date.now() + 3600_000, expiresAt: Date.now() + 3600_000,
    cookies: [{ name: "refresh", value: "fixture", path: "/api/v1/auth/refresh", httpOnly: true }],
  }, secret);
  const guestToken = "ga_" + randomBytes(32).toString("base64url");
  const guest = guestOrderCookie({ kind: "access", credential: guestToken, identityId: orderId, expiresAt: Date.now() + 3600_000 }, secret, true).split(";")[0];
  const state = { rows: [quote], deny: false, status: "RESOLUTION_IN_PROGRESS", interrupt: false, writes: [] };
  const envelope = (data) => Response.json({ statusCode: 200, data });
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = url.slice(base.length);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    const headers = new Headers(init.headers);
    const who = headers.get("X-Guest-Access") === guestToken ? "guest" : headers.get("Authorization");
    assert.ok(["guest", "Bearer account", "Bearer another"].includes(who));
    assert.equal(headers.get("Cookie"), null);
    if (who === "guest") assert.equal(headers.get("Authorization"), null);
    if (path === `/claims/${claimId}`) {
      if (state.deny) return new Response(null, { status: 404 });
      return envelope({ summary: { claimId, orderId, ringItemId, claimNo: "CLM-Fixture", claimType: "MAINTENANCE",
        status: state.status, submittedAt: time }, handedOverAt: time, timeline: [] });
    }
    if (path === `/claims/${claimId}/quotes`) return envelope({ quotes: state.rows });
    if (path === commandPath) {
      assert.equal(init.method, "POST");
      state.writes.push({ who, input: JSON.parse(init.body) });
      state.rows = state.rows.map((row) => row.id === quoteId ? { ...row, status: "DECLINED" } : row);
      if (state.interrupt) throw new Error("Connection interrupted");
      return envelope(state.rows.find(({ id }) => id === quoteId));
    }
    assert.fail("Unexpected upstream: " + path);
  });
  return { state, guest, account: session("account"), another: session("another") };
}

function request(scope, cookie, body, selectedOrigin = origin) {
  const path = scope === "guest" ? "/api/guest/orders/claims/quote-decline" : "/api/account/claims/quote-decline";
  const query = body === undefined ? "?" + new URLSearchParams({ claim: claimId, quote: quoteId }) : "";
  return new Request(origin + path + query, {
    headers: { Cookie: cookie, Origin: selectedOrigin, "Content-Type": "application/json", Authorization: "Bearer injected", "X-Guest-Access": "injected" },
    ...(body !== undefined && { method: "POST", body: JSON.stringify(body) }),
  });
}

test("both customer audiences review an exact first issued quote and decline using only the correct owner credential", async (t) => {
  const { state, guest, account } = configure(t);
  for (const [scope, route, cookie, who] of [["account", accountRoute, account, "Bearer account"], ["guest", guestRoute, guest, "guest"]]) {
    state.rows = [quote];
    const view = await (await route.GET(request(scope, cookie))).json();
    assert.equal(view.state, "review");
    assert.equal(view.quoteId, quoteId);
    assert.match(view.snapshot, /^[a-f0-9]{64}$/);
    const saved = await route.POST(request(scope, cookie, { ...selected, snapshot: view.snapshot, confirmed: true, reason: "  Decline service.  " }));
    assert.equal(saved.status, 200);
    assert.deepEqual(await saved.json(), { state: "declined", quoteId });
    assert.deepEqual(state.writes.at(-1), { who, input: { reason: "Decline service." } });
  }
  assert.equal(state.writes.length, 2);
});

test("incomplete revisions, accepted quotes, stale terms, wrong owners and missing confirmation cannot be declined", async (t) => {
  const { state, account, another } = configure(t);
  const { snapshot } = await (await accountRoute.GET(request("account", account))).json();
  const confirmed = { ...selected, snapshot, confirmed: true };
  assert.equal((await accountRoute.POST(request("account", another, confirmed))).status, 409);
  assert.equal((await accountRoute.POST(request("account", account, confirmed, "https://elsewhere.example.test"))).status, 403);
  assert.equal((await accountRoute.POST(request("account", account, { ...confirmed, confirmed: false }))).status, 400);
  state.rows = [{ ...quote, totalAmount: 700_000 }];
  assert.equal((await accountRoute.POST(request("account", account, confirmed))).status, 409);
  for (const rows of [[{ ...quote, status: "ACCEPTED" }], [{ ...quote, versionNo: 2 }],
    [quote, { ...quote, id: ringItemId, status: "DRAFT" }]]) {
    state.rows = rows;
    assert.equal((await accountRoute.GET(request("account", account))).status, 409);
    assert.equal((await accountRoute.POST(request("account", account, confirmed))).status, 409);
  }
  state.rows = [quote];
  state.status = "INSPECTION_REQUIRED";
  assert.equal((await accountRoute.GET(request("account", account))).status, 409);
  state.deny = true;
  assert.equal((await accountRoute.GET(request("account", account))).status, 404);
  assert.equal(state.writes.length, 0);
});

test("a revised quote can be declined after prior service payment with the current refund context confirmed", async (t) => {
  const { state, account, guest } = configure(t);
  const prior = { ...quote, id: ringItemId, status: "SUPERSEDED" };
  const latest = { ...quote, versionNo: 2, paidAmount: 0, carriedOverAmount: 0, amountDue: quote.totalAmount, pendingRefundAmount: 0 };
  state.rows = [prior, latest];
  const { snapshot } = await (await accountRoute.GET(request("account", account))).json();
  const command = { ...selected, snapshot, confirmed: true };
  state.rows = [{ ...prior, acceptedAt: time }, latest];
  assert.equal((await accountRoute.POST(request("account", account, command))).status, 409);
  state.rows = [prior, { ...latest, paidAmount: 500, carriedOverAmount: 500, amountDue: quote.totalAmount - 500 }];
  assert.equal((await accountRoute.POST(request("account", account, command))).status, 409);
  for (const [scope, route, cookie] of [["account", accountRoute, account], ["guest", guestRoute, guest]]) {
    state.rows = [{ ...prior, acceptedAt: time }, { ...latest, paidAmount: 600_000, carriedOverAmount: 500_000,
      amountDue: 0, pendingRefundAmount: 100_000 }];
    const view = await (await route.GET(request(scope, cookie))).json();
    assert.equal(view.servicePaymentsReceived, 600_000);
    const result = await route.POST(request(scope, cookie, { ...selected, snapshot: view.snapshot, confirmed: true }));
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { state: "declined", quoteId });
    assert.equal(state.rows[0].status, "SUPERSEDED");
  }
  assert.deepEqual(state.writes, [{ who: "Bearer account", input: {} }, { who: "guest", input: {} }]);
});

test("a lost decline response is recovered from the exact declined quote and never replayed", async (t) => {
  const { state, account } = configure(t);
  state.interrupt = true;
  const { snapshot } = await (await accountRoute.GET(request("account", account))).json();
  const command = { ...selected, snapshot, confirmed: true };
  assert.deepEqual(await (await accountRoute.POST(request("account", account, command))).json(), { state: "declined", quoteId });
  assert.deepEqual(await (await accountRoute.GET(request("account", account))).json(), { state: "declined", quoteId });
  assert.deepEqual(await (await accountRoute.POST(request("account", account, command))).json(), { state: "declined", quoteId });
  assert.deepEqual(state.writes, [{ who: "Bearer account", input: {} }]);
});
