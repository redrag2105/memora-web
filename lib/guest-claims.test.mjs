import assert from "node:assert/strict";
import test from "node:test";
import * as workspace from "../app/api/guest/orders/claims/route.ts";
import { POST as submit } from "../app/api/guest/orders/claims/submit/route.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const key = Buffer.from("82".repeat(32), "hex");
const origin = "https://web.example.test";
const base = "https://gateway.example.test/api/v1";
const claimId = "14779ba9-577f-4e24-be74-1f1fb5374726";
const orderId = "e0eab76b-ccdd-4e91-bfa4-531535ddc590";
const ringItemId = "3a102aad-0548-45d1-a294-41b7a9819d22";
const versionId = "8a7421ce-53e8-4e95-a54b-ff740188e636";
const identityId = "c6826483-d1bb-4815-b7e1-e8eec840b0a9";
const token = `ga_${"y".repeat(43)}`;
const time = "2026-12-07T05:00:00Z";
const quoteId = "89f5d29a-b295-4ef6-91a2-7dcbd4856281";
const summary = { claimId, orderId, ringItemId, claimNo: `CLM-${claimId.toUpperCase()}`, claimType: "WARRANTY", status: "SUBMITTED", submittedAt: time };
const detail = { summary, handedOverAt: time, timeline: [], evidence: [], privateField: "hidden" };
const input = { orderId, ringItemId, versionId, requestId: claimId, claimType: "WARRANTY", issueCategory: "Setting", description: "Needs inspection" };
const order = { id: orderId, orderNo: "GUEST-ORDER-FIXTURE", status: "COMPLETED", fulfillmentMode: "DELIVERY", createdAt: time, updatedAt: time };
const item = { id: ringItemId, itemNo: 1, currentVersionId: versionId, versionNo: 1, templateName: "Bar ring", personalizationPackage: "NONE" };
const envelope = (data, status = 200, meta) => Response.json({ statusCode: status, data, ...(meta && { meta }) }, { status });

function setup(t, serviceQuote = false) {
  const env = { MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_SESSION_SECRET: key.toString("hex"), MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_GUEST_ORDERS: "true" };
  for (const [name, value] of Object.entries(env)) {
    const old = process.env[name];
    process.env[name] = value;
    t.after(() => { if (old === undefined) delete process.env[name]; else process.env[name] = old; });
  }
  const expiresAt = Date.now() + 300_000;
  const guestCookie = (data) => guestOrderCookie(data, key, true).split(";")[0];
  const account = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({ accessToken: "unused-account", accessExpiresAt: expiresAt, expiresAt,
    cookies: [{ name: "refresh", value: "test", path: "/api/v1/auth", httpOnly: true }] }, key)}`;
  const guest = guestCookie({ kind: "access", credential: token, expiresAt, identityId });
  const challenge = guestCookie({ kind: "challenge", credential: "x".repeat(43), expiresAt });
  const legacy = guestCookie({ kind: "access", credential: token, expiresAt });
  const calls = [];
  let personalized = false;
  const ownedClaim = serviceQuote ? { ...summary, claimType: "MAINTENANCE", status: "RESOLUTION_IN_PROGRESS" } : summary;
  let quote = { id: quoteId, quoteType: "SERVICE", quoteNo: "SQ-GUEST", versionNo: 1, status: "ISSUED", issuedAt: time,
    currency: "VND", subtotalAmount: 500000, totalAmount: 500000,
    paidAmount: 0, carriedOverAmount: 0, amountDue: 500000, pendingRefundAmount: 0,
    items: [{ id: versionId, description: "Standard polishing", quantity: 1, unitAmount: 500000, lineAmount: 500000, ringItemId }] };
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.ok(url.startsWith(base));
    const headers = new Headers(init.headers);
    assert.equal(headers.get("X-Guest-Access"), token);
    assert.equal(headers.get("Authorization"), null);
    assert.equal(headers.get("Cookie"), null);
    assert.equal(init.cache, "no-store");
    const path = url.slice(base.length);
    const body = init.body && JSON.parse(init.body);
    calls.push({ path, body });
    if (path === `/orders/${orderId}`) return envelope({ ...order, items: [{ ...item, personalizationPackage: personalized ? "SOUNDWAVE" : "NONE" }] });
    if (path === "/claims") return envelope({ ...summary, eligibility: "hidden" }, 201);
    if (path === "/claims?page=1&limit=12") return envelope([ownedClaim], 200, { page: 1, limit: 12, total: 1, totalPages: 1 });
    if (path === `/claims/${claimId}`) return envelope({ ...detail, summary: ownedClaim });
    if (path === `/claims/${claimId}/quotes`) return envelope({ quotes: serviceQuote ? [quote] : [] });
    if (path === `/claims/${claimId}/quotes/${quoteId}/accept` && serviceQuote) {
      assert.equal(init.method, "POST");
      quote = { ...quote, status: "ACCEPTED", acceptedAt: time };
      return envelope({ quoteId, acceptedAt: time, status: "ACCEPTED", success: true }, 201);
    }
    if (path === `/claims/${claimId}/evidence`) return envelope({ evidenceId: body.requestId, createdAt: time }, 201);
    assert.fail(`Unexpected upstream request ${path}`);
  });
  function request(suffix = "", body, cookie = `${account}; ${guest}`) {
    return new Request(`${origin}/api/guest/orders/claims${suffix}`, {
      method: body ? "POST" : "GET", headers: { Origin: origin, Cookie: cookie, "Content-Type": "application/json", Authorization: "Bearer browser-header" },
      body: body && JSON.stringify(body),
    });
  }
  return { account, challenge, legacy, calls, request, usePersonalized: () => { personalized = true; } };
}

test("verified guest opens the exact owned claim and adds evidence using the guest credential only", async (t) => {
  const { request, account, challenge, legacy, calls } = setup(t);
  for (const credential of [account, challenge, legacy]) assert.equal((await workspace.GET(request("?page=1", undefined, credential))).status, 401);
  assert.deepEqual(calls, []);
  const response = await workspace.GET(request(`?page=1&claim=${claimId}`));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  const result = await response.json();
  assert.equal(result.detail.summary.claimId, claimId);
  assert.doesNotMatch(JSON.stringify(result), /privateField|hidden/);
  const evidence = await workspace.POST(request("", { claimId, page: 1, requestId: versionId, evidenceNote: "Add an inspection note" }));
  assert.equal(evidence.status, 201);
  assert.deepEqual(await evidence.json(), { evidenceId: versionId, createdAt: time });
  const denied = await workspace.GET(request(`?page=1&claim=${identityId}`));
  assert.equal(denied.status, 404);
  assert.equal(calls.some(({ path }) => path.includes(identityId)), false);
});

test("verified guest submits against the current completed All-NONE ring and cannot submit a personalized or stale ring", async (t) => {
  const { request, account, calls, usePersonalized } = setup(t);
  assert.equal((await submit(request("/submit", input, account))).status, 401);
  assert.equal((await submit(request("/submit", { ...input, versionId: identityId }))).status, 409);
  const result = await submit(request("/submit", input));
  assert.equal(result.status, 201);
  assert.equal((await result.json()).claimId, claimId);
  assert.equal(calls.filter(({ path }) => path === "/claims").length, 1);
  assert.equal(calls.find(({ path }) => path === "/claims").body.versionId, undefined);
  usePersonalized();
  assert.equal((await submit(request("/submit", input))).status, 404);
  assert.equal(calls.filter(({ path }) => path === "/claims").length, 1);
});

test("verified guests can accept the exact first maintenance quote using the guest session", async (t) => {
  const { request, account, calls } = setup(t, true);
  const initial = await workspace.GET(request(`?page=1&claim=${claimId}`));
  const { quotes: { review } } = await initial.json();
  const input = { action: "acceptQuote", claimId, page: 1, quoteId, snapshot: review.snapshot, confirmed: true };
  assert.equal((await workspace.POST(request("", input, account))).status, 401);
  const accepted = await workspace.POST(request("", input));
  assert.equal(accepted.status, 200);
  assert.deepEqual(await accepted.json(), { quoteId, acceptedAt: time });
  assert.equal(calls.filter(({ path }) => path.endsWith("/accept")).length, 1);
  const next = await workspace.GET(request(`?page=1&claim=${claimId}`));
  const body = await next.json();
  assert.equal(body.quotes.items[0].status, "ACCEPTED");
  assert.deepEqual(body.quotes.items[0].balance, { paidAmount: 0, carriedOverAmount: 0, amountDue: 500000, pendingRefundAmount: 0 });
  assert.equal(body.quotes.review, undefined);
});
