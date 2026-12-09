import assert from "node:assert/strict";
import test from "node:test";
import * as account from "../app/api/account/claims/payment/route.ts";
import * as guest from "../app/api/guest/orders/claims/payment/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";

const key = Buffer.alloc(32, 87);
const origin = "https://shop.example.test";
const base = "https://gateway.example.test/api/v1";
const id = (n) => `ae000000-0000-4000-a000-${String(n).padStart(12, "0")}`;
const [claimId, orderId, ringItemId, quoteId, lineId, transactionId] = Array.from({ length: 6 }, (_, i) => id(i + 1));
const amount = 500_000;
const date = "2026-12-01T07:00:00Z";
const now = Date.parse("2026-12-07T03:00:00Z");
const expiresAt = new Date(now + 86_400_000).toISOString();
const providerUrl = "https://pay.payos.vn/web/pl_claim";
const guestToken = `ga_${"M".repeat(43)}`;
const claim = { claimId, orderId, ringItemId, claimNo: "CLM-01", claimType: "MAINTENANCE", status: "RESOLUTION_IN_PROGRESS", submittedAt: date };
const quote = { id: quoteId, quoteType: "SERVICE", quoteNo: "SQ-1", versionNo: 1, status: "ACCEPTED", totalAmount: amount,
  subtotalAmount: amount, currency: "VND", issuedAt: date, acceptedAt: date, amountDue: amount, paidAmount: 0,
  carriedOverAmount: 0, pendingRefundAmount: 0,
  items: [{ id: lineId, ringItemId, description: "Polishing", quantity: 1, unitAmount: amount, lineAmount: amount }],
};
const receipt = { transactionId, amount, amountDue: amount, currency: "VND", checkoutUrl: providerUrl, expiresAt,
  status: "PENDING", paymentStage: "SERVICE_FEE", qrCode: "private-raw-QR", orderCode: 42 };
const send = (data, statusCode = 200) => Response.json({ statusCode, data }, { status: statusCode });

function fixture(t) {
  t.mock.timers.enable({ apis: ["Date"], now });
  for (const [name, value] of Object.entries({ MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_ACCOUNT_SESSION_SECRET: key.toString("hex"), NODE_ENV: "production", MEMORA_GUEST_ORDERS: "true" })) {
    const prior = process.env[name];
    process.env[name] = value;
    t.after(() => { if (prior === undefined) delete process.env[name]; else process.env[name] = prior; });
  }
  const session = (accessToken) => `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken, accessExpiresAt: now + 60_000, expiresAt: now + 120_000,
    cookies: [{ name: "refresh", value: "fixture", path: "/api/v1/auth", httpOnly: true }],
  }, key)}`;
  const guestCookie = guestOrderCookie({ kind: "access", credential: guestToken, identityId: id(7), expiresAt: now + 60_000 }, key, true).split(";")[0];
  const state = { quotes: [quote], summary: claim, receipt, payments: [], writes: [], lostReply: false, wrongOwner: false,
    afterWrite: undefined, decline: false, reconciling: false };
  t.mock.method(globalThis, "fetch", async (raw, init) => {
    const path = raw.slice(base.length);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    assert.equal(init.credentials, "omit");
    const headers = new Headers(init.headers);
    assert.equal(headers.get("Cookie"), null);
    assert.equal(headers.get("X-Guest-Access") && headers.get("Authorization"), null);
    const who = headers.get("X-Guest-Access") === guestToken ? "guest" : headers.get("Authorization");
    assert.ok(["guest", "Bearer account", "Bearer second"].includes(who));
    if (path === `/claims/${claimId}`) {
      if (state.wrongOwner) return send({}, 404);
      return send({ summary: state.summary, handedOverAt: date, timeline: [] });
    }
    if (path === `/claims/${claimId}/quotes`) return send({ quotes: state.quotes });
    if (path === `/claims/${claimId}/payments`) {
      if (init.method === "GET") return send({ payments: state.payments });
      assert.equal(init.method, "POST");
      state.writes.push({ who, body: JSON.parse(init.body) });
      state.afterWrite?.();
      if (state.lostReply) throw new Error("Connection interrupted");
      if (state.decline) return send({}, 409);
      if (state.reconciling) return send({}, 503);
      return send(state.receipt, 201);
    }
    assert.fail(`Unexpected upstream ${path}`);
  });
  return { state, account: session("account"), second: session("second"), guest: guestCookie };
}

test("payment recovery reads the exact active quote without creating another transaction", async (t) => {
  const { state, account: cookie, guest: guestCookie } = fixture(t);
  const pending = { transactionId, quoteId, status: "PENDING", amount, createdAt: date, expiresAt, checkoutUrl: providerUrl };
  const scopes = [["account", account, cookie], ["guest", guest, guestCookie]];
  for (const [scope, route, credential] of scopes) {
    state.payments = [{ ...pending, quoteId: id(9) }, pending];
    const result = await route.GET(request(scope, credential));
    const { attempt } = await result.json();
    assert.deepEqual(attempt, { status: "PENDING", checkout: { url: providerUrl, expiresAt } });
    state.payments = [{ ...pending, expiresAt: date }];
    assert.deepEqual((await (await route.GET(request(scope, credential))).json()).attempt, { status: "EXPIRED" });
    state.payments = [{ ...pending, checkoutUrl: "https://untrusted.example.test/web/pl" }];
    assert.deepEqual((await (await route.GET(request(scope, credential))).json()).attempt, { status: "PENDING" });
  }
  assert.deepEqual(state.writes, []);
  const command = await review(account, "account", cookie);
  state.reconciling = true;
  const waiting = await account.POST(request("account", cookie, command));
  assert.equal(waiting.status, 503);
  assert.match((await waiting.json()).error, /checking the previous payment link/);
  assert.equal(state.writes.length, 1);
});

function request(audience, cookie, body, from = origin) {
  const root = audience === "guest" ? "/api/guest/orders/claims/payment" : "/api/account/claims/payment";
  return new Request(`${origin}${root}${body ? "" : `?claim=${claimId}&quote=${quoteId}`}`, {
    method: body ? "POST" : "GET", body: body && JSON.stringify(body),
    headers: { Origin: from, Cookie: cookie, "Content-Type": "application/json",
      Authorization: "Bearer discarded", "X-Guest-Access": "discarded" },
  });
}

test("a paid service quote can be read after the claim advances and cannot create another payment", async (t) => {
  const { state, account: cookie, guest: guestCookie } = fixture(t);
  const original = await review(account, "account", cookie);
  state.summary = { ...claim, status: "READY_FOR_RETURN" };
  state.quotes = [{ ...quote, amountDue: 0, paidAmount: amount, carriedOverAmount: 0 }];
  state.payments = [{ transactionId, quoteId, status: "SUCCEEDED", amount, createdAt: date }];
  for (const [scope, route, credential] of [["account", account, cookie], ["guest", guest, guestCookie]]) {
    const response = await route.GET(request(scope, credential));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { quoteId, amount: 0, attempt: { status: "SUCCEEDED" } });
  }
  assert.equal((await account.POST(request("account", cookie, original))).status, 409);
  assert.deepEqual(state.writes, []);
});

async function review(route, scope, cookie) {
  const result = await route.GET(request(scope, cookie));
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
  const payload = await result.json();
  assert.equal(payload.quoteId, quoteId);
  assert.equal(payload.amount, amount);
  return { claimId, quoteId, snapshot: payload.snapshot, page: 2, listStatus: "RESOLUTION_IN_PROGRESS" };
}

test("a signed-in owner and a verified guest can pay a reviewed accepted service quote with separate credentials", async (t) => {
  const { state, account: cookie, guest: guestCookie } = fixture(t);
  for (const [scope, route, credential, who] of [
    ["account", account, cookie, "Bearer account"], ["guest", guest, `${cookie}; ${guestCookie}`, "guest"],
  ]) {
    const command = await review(route, scope, credential);
    const result = await route.POST(request(scope, credential, command));
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { url: providerUrl, expiresAt });
    const destination = new URL("/account/claims", origin);
    if (scope === "guest") destination.searchParams.set("view", "guest");
    destination.searchParams.set("claim", claimId);
    destination.searchParams.set("page", "2");
    destination.searchParams.set("status", "RESOLUTION_IN_PROGRESS");
    assert.deepEqual(state.writes.at(-1), { who, body: { expectedQuoteId: quoteId, expectedAmountDue: amount,
      returnUrl: destination.href, cancelUrl: destination.href } });
  }
  assert.equal(state.writes.length, 2);
});

test("wrong owner, stale signature and changed claim or accepted quote never start a service payment", async (t) => {
  const { state, account: cookie, second } = fixture(t);
  const command = await review(account, "account", cookie);
  assert.equal((await guest.GET(request("guest", cookie))).status, 401);
  assert.equal((await account.POST(request("account", second, command))).status, 409);
  assert.equal((await account.POST(request("account", cookie, command, "https://another.example.test"))).status, 403);
  for (const change of [{ status: "ISSUED", acceptedAt: undefined }, { amountDue: 42 }, { versionNo: 2 },
    { items: [{ ...quote.items[0], ringItemId: id(9) }] }, { paidAmount: 1 }, { pendingRefundAmount: 1 }]) {
    state.quotes = [{ ...quote, ...change }];
    assert.equal((await account.POST(request("account", cookie, command))).status, 409);
  }
  state.quotes = [quote];
  state.summary = { ...claim, status: "READY_FOR_RETURN" };
  assert.equal((await account.POST(request("account", cookie, command))).status, 409);
  state.wrongOwner = true;
  assert.equal((await account.POST(request("account", cookie, command))).status, 404);
  assert.deepEqual(state.writes, []);
});

test("account and guest pay only the verified difference on the latest accepted service quote", async (t) => {
  const { state, account: accountCookie, guest: guestCookie } = fixture(t);
  const prior = { ...quote, id: id(10), status: "SUPERSEDED", totalAmount: 200_000, subtotalAmount: 200_000 };
  const revised = { ...quote, versionNo: 2, amountDue: 300_000, paidAmount: 200_000, carriedOverAmount: 200_000 };
  state.receipt = { ...receipt, amount: 300_000, amountDue: 300_000 };
  for (const [scope, route, cookie] of [["account", account, accountCookie], ["guest", guest, guestCookie]]) {
    state.quotes = [prior, revised];
    const review = await route.GET(request(scope, cookie));
    assert.equal(review.status, 200);
    const selected = await review.json();
    assert.equal(selected.amount, 300_000);
    const command = { claimId, quoteId, snapshot: selected.snapshot, page: 2 };
    state.quotes = [prior, { ...revised, paidAmount: 250_000, carriedOverAmount: 250_000, amountDue: 250_000 }];
    assert.equal((await route.POST(request(scope, cookie, command))).status, 409);
    state.quotes = [prior, revised];
    const result = await route.POST(request(scope, cookie, command));
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { url: providerUrl, expiresAt });
    assert.equal(state.writes.at(-1).body.expectedAmountDue, 300_000);
    assert.equal(state.writes.at(-1).body.expectedQuoteId, quoteId);
  }
  state.quotes = [{ ...prior, acceptedAt: undefined }, revised];
  assert.equal((await account.GET(request("account", accountCookie))).status, 409);
  state.quotes = [prior, { ...revised, pendingRefundAmount: 50_000 }];
  assert.equal((await account.GET(request("account", accountCookie))).status, 409);
  state.quotes = [prior, { ...revised, paidAmount: amount, carriedOverAmount: amount, amountDue: 0 }];
  const settled = await account.GET(request("account", accountCookie));
  assert.equal(settled.status, 200);
  assert.deepEqual(await settled.json(), { quoteId, amount: 0 });
  assert.equal(state.writes.length, 2);
});

test("the route discloses no unconfirmed or mismatched PayOS link and sends no automatic retry", async (t) => {
  const { state, account: cookie } = fixture(t);
  const command = await review(account, "account", cookie);
  for (const change of [{ checkoutUrl: "https://pay.payos.vn.elsewhere.example/web/bad" }, { expiresAt: date },
    { amount: 900 }, { amountDue: 900 }, { paymentStage: "FULL_PAYMENT" }]) {
    state.receipt = { ...receipt, ...change };
    const result = await account.POST(request("account", cookie, command));
    assert.equal(result.status, 502);
    assert.equal("url" in await result.json(), false);
  }
  state.receipt = receipt;
  state.lostReply = true;
  assert.equal((await account.POST(request("account", cookie, command))).status, 502);
  state.lostReply = false;
  state.decline = true;
  assert.equal((await account.POST(request("account", cookie, command))).status, 409);
  state.decline = false;
  state.afterWrite = () => { state.quotes = [{ ...quote, amountDue: 0, paidAmount: amount }]; };
  const completed = await account.POST(request("account", cookie, command));
  assert.equal(completed.status, 502);
  assert.equal("url" in await completed.json(), false);
  assert.equal(state.writes.length, 8);
});
