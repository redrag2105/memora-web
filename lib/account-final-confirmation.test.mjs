import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST } from "../app/api/account/orders/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const origin = "https://shop.example.test";
const base = "http://127.0.0.1:4010/api/v1";
const secret = "ac".repeat(32);
const orderId = "986f32a9-9fd5-46e3-aa4d-9a83119f7127";
const quoteId = "32d0f83d-fd00-4d08-8e22-fc73555b0e13";
const otherId = "49cc397a-d195-4344-98f4-06f961373a73";
const confirmationId = "a8732574-b7f9-4a9e-8a0f-7266773106fa";
const ringId = "891565ba-d043-4f6a-b45c-9f8ea6e1ced0";
const versionId = "20a50be7-842f-4a0a-8faa-00d1319fa324";
const time = "2026-12-05T03:00:00.000Z";
const orderPath = `/orders/${orderId}`;
const auditPath = `${orderPath}/final-confirmations`;
const quotePath = `${orderPath}/quotes/${quoteId}`;
const envelope = (data) => Response.json({ statusCode: 200, data });

function setup(t) {
  const env = {
    MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_SESSION_SECRET: secret,
    MEMORA_ACCOUNT_FINAL_QUOTE_CONFIRMATION: "true", MEMORA_PRODUCTION: "false",
  };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  const fetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = fetch;
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, env);

  const expiry = Date.now() + 300_000;
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "fixture-access", accessExpiresAt: expiry, expiresAt: expiry,
    cookies: [{ name: "upstream_refresh", value: "fixture-refresh", path: "/api/v1/auth/refresh", httpOnly: true }],
  }, Buffer.from(secret, "hex"))}`;
  const quote = { id: quoteId, quoteNo: "QUO-1", quoteType: "FINAL", versionNo: 1, status: "ISSUED",
    subtotalAmount: 9_000_000, totalAmount: 9_000_000, currency: "VND", createdAt: time, issuedAt: time,
    items: [{ ringItemId: ringId, componentType: "RING_BLANK", quantity: 1, unitAmount: 8_800_000, lineAmount: 8_800_000 },
      { ringItemId: ringId, componentType: "MAINTENANCE_PLAN", quantity: 1, unitAmount: 200_000, lineAmount: 200_000,
        maintenancePlan: { planCode: "LIFETIME_POLISHING", policyVersion: "1", coveredServices: ["POLISHING"], excludedServices: ["RESIZE"] } }],
  };
  const order = { id: orderId, orderNo: "MEM-1", status: "AWAITING_FINAL_CONFIRMATION", fulfillmentMode: "DELIVERY",
    createdAt: time, updatedAt: time, deliveryAddressJson: JSON.stringify({ street: "2 Test Street", city: "Ho Chi Minh City", notes: "private" }),
    currentQuote: { quoteId, quoteType: quote.quoteType, quoteNo: quote.quoteNo, status: quote.status,
      subtotalAmount: quote.subtotalAmount, totalAmount: quote.totalAmount, currency: quote.currency },
    items: [{ id: ringId, itemNo: 1, templateName: "Aurelia", materialName: "Rose Gold", targetSize: 9,
      currentVersionId: versionId, versionNo: 2, personalizationPackage: "NONE", privateAsset: "private" }],
  };
  const items = [{ ringItemId: ringId, ringItemVersionId: versionId, versionNo: 2 }];
  const writeReceipt = { confirmationId, orderId, quoteId, status: "ACTIVE", confirmedAt: time,
    nextOrderStatus: "AWAITING_FINAL_CONFIRMATION", items };
  const auditReceipt = { id: confirmationId, orderId, quoteId, quoteNo: quote.quoteNo, quoteTotalAmount: quote.totalAmount,
    status: "ACTIVE", confirmedAt: time, items, confirmedByCustomerIdentityId: "private", notes: "private" };
  let audit = [];
  const calls = [];
  const overrides = new Map();

  function accepted() {
    quote.status = "ACCEPTED";
    order.currentQuote.status = "ACCEPTED";
    audit = [auditReceipt];
  }

  globalThis.fetch = async (url, init) => {
    assert.ok(String(url).startsWith(`${base}/`));
    const path = String(url).slice(base.length);
    const method = init.method ?? "GET";
    calls.push(`${method} ${path}`);
    const headers = new Headers(init.headers);
    assert.equal(headers.get("Authorization"), "Bearer fixture-access");
    assert.equal(headers.get("Cookie"), null);
    assert.equal(headers.get("x-guest-session-id"), null);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    if (method === "POST") assert.deepEqual(JSON.parse(init.body), { quoteId });
    const override = overrides.get(`${method} ${path}`);
    if (override) return override();
    if (path === orderPath) return envelope(order);
    if (path === `${orderPath}/quotes`) return envelope({ orderId, quotes: [quote] });
    if (path === quotePath) return envelope(quote);
    if (path === auditPath && method === "GET") return envelope({ orderId, confirmations: audit });
    if (path === auditPath && method === "POST") {
      accepted();
      return envelope(writeReceipt);
    }
    assert.fail(`Unexpected ${method} ${path}`);
  };

  const getQuote = () => GET(new Request(`${origin}/api/account/orders?order=${orderId}&quote=${quoteId}&quoteVersion=1`, { headers: { Cookie: cookie } }));
  const post = (snapshot, form = {}, headers = {}, query = "") => POST(new Request(`${origin}/api/account/orders${query}`, {
    method: "POST",
    headers: { Origin: origin, Cookie: cookie, "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ orderId, quoteId, quoteVersion: 1, snapshot, acknowledged: true, ...form }),
  }));
  return { getQuote, post, calls, overrides, quote, order, accepted, writeReceipt, auditReceipt };
}

test("review exposes exact commercial terms, reads zero defaults, and writes only the reviewed quote ID", async (t) => {
  const { getQuote, post, calls } = setup(t);
  const view = await getQuote();
  assert.equal(view.headers.get("Cache-Control"), "private, no-store");
  const { review, quote, lines } = await view.json();
  assert.equal(quote.deliveryAmount, 0);
  assert.equal(quote.adjustmentAmount, 0);
  assert.deepEqual(review.fulfillment.address, ["2 Test Street", "Ho Chi Minh City"]);
  assert.deepEqual(review.rings, [{ itemNo: 1, versionNo: 2, templateName: "Aurelia", materialName: "Rose Gold", targetSize: 9, memoryEnabled: false }]);
  assert.deepEqual(lines[1].maintenancePlan.coveredServices, ["POLISHING"]);
  assert.doesNotMatch(JSON.stringify(review), /private|currentVersionId|upstream/);
  assert.deepEqual(calls.splice(0), [`GET ${orderPath}`, `GET ${orderPath}/quotes`]);
  const response = await post(review.snapshot);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { orderId, quoteId, confirmationId, confirmedAt: time, orderStatus: "AWAITING_FINAL_CONFIRMATION" });
  assert.deepEqual(calls, [`GET ${orderPath}`, `GET ${orderPath}/quotes`, `GET ${quotePath}`, `POST ${auditPath}`]);
  assert.equal(calls.filter((call) => call.startsWith("POST")).length, 1);

  const read = (await (await getQuote()).json()).confirmation;
  assert.equal(read.snapshot, review.snapshot);
  assert.equal(read.confirmationId, confirmationId);
  const replay = await post(review.snapshot);
  assert.equal(replay.status, 200);
  assert.equal(calls.filter((call) => call.startsWith("POST")).length, 1);
});

test("a personalized or mixed quote binds the exact packages and sends the signed-in buyer to P2", async (t) => {
  const { getQuote, post, order, quote, writeReceipt, auditReceipt, accepted, overrides, calls } = setup(t);
  const first = order.items[0];
  first.personalizationPackage = "FINGERPRINT";
  first.memoryEnabled = true;
  const second = { ...first, id: otherId, currentVersionId: quoteId, itemNo: 2, personalizationPackage: "NONE", memoryEnabled: false };
  order.items.push(second);
  quote.items.push(
    { ringItemId: first.id, componentType: "PERSONALIZATION", quantity: 1, unitAmount: 500_000, lineAmount: 500_000 },
    { ringItemId: second.id, componentType: "RING_BLANK", quantity: 1, unitAmount: 3_000_000, lineAmount: 3_000_000 },
  );
  quote.subtotalAmount = quote.totalAmount = 12_500_000;
  order.currentQuote.subtotalAmount = order.currentQuote.totalAmount = quote.totalAmount;
  auditReceipt.quoteTotalAmount = quote.totalAmount;
  writeReceipt.items.push({ ringItemId: second.id, ringItemVersionId: second.currentVersionId, versionNo: second.versionNo });
  writeReceipt.nextOrderStatus = "AWAITING_P2";
  const { review } = await (await getQuote()).json();
  assert.deepEqual(review.rings.map(({ itemNo, personalizationPackage, memoryEnabled }) =>
    [itemNo, personalizationPackage, memoryEnabled]), [[1, "FINGERPRINT", true], [2, "NONE", false]]);

  first.personalizationPackage = "SOUNDWAVE";
  const soundwave = (await (await getQuote()).json()).review;
  assert.equal(soundwave.rings[0].personalizationPackage, "SOUNDWAVE");
  assert.equal((await post(review.snapshot)).status, 409);
  const writes = () => calls.filter((call) => call === `POST ${auditPath}`).length;
  assert.equal(writes(), 0);

  overrides.set(`POST ${auditPath}`, () => {
    accepted();
    order.status = "AWAITING_P2";
    throw new Error("connection lost after recording confirmation");
  });
  const result = await post(soundwave.snapshot);
  assert.deepEqual(await result.json(), { orderId, quoteId, confirmationId, confirmedAt: time, orderStatus: "AWAITING_P2" });
  assert.equal((await (await getQuote()).json()).confirmation.confirmationId, confirmationId);
  assert.equal((await post(soundwave.snapshot)).status, 200);
  assert.equal((await post(soundwave.snapshot, { retryConfirmationId: confirmationId })).status, 409);
  assert.equal(writes(), 1);
});

test("a personalized quote requires ring-specific components and verifies standard gemstones on the current version", async (t) => {
  const { getQuote, post, order, quote, overrides, writeReceipt, calls } = setup(t);
  order.items[0].personalizationPackage = "SOUNDWAVE";
  assert.equal((await (await getQuote()).json()).review, undefined);
  const line = { ringItemId: ringId, componentType: "PERSONALIZATION", quantity: 1, unitAmount: 0, lineAmount: 0 };
  quote.items.push(line);
  assert.ok((await (await getQuote()).json()).review);
  quote.items.push({ ...line, componentType: "GEMSTONE", description: "Certified gemstone" });
  const options = [{ id: otherId, status: "ACTIVE", isCertified: true }];
  const gemstone = { slotNumber: 1, gemstoneSlotId: confirmationId, gemstoneOptionId: otherId, gemstoneName: "Lab diamond" };
  const ring = { ...order.items[0], orderId, gemstones: [gemstone] };
  overrides.set("GET /catalog/gemstone-options?isCertified=false&page=1&limit=100", () => envelope(options));
  overrides.set(`GET ${orderPath}/items/${ringId}`, () => envelope(ring));
  assert.equal((await (await getQuote()).json()).review, undefined);

  quote.items.at(-1).description = "Standard gemstone";
  options[0].isCertified = false;
  const { review } = await (await getQuote()).json();
  assert.deepEqual(review.rings[0].gemstones, [{ slotNumber: 1, name: "Lab diamond" }]);
  assert.doesNotMatch(JSON.stringify(review), new RegExp(otherId));
  gemstone.gemstoneName = "Updated option name";
  assert.equal((await post(review.snapshot)).status, 409);
  gemstone.gemstoneName = "Lab diamond";
  ring.currentVersionId = otherId;
  assert.equal((await post(review.snapshot)).status, 409);
  assert.equal(calls.filter((call) => call === `POST ${auditPath}`).length, 0);
  ring.currentVersionId = versionId;
  writeReceipt.nextOrderStatus = "AWAITING_P2";
  assert.equal((await (await post(review.snapshot)).json()).orderStatus, "AWAITING_P2");
});

test("a signed-in customer can retry production authorization only for the stored confirmation", async (t) => {
  const { getQuote, post, accepted, order, overrides, calls } = setup(t);
  const { review } = (await (await getQuote()).json());
  const writes = () => calls.filter((call) => call === `POST ${auditPath}`).length;
  assert.equal((await post(review.snapshot, { retryConfirmationId: confirmationId })).status, 409);
  accepted();
  assert.equal((await post(review.snapshot, { retryConfirmationId: quoteId })).status, 409);
  assert.equal(writes(), 0);
  assert.equal((await (await post(review.snapshot, { retryConfirmationId: confirmationId })).json()).orderStatus, "AWAITING_FINAL_CONFIRMATION");

  overrides.set(`POST ${auditPath}`, () => {
    order.status = "PRODUCTION_AUTHORIZED";
    throw new Error("response lost after production lock");
  });
  const retry = await post(review.snapshot, { retryConfirmationId: confirmationId });
  assert.deepEqual(await retry.json(), { orderId, quoteId, confirmationId, confirmedAt: time, orderStatus: "PRODUCTION_AUTHORIZED" });
  assert.equal((await post(review.snapshot, { retryConfirmationId: confirmationId })).status, 200);
  assert.equal(writes(), 2);
});

test("confirmation checks deployment, owner session, same-origin, payload and fresh exact snapshot", async (t) => {
  const { getQuote, post, quote, order, calls, overrides } = setup(t);
  const { review } = await (await getQuote()).json();
  calls.length = 0;
  assert.equal((await post(review.snapshot, {}, { Origin: "https://other.example.test" })).status, 403);
  assert.equal((await post(review.snapshot, {}, { Cookie: "bad" })).status, 401);
  assert.equal((await post(review.snapshot, { acknowledged: false })).status, 400);
  assert.equal((await post(review.snapshot, { amount: 100 })).status, 400);
  assert.equal((await post(review.snapshot, { note: "a".repeat(2048) })).status, 400);
  assert.equal((await post(review.snapshot, {}, {}, "?order=anything")).status, 400);
  assert.equal(calls.length, 0);
  process.env.MEMORA_ACCOUNT_FINAL_QUOTE_CONFIRMATION = "false";
  assert.equal((await post(review.snapshot)).status, 404);
  assert.equal((await (await getQuote()).json()).review, undefined);
  process.env.MEMORA_ACCOUNT_FINAL_QUOTE_CONFIRMATION = "true";

  overrides.set(`GET ${orderPath}`, () => new Response(null, { status: 403 }));
  assert.equal((await post(review.snapshot)).status, 404);
  overrides.delete(`GET ${orderPath}`);
  order.items[0].currentVersionId = otherId;
  assert.notEqual((await (await getQuote()).json()).review.snapshot, review.snapshot);
  assert.equal((await post(review.snapshot)).status, 409);
  order.items[0].currentVersionId = versionId;
  order.currentQuote.quoteId = otherId;
  assert.equal((await post(review.snapshot)).status, 409);
  order.currentQuote.quoteId = quoteId;
  order.items[0].personalizationPackage = "SOUNDWAVE";
  assert.equal((await (await getQuote()).json()).review, undefined);
  assert.equal((await post(review.snapshot)).status, 409);
  order.items[0].personalizationPackage = "NONE";
  quote.validUntil = "2027-01-01T10:00:00.000Z";
  assert.equal((await (await getQuote()).json()).review, undefined);
  assert.equal((await post(review.snapshot)).status, 409);
  delete quote.validUntil;
  quote.items[1].maintenancePlan.coveredServices = ["INSPECTION"];
  assert.equal((await post(review.snapshot)).status, 409);
  quote.items[0].lineAmount -= 1;
  assert.equal((await (await getQuote()).json()).review, undefined);
  assert.equal(calls.filter((call) => call.startsWith("POST")).length, 0);
});

test("transport loss reads both order and immutable confirmation before claiming success and never replays POST", async (t) => {
  const { getQuote, post, order, overrides, accepted, calls } = setup(t);
  const { review } = await (await getQuote()).json();
  overrides.set(`POST ${auditPath}`, () => {
    accepted();
    order.status = "PRODUCTION_AUTHORIZED";
    throw new DOMException("Timed out after persistence", "TimeoutError");
  });
  calls.length = 0;
  const response = await post(review.snapshot);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).orderStatus, "PRODUCTION_AUTHORIZED");
  const writeOffset = calls.indexOf(`POST ${auditPath}`);
  assert.ok(calls.slice(writeOffset + 1).includes(`GET ${orderPath}`));
  assert.ok(calls.slice(writeOffset + 1).includes(`GET ${quotePath}`));
  assert.ok(calls.slice(writeOffset + 1).includes(`GET ${auditPath}`));
  assert.equal(calls.filter((call) => call.startsWith("POST")).length, 1);
});

test("conflict and ambiguous responses stay distinct and mismatched ring evidence cannot confirm the quote", async (t) => {
  const { getQuote, post, overrides, accepted, auditReceipt, writeReceipt, calls } = setup(t);
  const { review } = await (await getQuote()).json();
  overrides.set(`POST ${auditPath}`, () => new Response(null, { status: 409 }));
  assert.equal((await post(review.snapshot)).status, 409);
  overrides.set(`POST ${auditPath}`, () => new Response(null, { status: 504 }));
  assert.equal((await post(review.snapshot)).status, 502);
  overrides.set(`POST ${auditPath}`, () => {
    accepted();
    auditReceipt.items = [{ ringItemId: ringId, ringItemVersionId: otherId, versionNo: 3 }];
    return envelope({ ...writeReceipt, quoteId: otherId });
  });
  const response = await post(review.snapshot);
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /Check its status/);
  assert.equal((await (await getQuote()).json()).confirmation, undefined);
  assert.equal(calls.filter((call) => call.startsWith("POST")).length, 3);
});
