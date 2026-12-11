import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "../app/api/account/orders/route.ts";
import { POST } from "../app/api/account/orders/quote-rejection/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const origin = "https://shop.example.test";
const base = "http://127.0.0.1:4010/api/v1";
const secret = "ab".repeat(32);
const time = "2026-12-05T03:00:00.000Z";
const rejectedAt = "2026-12-06T13:00:00.000Z";
const reason = "Could we review the cost of the finish?";
const orderId = "986f32a9-9fd5-46e3-aa4d-9a83119f7127";
const quoteId = "32d0f83d-fd00-4d08-8e22-fc73555b0e13";
const otherId = "49cc397a-d195-4344-98f4-06f961373a73";
const ringId = "891565ba-d043-4f6a-b45c-9f8ea6e1ced0";
const versionId = "20a50be7-842f-4a0a-8faa-00d1319fa324";
const orderPath = `/orders/${orderId}`;
const quotePath = `${orderPath}/quotes/${quoteId}`;
const rejectionPath = `${orderPath}/quotes/reject`;
const envelope = (data) => Response.json({ statusCode: 200, data });

function setup(t, writeOutcome = "acknowledged") {
  const env = {
    MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_SESSION_SECRET: secret,
    NODE_ENV: "development",
  };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const expiry = Date.now() + 300_000;
  const cookie = (token = "owner-token") => `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: token, accessExpiresAt: expiry, expiresAt: expiry,
    cookies: [{ name: "refresh", value: "fixture-refresh", path: "/api/v1/auth/refresh", httpOnly: true }],
  }, Buffer.from(secret, "hex"))}`;

  const quote = {
    id: quoteId, quoteType: "FINAL", quoteNo: "MQ-1", versionNo: 1, status: "ISSUED", currency: "VND",
    totalAmount: 7_500_000, subtotalAmount: 7_500_000, createdAt: time, issuedAt: time, validUntil: time,
    items: [{ componentType: "RING_BLANK", ringItemId: ringId, quantity: 1, unitAmount: 7_500_000, lineAmount: 7_500_000 }],
  };
  const order = {
    id: orderId, orderNo: "MEM-1", status: "AWAITING_FINAL_CONFIRMATION", fulfillmentMode: "PICKUP", createdAt: time, updatedAt: time,
    items: [{ id: ringId, itemNo: 1, templateName: "Aurelia", materialName: "Rose Gold", targetSize: 9,
      currentVersionId: versionId, versionNo: 2, personalizationPackage: "SOUNDWAVE" }],
    currentQuote: { quoteId, quoteNo: quote.quoteNo, status: quote.status, quoteType: quote.quoteType,
      subtotalAmount: quote.subtotalAmount, totalAmount: quote.totalAmount, currency: quote.currency },
  };
  const calls = [];
  const payments = [];
  function publishForP2() {
    order.status = "AWAITING_P2";
    order.nextPayment = { stage: "MILESTONE_P2", amountDue: 4_000_000, paidAmount: 3_500_000,
      orderTotal: quote.totalAmount, currency: "VND", canPay: true };
  }
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.ok(url.startsWith(base + "/"));
    const path = url.slice(base.length);
    const method = init.method ?? "GET";
    const headers = new Headers(init.headers);
    assert.equal(init.cache, "no-store");
    assert.equal(init.credentials, "omit");
    assert.equal(headers.get("Cookie"), null);
    assert.equal(headers.get("X-Guest-Access"), null);
    calls.push([method, path]);
    if (path === orderPath) return envelope(order);
    if (path === `${orderPath}/quotes`) return envelope({ orderId, quotes: [quote] });
    if (path === quotePath) return envelope(quote);
    if (path === `${orderPath}/payments`) return envelope({ orderId, payments, currency: "VND" });
    if (method === "POST" && path === (order.status === "AWAITING_P2" ? `${quotePath}/reject` : rejectionPath)) {
      assert.equal(headers.get("Authorization"), "Bearer owner-token");
      assert.deepEqual(JSON.parse(init.body), { quoteId, reason });
      if (writeOutcome === "p2-started") return Response.json({ message: "P2_PAYMENT_STARTED" }, { status: 409 });
      if (writeOutcome === "uncertain") throw new Error("No receipt or commit");
      Object.assign(quote, { status: "REJECTED", rejectionReason: writeOutcome === "other-reason" ? "A different request" : reason,
        rejectedAt, rejectedByCustomerIdentityId: otherId });
      order.status = "DESIGN_IN_PROGRESS";
      if (writeOutcome === "lost") throw new Error("Receipt lost after the commit");
      return envelope({ orderId, quoteId, status: "REJECTED", reason, updatedOrderStatus: "DESIGN_IN_PROGRESS" });
    }
    assert.fail(`Unexpected ${method} ${path}`);
  });

  const view = (value = cookie()) => GET(new Request(`${origin}/api/account/orders?order=${orderId}&quote=${quoteId}&quoteVersion=1`,
    { headers: { Cookie: value } }));
  const submit = (snapshot, fields = {}, headers = {}) => POST(new Request(`${origin}/api/account/orders/quote-rejection`, {
    method: "POST", headers: { Origin: origin, Cookie: cookie(), "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ orderId, quoteId, quoteVersion: 1, snapshot, reason: ` ${reason} `, ...fields }),
  }));
  return { view, submit, quote, order, cookie, calls, publishForP2, payments };
}

test("an active Final Quote can be declined using the exact owned quote, then shows the durable reason", async (t) => {
  const { view, submit, calls } = setup(t);
  const detail = await (await view()).json();
  assert.match(detail.rejectionReview, /^[0-9a-f]{64}$/);
  assert.equal(detail.review, undefined);
  calls.length = 0;
  const result = await submit(detail.rejectionReview);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await result.json(), { orderId, quoteId, reason, rejectedAt });
  assert.deepEqual(calls, [
    ["GET", orderPath], ["GET", `${orderPath}/quotes`], ["GET", quotePath],
    ["POST", rejectionPath], ["GET", quotePath],
  ]);
  const reopened = await (await view()).json();
  assert.equal(reopened.quote.status, "REJECTED");
  assert.deepEqual(reopened.rejection, { reason, rejectedAt });
  assert.equal(reopened.rejectionReview, undefined);
  assert.doesNotMatch(JSON.stringify(reopened), new RegExp(otherId));
});

test("wrong origin, missing signed-in session, different signer and changed quote or ring stop before a write", async (t) => {
  const { view, submit, order, cookie, calls } = setup(t);
  const { rejectionReview: snapshot } = await (await view()).json();
  calls.length = 0;
  assert.equal((await submit(snapshot, {}, { Origin: "https://other.example.test" })).status, 403);
  assert.equal((await submit(snapshot, {}, { Cookie: "guest_only=fixture" })).status, 401);
  assert.equal((await submit(snapshot, { reason: " " })).status, 400);
  assert.deepEqual(calls, []);
  assert.equal((await submit(snapshot, {}, { Cookie: cookie("different-token") })).status, 409);
  order.items[0].currentVersionId = otherId;
  assert.equal((await submit(snapshot)).status, 409);
  order.items[0].currentVersionId = versionId;
  order.currentQuote.quoteId = otherId;
  assert.equal((await submit(snapshot)).status, 409);
  assert.ok(calls.every(([method]) => method === "GET"));
});

test("a personalized issued quote shows payment and the exact ring revision, and decline returns to design", async (t) => {
  const { view, submit, calls, order, publishForP2 } = setup(t);
  publishForP2();
  const detail = await (await view()).json();
  assert.equal(detail.payToConfirm, true);
  assert.equal(detail.review, undefined);
  assert.equal(detail.productionPayment.amountDue, 4_000_000);
  assert.equal(detail.productionPayment.canPay, true);
  assert.equal(detail.productionPayment.rings[0].currentVersionId, versionId);
  assert.equal(detail.productionPayment.rings[0].id, ringId);
  assert.match(detail.rejectionReview, /^[0-9a-f]{64}$/);
  assert.equal((await submit(detail.rejectionReview)).status, 200);
  assert.deepEqual(calls.filter(([method]) => method === "POST"), [["POST", `${quotePath}/reject`]]);
  assert.equal(order.status, "DESIGN_IN_PROGRESS");
});

test("a pending P2 blocks decline, including when payment starts after the last read", async (t) => {
  const { view, submit, calls, publishForP2, payments } = setup(t, "p2-started");
  publishForP2();
  const { rejectionReview } = await (await view()).json();
  assert.match(rejectionReview, /^[0-9a-f]{64}$/);
  const race = await submit(rejectionReview);
  assert.equal(race.status, 409);
  assert.equal((await race.json()).code, "P2_PAYMENT_STARTED");
  calls.length = 0;
  payments.push({ id: otherId, orderId, transactionType: "PAYMENT", paymentStage: "MILESTONE_P2", status: "PENDING",
    amount: 4_000_000, currency: "VND", requestedAt: time });
  assert.equal((await (await view()).json()).rejectionReview, undefined);
  const blocked = await submit(rejectionReview);
  assert.equal(blocked.status, 409);
  assert.equal((await blocked.json()).code, "P2_PAYMENT_STARTED");
  assert.ok(calls.every(([method]) => method === "GET"));
});

test("an interrupted write is reported saved only if the same quote and reason are present on readback", async (t) => {
  const { view, submit, calls } = setup(t, "lost");
  const { rejectionReview } = await (await view()).json();
  const response = await submit(rejectionReview);
  assert.deepEqual(await response.json(), { orderId, quoteId, reason, rejectedAt });
  assert.equal(calls.filter(([method]) => method === "POST").length, 1);
});

test("a receipt with a different durable reason cannot confirm this decline", async (t) => {
  const { view, submit, calls } = setup(t, "other-reason");
  const { rejectionReview } = await (await view()).json();
  assert.equal((await submit(rejectionReview)).status, 409);
  assert.equal(calls.filter(([method]) => method === "POST").length, 1);
});

test("no receipt and no durable rejection shows uncertain status without retrying the write", async (t) => {
  const { view, submit, calls } = setup(t, "uncertain");
  const { rejectionReview } = await (await view()).json();
  assert.equal((await submit(rejectionReview)).status, 502);
  assert.equal(calls.filter(([method]) => method === "POST").length, 1);
});
