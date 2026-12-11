import assert from "node:assert/strict";
import test from "node:test";
import { cancellationRoute } from "../server/account/order-cancellation.ts";

const orderId = "5f7d6948-2324-4e10-9bb6-7335b564daa3";
const ringId = "582a5840-2384-48d1-9cb1-746fb49b8221";
const versionId = "17920883-02b7-428f-bc77-26d8a62386d6";
const lockId = "03c39954-3674-45ec-8d47-2cf19b4f7215";
const confirmationId = "85857a37-ef6b-4b42-9ba7-f26a06289b03";
const quoteId = "c8d74507-dbd3-4e5c-90e9-c4b4b8e1d8df";
const requestId = "d6714292-9458-4397-9d36-2d1d27b5fba3";
const timestamp = "2026-12-06T09:10:00Z";
const reason = "Ordered the wrong size";
const status = "IN_PRODUCTION";
const order = { id: orderId, orderNo: "MEM-42", status, createdAt: timestamp, updatedAt: timestamp,
  fulfillmentMode: "DELIVERY", items: [{ id: ringId, currentVersionId: versionId, itemNo: 1, versionNo: 2,
    templateName: "Aurelia", personalizationPackage: "NONE" }] };
const lock = { orderId, lockId, lockVersion: 1, finalConfirmationId: confirmationId, quoteId, status: "ACTIVE", lockedAt: timestamp,
  items: [{ ringItemId: ringId, ringItemVersionId: versionId }] };
const handover = { orderStatus: status, handoverStatus: "NOT_STARTED", status: "NOT_STARTED" };
const cancellation = { requestId, orderStatus: status, status: "REQUESTED", requestedAt: timestamp, reason };
const response = (data, status = 200) => Response.json({ statusCode: status, data }, { status });
const wallet = { sourceTransactionId: lockId, paymentStage: "DEPOSIT_P1", amount: 5000000, currency: "VND",
  bankName: "Fixture Bank", accountLast4: "1234", payerName: "Private payer name" };

function fixture({ owner = order, binding = lock, receiving = handover, loseWrite = false, unconfirmed = false,
  configured = true, actor = "guest", differentReason = false, payments = [],
  refund = { orderId, destinations: [], selectionRequired: false } } = {}) {
  const origin = "https://test.invalid";
  const configuration = { baseUrl: "https://be.test.invalid/api/v1", secret: Buffer.alloc(32), origin };
  const options = { credentials: actor === "guest" ? { "X-Guest-Access": "guest-credential" }
    : { Authorization: "Bearer account-credential" }, expiresAt: Date.now() + 10_000 };
  const calls = [];
  let latest = owner;
  const client = async (url, options) => {
    const path = new URL(url).pathname;
    calls.push({ path, ...options });
    if (path.endsWith("/production-lock")) return response(binding);
    if (path.endsWith("/handover")) return response(receiving);
    if (path.endsWith("/refund-destinations")) return response(refund);
    if (path.endsWith("/payments")) return response(payments);
    if (path.endsWith("/cancel-requests")) {
      const saved = { ...cancellation, orderStatus: owner.status };
      if (!unconfirmed) latest = { ...owner, cancellationRequest: { ...saved, ...(differentReason && { reason: "Another reason" }) } };
      if (loseWrite) throw new Error("Network timed out");
      return response(saved);
    }
    if (path.endsWith(orderId)) return response(latest);
    throw new Error(`Unexpected upstream call ${path}`);
  };
  const route = (body, requestOrigin = origin, query = `?order=${orderId}`) => cancellationRoute(new Request(
    `${origin}/api/${actor}/orders/cancellation${body ? "" : query}`,
    body ? { method: "POST", headers: { Origin: requestOrigin, "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined,
  ), configured ? configuration : null, options, client);
  return { route, calls };
}

test("All-NONE cancellation uses the independent command and confirms the exact order readback", async () => {
  for (const actor of ["guest", "account"]) {
    const { route, calls } = fixture({ actor });
    const review = await (await route()).json();
    assert.deepEqual(review.refundChoices, { destinations: [], selectionRequired: false });
    assert.equal(review.preLock, false);
    assert.doesNotMatch(JSON.stringify(review), new RegExp(`${ringId}|${lockId}|${confirmationId}|${versionId}`));
    const result = await route({ orderId, snapshot: review.review, reason: ` ${reason} ` });
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("Cache-Control"), "private, no-store");
    assert.deepEqual(await result.json(), { orderId, cancellation: { status: "REQUESTED", requestedAt: timestamp } });
    const writes = calls.filter(({ method }) => method === "POST");
    assert.deepEqual(writes.map(({ path, body }) => [path, JSON.parse(body)]), [[`/api/v1/orders/${orderId}/cancel-requests`, { reason }]]);
    assert.equal(calls.every(({ headers }) => actor === "guest" ? headers["X-Guest-Access"] === "guest-credential"
      : headers.Authorization === "Bearer account-credential"), true);
    assert.ok(calls.at(-1).path.endsWith(orderId));
    assert.equal((await route({ orderId, snapshot: review.review, reason })).status, 409);
    assert.equal(calls.filter(({ method }) => method === "POST").length, 1);
  }
});

test("a multiple-account refund is bound to the reviewed owned order and sends only the selected transaction", async () => {
  const { route, calls } = fixture({ refund: { orderId, selectionRequired: true, destinations: [wallet] } });
  const { review, refundChoices } = await (await route()).json();
  assert.equal(refundChoices.destinations[0].payerName, undefined);
  for (const invalid of [undefined, ringId]) {
    assert.equal((await route({ orderId, reason, snapshot: review, refundDestinationTransactionId: invalid })).status, 409);
  }
  assert.equal((await route({ orderId, reason, snapshot: review, refundDestinationTransactionId: wallet.sourceTransactionId })).status, 200);
  assert.deepEqual(calls.filter(({ method }) => method === "POST").map(({ body }) => JSON.parse(body)),
    [{ reason, refundDestinationTransactionId: wallet.sourceTransactionId }]);
});

test("paid personalized pre-lock cancellation requires a customer and P1 and permits a reviewed refund destination", async () => {
  const owner = { ...order, status: "DESIGN_IN_PROGRESS", items: [{ ...order.items[0], personalizationPackage: "SOUNDWAVE" }] };
  const payments = [{ id: lockId, orderId, transactionType: "PAYMENT", paymentStage: "DEPOSIT_P1",
    amount: wallet.amount, currency: "VND", status: "SUCCEEDED", requestedAt: timestamp }];
  for (const setup of [{ actor: "guest" }, { actor: "account", payments: [] }]) {
    assert.deepEqual(await (await fixture({ owner, payments, ...setup }).route()).json(), { review: null });
  }
  const { route, calls } = fixture({ actor: "account", owner, payments });
  const { review, preLock } = await (await route()).json();
  assert.equal(preLock, true);
  assert.equal((await route({ orderId, reason, snapshot: review })).status, 200);
  assert.equal(calls.some(({ path }) => path.endsWith("/production-lock")), false);
  const selected = fixture({ actor: "account", owner, payments,
    refund: { orderId, destinations: [wallet], selectionRequired: true } });
  const destination = await (await selected.route()).json();
  assert.equal(destination.refundChoices.selectionRequired, true);
  assert.equal((await selected.route({ orderId, reason, snapshot: destination.review })).status, 409);
  assert.equal((await selected.route({ orderId, reason, snapshot: destination.review, refundDestinationTransactionId: ringId })).status, 409);
  assert.equal((await selected.route({ orderId, reason, snapshot: destination.review, refundDestinationTransactionId: lockId })).status, 200);
  assert.deepEqual(selected.calls.filter(({ method }) => method === "POST").map(({ body }) => JSON.parse(body)),
    [{ reason, refundDestinationTransactionId: lockId }]);
});

test("fails closed for pre-lock, mixed, missing proof, old alias generation and completed handover", async () => {
  const cases = [
    { owner: { ...order, status: "COMPLETED" } },
    { owner: { ...order, items: [{ ...order.items[0], personalizationPackage: "SOUNDWAVE" }] } },
    { owner: { ...order, cancellationRequest: { status: "MALFORMED" } } },
    { binding: { ...lock, status: "INACTIVE" } },
    { binding: { ...lock, orderId: ringId } },
    { binding: { ...lock, items: [{ ringItemId: ringId, ringItemVersionId: quoteId }] } },
    { receiving: { status: "NOT_STARTED" } },
    { receiving: { ...handover, status: "RECOVERY_IN_PROGRESS", handoverStatus: "RECOVERY_IN_PROGRESS" } },
    { receiving: { ...handover, status: "COMPLETED", handoverStatus: "COMPLETED", handoverId: requestId } },
  ];
  const allowed = await (await fixture().route()).json();
  for (const setup of cases) {
    const { route, calls } = fixture(setup);
    assert.deepEqual(await (await route()).json(), { review: null });
    assert.equal((await route({ orderId, snapshot: allowed.review, reason })).status, 409);
    assert.equal(calls.some(({ method }) => method === "POST"), false);
  }
});

test("checks Origin and Gateway config before any upstream call", async () => {
  const disabled = fixture({ configured: false });
  assert.deepEqual(await (await disabled.route()).json(), { review: null });
  assert.equal((await disabled.route({ orderId, snapshot: "f".repeat(64), reason })).status, 404);
  assert.deepEqual(disabled.calls, []);
  const active = fixture();
  assert.equal((await active.route({ orderId, snapshot: "f".repeat(64), reason }, "https://elsewhere.invalid")).status, 403);
  assert.deepEqual(active.calls, []);
});

test("a lost response succeeds only after an exact readback and never repeats the command", async () => {
  for (const setup of [{ loseWrite: true }, { unconfirmed: true }, { loseWrite: true, differentReason: true }]) {
    const { route, calls } = fixture(setup);
    const review = await (await route()).json();
    const result = await route({ orderId, snapshot: review.review, reason });
    assert.equal(result.status, setup.unconfirmed || setup.differentReason ? 502 : 200);
    assert.equal(calls.filter(({ method }) => method === "POST").length, 1);
  }
});
