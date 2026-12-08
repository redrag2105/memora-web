import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "../app/api/guest/orders/route.ts";
import { POST } from "../app/api/guest/orders/confirmation/route.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";

const orderId = "a6bc1b1d-1883-4418-88d2-dc1ebcd205c0";
const quoteId = "d65da469-cbd7-452c-9aaf-be673a1880d8";
const ringId = "c83f89ea-29e8-4014-8a84-864a200617de";
const version = "97383171-fbcc-45ad-b931-39e0c2542755";
const identityId = "caaf1134-a7e4-47cc-975f-d05f7c73d7f9";
const confirmationId = "a8732574-b7f9-4a9e-8a0f-7266773106fa";
const time = "2026-12-05T07:30:00Z";
const origin = "https://shop.example.test";
const base = "https://api.example.test/api/v1";
const orderPath = `/orders/${orderId}`;
const auditPath = `${orderPath}/final-confirmations`;
const guestAccess = "ga_" + "a".repeat(43);
const data = (value) => Response.json({ statusCode: 200, data: value });

function fixture(t) {
  const secret = Buffer.alloc(32, 19);
  const env = {
    MEMORA_PRODUCTION: "true", MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_API_BASE_URL: base,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true",
    MEMORA_GUEST_FINAL_QUOTE_CONFIRMATION: "true", MEMORA_ACCOUNT_FINAL_QUOTE_CONFIRMATION: "false",
  };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const claim = { kind: "access", credential: guestAccess, identityId, expiresAt: Date.now() + 300_000 };
  function createCookie(record = claim) {
    return guestOrderCookie(record, secret, true).split(";")[0];
  }
  const cookie = createCookie();
  const quote = {
    id: quoteId, quoteNo: "QT-04", quoteType: "FINAL", versionNo: 2, status: "ISSUED", subtotalAmount: 4500000,
    totalAmount: 4500000, currency: "VND", createdAt: time, issuedAt: time, items: [
      { componentType: "RING_BLANK", ringItemId: ringId, quantity: 1, unitAmount: 4500000, lineAmount: 4500000 },
    ],
  };
  const order = {
    id: orderId, orderNo: "MEM-239", status: "AWAITING_FINAL_CONFIRMATION", createdAt: time, updatedAt: time,
    fulfillmentMode: "PICKUP", recipientEmail: "hidden@example.test", currentQuote: {
      quoteId, quoteNo: quote.quoteNo, quoteType: "FINAL", status: "ISSUED",
      subtotalAmount: 4500000, totalAmount: 4500000, currency: "VND",
    },
    items: [{ id: ringId, itemNo: 1, templateName: "Aurelia", materialName: "Gold", targetSize: 9,
      currentVersionId: version, versionNo: 1, personalizationPackage: "NONE" }],
  };
  const write = {
    confirmationId, orderId, quoteId, status: "ACTIVE", confirmedAt: time, nextOrderStatus: "AWAITING_FINAL_CONFIRMATION",
    items: [{ ringItemId: ringId, ringItemVersionId: version, versionNo: 1 }],
  };
  const row = {
    ...write, id: confirmationId, quoteNo: quote.quoteNo, quoteTotalAmount: quote.totalAmount, confirmedByCustomerIdentityId: identityId,
  };
  const calls = [];
  let mode = "ok";
  const commit = () => { quote.status = "ACCEPTED"; order.currentQuote.status = "ACCEPTED"; };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.ok(url.startsWith(base + "/"));
    const path = url.slice(base.length);
    const method = options.method ?? "GET";
    calls.push(`${method} ${path}`);
    const headers = new Headers(options.headers);
    assert.match(headers.get("X-Guest-Access"), /^ga_/);
    assert.equal(headers.get("Authorization"), null);
    assert.equal(headers.get("X-Guest-Session"), null);
    assert.equal(options.cache, "no-store");
    if (path === orderPath) return data(order);
    if (path === orderPath + "/quotes") return data({ orderId, quotes: [quote] });
    if (path === orderPath + "/quotes/" + quoteId) return data(quote);
    if (path === auditPath && method === "GET") return data({ orderId, confirmations: quote.status === "ACCEPTED" ? [row] : [] });
    if (path === auditPath && method === "POST") {
      assert.deepEqual(JSON.parse(options.body), { quoteId });
      if (mode === "lost-before") throw new Error("connection dropped");
      commit();
      if (mode === "deposit") {
        order.status = "AWAITING_P1";
        return data({ ...write, nextOrderStatus: order.status });
      }
      if (mode === "lost-authorization") {
        order.status = "PRODUCTION_AUTHORIZED";
        throw new Error("response lost after production lock");
      }
      if (mode === "lost-after") throw new Error("connection dropped");
      return data(write);
    }
    assert.fail(`Unexpected request ${method} ${path}`);
  });

  const get = (Cookie = cookie) => GET(new Request(`${origin}/api/guest/orders?order=${orderId}&quote=${quoteId}&quoteVersion=2`, {
    headers: { Cookie },
  }));
  const post = (snapshot, headers = {}, extra = {}) => POST(new Request(`${origin}/api/guest/orders/confirmation`, {
    method: "POST", headers: { Cookie: cookie, Origin: origin, "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ orderId, quoteId, quoteVersion: 2, snapshot, acknowledged: true, ...extra }),
  }));
  return { get, post, createCookie, claim, order, quote, row, calls, setMode: (value) => { mode = value; } };
}

test("an All-NONE guest sees the confirmed quote and can proceed to P1 without retrying production authorization", async (t) => {
  const { get, post, setMode } = fixture(t);
  setMode("deposit");
  const { review } = await (await get()).json();
  const saved = await post(review.snapshot);
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).confirmation.orderStatus, "AWAITING_P1");
  const loaded = await (await get()).json();
  assert.equal(loaded.confirmation.orderStatus, "AWAITING_P1");
});

test("guest review is independent of the account flag and binds the same access session and exact configuration", async (t) => {
  const { get, post, createCookie, claim, order, calls } = fixture(t);
  const { review } = await (await get()).json();
  assert.deepEqual(review.fulfillment, { mode: "PICKUP" });
  assert.equal(review.rings[0].targetSize, 9);
  assert.doesNotMatch(JSON.stringify(review), new RegExp(identityId + "|hidden@example"));
  calls.length = 0;
  assert.equal((await post(review.snapshot, { Origin: "https://another.example.test" })).status, 403);
  assert.equal((await post(review.snapshot, {}, { acknowledged: false })).status, 400);
  assert.equal((await post(review.snapshot, { Cookie: createCookie({ ...claim, identityId: undefined }) })).status, 401);
  assert.deepEqual(calls, []);
  assert.equal((await post(review.snapshot, { Cookie: createCookie({ ...claim, credential: "ga_" + "b".repeat(43) }) })).status, 409);
  order.items[0].currentVersionId = confirmationId;
  assert.equal((await post(review.snapshot)).status, 409);
  assert.ok(calls.every((call) => call.startsWith("GET")));
  process.env.MEMORA_GUEST_FINAL_QUOTE_CONFIRMATION = "false";
  assert.equal((await (await get()).json()).review, undefined);
  assert.equal((await post(review.snapshot)).status, 404);
});

test("a verified guest retries only the same accepted confirmation and can read back a lost authorization response", async (t) => {
  const { get, post, order, row, calls, setMode } = fixture(t);
  const { review } = await (await get()).json();
  const writes = () => calls.filter((call) => call === `POST ${auditPath}`).length;
  assert.equal((await post(review.snapshot, {}, { retryConfirmationId: confirmationId })).status, 409);
  assert.equal((await post(review.snapshot)).status, 200);
  assert.equal((await post(review.snapshot, {}, { retryConfirmationId: quoteId })).status, 409);
  assert.equal(writes(), 1);

  row.confirmedByCustomerIdentityId = quoteId;
  assert.equal((await post(review.snapshot, {}, { retryConfirmationId: confirmationId })).status, 502);
  assert.equal(writes(), 1);
  row.confirmedByCustomerIdentityId = identityId;
  setMode("lost-authorization");
  const retry = await post(review.snapshot, {}, { retryConfirmationId: confirmationId });
  assert.equal(order.status, "PRODUCTION_AUTHORIZED");
  assert.deepEqual(await retry.json(), { confirmation: { orderId, quoteId, confirmationId, confirmedAt: time,
    orderStatus: "PRODUCTION_AUTHORIZED" } });
  assert.equal((await post(review.snapshot, {}, { retryConfirmationId: confirmationId })).status, 200);
  assert.equal(writes(), 2);
});

test("the guest confirmation record survives a lost reply without a second write", async (t) => {
  const { get, post, row, calls, setMode } = fixture(t);
  const { review } = await (await get()).json();
  assert.deepEqual(calls.splice(0), [`GET ${orderPath}`, `GET ${orderPath}/quotes`]);
  setMode("lost-after");
  const response = await post(review.snapshot);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { confirmation: {
    confirmationId, orderId, quoteId, confirmedAt: time, orderStatus: "AWAITING_FINAL_CONFIRMATION",
  } });
  const exactQuote = `GET ${orderPath}/quotes/${quoteId}`;
  const writeOffset = calls.indexOf(`POST ${auditPath}`);
  assert.ok(calls.slice(0, writeOffset).includes(exactQuote));
  assert.ok(calls.slice(writeOffset + 1).includes(exactQuote));
  assert.equal(calls.filter((call) => call.startsWith("POST")).length, 1);
  const refreshed = await (await get()).json();
  assert.equal(refreshed.review, undefined);
  assert.equal(refreshed.confirmation.confirmationId, confirmationId);
  assert.equal((await post(review.snapshot)).status, 200);
  row.confirmedByCustomerIdentityId = ringId;
  assert.equal((await (await get()).json()).confirmation, undefined);
  assert.equal((await post(review.snapshot)).status, 502);
  assert.equal(calls.filter((call) => call.startsWith("POST")).length, 1);
});
