import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import * as ordersRoute from "../app/api/account/orders/route.ts";
import { POST as withdrawConsent } from "../app/api/account/orders/consent/route.ts";
import { readSoundwaveSourceSummary } from "./account-soundwave-source.ts";
import { allEngravingsApproved, orderDesignProgress, orderRingReviewLabel } from "./orders/order-customer-status.ts";
import { orderRingThumbnailPath } from "./catalog/order-ring-thumbnail.ts";
import { isOrderProgressNotification } from "./orders/order-status-invalidation.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const base = "http://127.0.0.1:4010/api/v1";
const secret = "a4".repeat(32);
const orderId = "986f32a9-9fd5-46e3-aa4d-9a83119f7127";
const otherIdentityId = "a8732574-b7f9-4a9e-8a0f-7266773106fa";
const transactionId = "49cc397a-d195-4344-98f4-06f961373a73";
const quoteId = "32d0f83d-fd00-4d08-8e22-fc73555b0e13";
const ringOne = "891565ba-d043-4f6a-b45c-9f8ea6e1ced0";
const ringTwo = "4b7f41e6-1960-4abb-abea-8e8fe3d46425";
const earlierVersionId = "20a50be7-842f-4a0a-8faa-00d1319fa324";
const currentVersionId = "e6594127-9b39-4132-884d-f04de910259e";
const consentId = "21820709-5e83-4063-b303-ae14ad519e6e";
const sourceId = "d47ed71a-4244-45bd-8098-4474604b3247";
const time = "2026-12-03T03:00:00.000Z";

test("order thumbnails use the exact published metal immediately and leave unknown configurations to the live preview", () => {
  const design = { templateCode: "BYPASS_001_SW", variantId: currentVersionId, stones: [] };
  assert.equal(orderRingThumbnailPath(design, "Yellow Gold 18K"), "/image/order-rings/bypass_001_sw-yg18k.webp");
  assert.equal(orderRingThumbnailPath(design, "Vàng trắng 14K"), "/image/order-rings/bypass_001_sw-wg14k.webp");
  assert.equal(orderRingThumbnailPath(design, "White Gold 18K"), "/image/order-rings/bypass_001_sw-wg18k.webp");
  assert.equal(orderRingThumbnailPath(design, "Gold 18K"), undefined);
  assert.equal(orderRingThumbnailPath({ ...design, templateCode: "NEW_RING" }, "Yellow Gold 18K"), undefined);
  assert.equal(orderRingThumbnailPath({ ...design, stones: [{ slotNumber: 1, optionId: ringOne, certified: false }] }, "Yellow Gold 18K"), undefined);
});
const revokedAt = "2026-12-04T03:00:00.000Z";
const order = { id: orderId, orderNo: "ORD-FIXTURE", status: "COMPLETED", createdAt: time };
const orderDetail = { ...order, updatedAt: time, fulfillmentMode: "PICKUP",
  recipientEmail: "do-not-return@example.test",
  preP1EvidenceJson: "do-not-return", recipientPhone: "private" };
const ring = { id: ringOne, itemNo: 1, templateName: "Aurelia", versionNo: 2, currentVersionId, sourceRingDesignDraftId: "private-draft" };
const secondRing = { ...ring, id: ringTwo, itemNo: 2, templateName: "Bar" };
const earlierVersion = {
  id: earlierVersionId, versionNo: 1, templateName: "Aurelia", materialName: "Yellow Gold 18K",
  targetSize: 12, personalizationPackage: "FINGERPRINT", createdAt: time,
  changeReason: "private-ateliér-note", gemstones: [{ internalAsset: "private-asset" }],
};
const currentVersion = { ...earlierVersion, id: currentVersionId, versionNo: 2, targetSize: 13, isCurrent: false };
const ringPath = `/orders/${orderId}/items/${ringOne}`;
const versionsPath = `${ringPath}/versions`;
const history = { orderId, ringItemId: ringOne, versions: [earlierVersion, currentVersion] };
const handoverPath = `/orders/${orderId}/handover`;
const pickupAppointmentPath = `/orders/${orderId}/pickup-appointment`;
const { GET } = ordersRoute;
const orderSummary = { ...order, itemsCount: 1, totalAmount: 9_500_000, currency: "VND" };
const payment = { id: transactionId, orderId, paymentStage: "FINAL_P3", transactionType: "PAYMENT", amount: 9_500_000,
  currency: "VND", status: "SUCCEEDED", requestedAt: time, completedAt: time, receiptNo: "REC-FIXTURE" };
const paymentPath = `/orders/${orderId}/payments/${transactionId}`;
const paymentStreamPath = `/orders/${orderId}/payments/stream`;
const quote = { id: quoteId, quoteNo: "QUO-FIXTURE", quoteType: "FINAL", versionNo: 1, status: "ISSUED", createdAt: time,
  subtotalAmount: 9_500_000, deliveryAmount: 0, adjustmentAmount: 0, totalAmount: 9_500_000, currency: "VND",
  items: [{ id: "api-line", componentType: "RING_BLANK", description: "18K gold blank", quantity: 1, unitAmount: 9_500_000,
    lineAmount: 9_500_000, priceSourceType: "internal" }] };
const consent = { consentId, orderId, consentType: "SOUNDWAVE_PROCESSING", policyVersion: "private-policy",
  status: "REVOKED", acceptedAt: time, revokedAt, ringItemIds: [ringOne, ringTwo] };
const withdrawPath = `/orders/${orderId}/consents/${consentId}/revoke`;
const source = { sourceId, sourceType: "FINGERPRINT", status: "PROCESSING_FAILED", acceptedAt: time,
  ringItemIds: [ringOne], bindingMode: "SEPARATE", failureCode: "private-failure-code", objectKey: "private-object-key",
  artworkUrl: "https://storage.example.test/private-artwork", checksum: "private-checksum", rawAudioUrl: "private-audio-url" };
const invoicePath = `/orders/${orderId}/invoice`;
const receiptPath = `/orders/${orderId}/payments/${transactionId}/receipt`;

test("order details project the current ring review without changing the order status", async (t) => {
  const { read, override } = setup(t);
  const secondVersionId = "87d80cb7-0e12-44ba-a68c-27c6efdd9d82";
  const first = { ...ring, personalizationPackage: "FINGERPRINT", memoryEnabled: true };
  const second = { ...secondRing, personalizationPackage: "FINGERPRINT", currentVersionId: secondVersionId };
  let secondStatus = "DRAFT";
  let firstStatus = "SUBMITTED";
  override.set(`/orders/${orderId}`, () => envelope({ ...orderDetail, status: "DESIGN_IN_PROGRESS", items: [first, second] }));
  override.set(ringPath, () => envelope({ ...first, orderId, memoryCard: { id: consentId, status: "PENDING" } }));
  override.set(versionsPath, () => envelope({ ...history, versions: [{ ...earlierVersion, status: "SUPERSEDED" }, { ...currentVersion, status: firstStatus }] }));
  override.set(`/orders/${orderId}/items/${ringTwo}/versions`, () => envelope({ ...history, ringItemId: ringTwo,
    versions: [{ ...currentVersion, id: secondVersionId, status: secondStatus }] }));

  const partial = await (await read(`order=${orderId}`)).json();
  assert.equal(partial.order.status, "DESIGN_IN_PROGRESS");
  assert.deepEqual(partial.memoryCards, [{ ringId: ringOne, cardId: consentId, status: "PENDING" }]);
  assert.equal(orderRingReviewLabel(partial.rings[0].review), "Under review");
  assert.deepEqual(orderDesignProgress(partial.rings), { title: "1 of 2 designs submitted", ringId: ringTwo });
  secondStatus = "IN_REVIEW";
  const submitted = await (await read(`order=${orderId}`)).json();
  assert.deepEqual(orderDesignProgress(submitted.rings), { title: "Design under review", ringId: ringOne });
  firstStatus = "MANAGER_APPROVED";
  const oneApproved = await (await read(`order=${orderId}`)).json();
  assert.equal(allEngravingsApproved(oneApproved.rings), false);
  assert.deepEqual(orderDesignProgress(oneApproved.rings), { title: "1 of 2 designs approved", ringId: ringTwo });
  assert.equal(orderRingReviewLabel(oneApproved.rings[0].review), "Approved by Memora");
  secondStatus = "MANAGER_APPROVED";
  const bothApproved = await (await read(`order=${orderId}`)).json();
  assert.equal(bothApproved.order.status, "DESIGN_IN_PROGRESS");
  assert.equal(allEngravingsApproved(bothApproved.rings), true);
  assert.equal(orderDesignProgress(bothApproved.rings).title, "Awaiting final quote");
  secondStatus = "CHANGES_REQUESTED";
  const changes = await (await read(`order=${orderId}`)).json();
  assert.deepEqual(orderDesignProgress(changes.rings), { title: "Design changes requested", ringId: ringTwo, action: "View requested changes" });
});

test("the order journal checks only requested orders and uses the same current design progress as detail", async (t) => {
  const { read, override, calls } = setup(t);
  const stagePath = `/orders/${orderId}`;
  const inaccessiblePath = `/orders/${otherIdentityId}`;
  const item = { ...ring, personalizationPackage: "FINGERPRINT", templateCode: "SIGNET_001_FP", templateVariantId: earlierVersionId,
    materialName: "Yellow Gold 18K", targetSize: 13 };
  let stage = "DESIGN_IN_PROGRESS";
  let version = { ...currentVersion, status: "MANAGER_APPROVED" };
  override.set(stagePath, () => envelope({ ...orderDetail, status: stage, items: [item] }));
  override.set(versionsPath, () => envelope({ ...history, versions: [version] }));
  override.set(inaccessiblePath, () => new Response(null, { status: 404 }));

  assert.equal((await read(`designOrders=${orderId},${orderId}`)).status, 400);
  assert.equal((await read(`designOrders=${orderId}&page=2`)).status, 400);
  assert.deepEqual(calls, []);

  const matching = await (await read(`designOrders=${orderId},${otherIdentityId}`)).json();
  assert.equal(matching.length, 1);
  assert.equal(matching[0].id, orderId);
  assert.deepEqual(new Set(calls), new Set([stagePath, inaccessiblePath, versionsPath]));
  assert.equal(orderDesignProgress(matching[0].rings).title, "Awaiting final quote");
  const detail = await (await read(`order=${orderId}`)).json();
  assert.deepEqual(orderDesignProgress(matching[0].rings), orderDesignProgress(detail.rings));

  version = { ...version, customerConfirmedAt: time };
  const confirmed = await (await read(`designOrders=${orderId}`)).json();
  assert.equal(orderDesignProgress(confirmed[0].rings).title, "Design confirmed");

  stage = "PENDING_FINAL_QUOTE";
  calls.length = 0;
  assert.deepEqual(await (await read(`designOrders=${orderId}`)).json(), [{ id: orderId, status: stage, rings: [{
    id: ringOne, itemNo: 1, templateName: "Aurelia", personalizationPackage: "FINGERPRINT", currentVersionId, materialName: "Yellow Gold 18K",
    targetSize: 13, preview: { templateCode: "SIGNET_001_FP", variantId: earlierVersionId, stones: [] },
  }] }]);
  assert.deepEqual(calls, [stagePath]);

  override.set(stagePath, () => envelope({ ...orderDetail, status: "AWAITING_P2", items: [item],
    currentQuote: { quoteId, quoteType: "FINAL", status: "ISSUED" } }));
  const issued = await (await read(`designOrders=${orderId}`)).json();
  assert.equal(issued[0].status, "AWAITING_P2");
  assert.equal(issued[0].issuedP2QuoteId, quoteId);
});

test("only review and published quote notifications invalidate current order progress", () => {
  for (const notificationType of ["DESIGN_APPROVED", "DESIGN_CHANGES_REQUESTED", "FINAL_QUOTE_READY"]) {
    assert.equal(isOrderProgressNotification(JSON.stringify({ notificationType })), true);
  }
  for (const payload of ["", "null", '{"notificationType":"MARKETING"}', '{"notificationType":1}']) {
    assert.equal(isOrderProgressNotification(payload), false);
  }
});

test("signed-in order history filters a whole page by an exact supported order status", async (t) => {
  const { read, calls, override } = setup(t);
  const path = "/orders?page=2&limit=12&status=COMPLETED";
  for (const query of ["status=SHIPPED", `order=${orderId}&status=COMPLETED`, "status=COMPLETED&status=CANCELLED"]) {
    assert.equal((await read(query)).status, 400);
  }
  assert.deepEqual(calls, []);
  override.set(path, () => envelope([orderSummary], { page: 2, totalPages: 2 }));
  assert.deepEqual(await (await read("page=2&status=COMPLETED")).json(), { page: 2, totalPages: 2, orders: [orderSummary] });
  assert.deepEqual(calls, [path]);
  override.set(path, () => envelope([{ ...orderSummary, status: "CANCELLED" }], { page: 2, totalPages: 2 }));
  assert.equal((await read("page=2&status=COMPLETED")).status, 502);
});

test("signed-in order production authorization exposes only the exact locked versions", async (t) => {
  const { read, calls, override } = setup(t);
  const exactOrderPath = `/orders/${orderId}`;
  const productionPath = `${exactOrderPath}/production-lock`;
  const request = `order=${orderId}&production=authorization`;
  const active = { orderId, lockId: sourceId, lockVersion: 1, status: "ACTIVE", lockedAt: revokedAt,
    finalConfirmationId: consentId, quoteId, items: [
      { ringItemId: ringTwo, ringItemVersionId: earlierVersionId },
      { ringItemId: ringOne, ringItemVersionId: currentVersionId },
    ], privateSnapshot: "hidden" };
  const items = [{ ...secondRing, currentVersionId: earlierVersionId, versionNo: 1 }, ring];
  assert.equal((await read(request, "")).status, 401);
  for (const invalid of ["production=authorization", `${request}&pickup=status`, `${request}&production=authorization`]) {
    assert.equal((await read(invalid)).status, 400);
  }
  assert.deepEqual(calls, []);
  override.set(exactOrderPath, () => envelope({ ...orderDetail, status: "DESIGN_IN_PROGRESS", items }));
  assert.equal((await read(request)).status, 404);
  assert.deepEqual(calls.splice(0), [exactOrderPath]);

  override.set(exactOrderPath, () => envelope({ ...orderDetail, status: "IN_PRODUCTION", items }));
  override.set(productionPath, () => envelope(active));
  assert.equal((await read(`order=${orderId}`)).status, 200);
  assert.ok(!calls.includes(productionPath));
  calls.length = 0;
  const result = await read(request);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await result.json(), { orderId, lockedAt: revokedAt, rings: [
    { itemNo: 1, templateName: ring.templateName, versionNo: 2 },
    { itemNo: 2, templateName: secondRing.templateName, versionNo: 1 },
  ] });
  assert.deepEqual(calls.splice(0), [exactOrderPath, productionPath]);
  for (const fields of [
    { orderId: otherIdentityId }, { lockedAt: "2026-12-02T03:00:00.000Z" },
    { status: "REVOKED" }, { items: [active.items[0], active.items[0]] }, { items: [active.items[0]] },
    { items: [{ ...active.items[0], ringItemVersionId: currentVersionId }, active.items[1]] },
  ]) {
    override.set(productionPath, () => envelope({ ...active, ...fields }));
    assert.equal((await read(request)).status, 409);
  }
  for (const denied of [401, 403, 404, 503]) {
    override.set(productionPath, () => new Response(null, { status: denied }));
    assert.equal((await read(request)).status, denied === 403 ? 404 : denied >= 500 ? 502 : denied);
  }
  override.set(exactOrderPath, () => envelope({ ...orderDetail, status: "AWAITING_FINAL_CONFIRMATION", items }));
  override.set(productionPath, () => new Response(null, { status: 404 }));
  assert.deepEqual(await (await read(request)).json(), { orderId, status: "NO_LOCK_RECORDED" });
  const pending = { orderId, status: "NOT_LOCKED", finalConfirmationId: consentId, quoteId, items: [],
    blockedReason: "RETRYING", blockedCode: "private-service-detail" };
  override.set(productionPath, () => envelope(pending));
  assert.deepEqual(await (await read(request)).json(), { orderId, status: "NOT_LOCKED", blockedReason: "RETRYING" });
  override.set(productionPath, () => envelope({ ...pending, orderId: otherIdentityId }));
  assert.equal((await read(request)).status, 409);
  calls.length = 0;
  override.set(exactOrderPath, () => envelope({ ...orderDetail, id: otherIdentityId, items }));
  assert.equal((await read(request)).status, 404);
  assert.deepEqual(calls, [exactOrderPath]);
});

function envelope(data, meta) {
  return Response.json({ statusCode: 200, message: "SUCCESS", data, ...(meta && { meta }) });
}

function setup(t, config = {}) {
  const settings = {
    MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_SESSION_SECRET: secret,
    ...config,
  };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => { for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  } });
  const expiry = Date.now() + 300_000;
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "fixture-access", accessExpiresAt: expiry, expiresAt: expiry,
    cookies: [{ name: "upstream_refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, Buffer.from(secret, "hex"))}`;
  const calls = [];
  const writes = [];
  const override = new Map();
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const target = new URL(url);
    const path = target.pathname.replace("/api/v1", "") + target.search;
    const headers = new Headers(init.headers);
    calls.push(path);
    assert.equal(init.method ?? "GET", path === pickupAppointmentPath ? "PUT" : path === withdrawPath ? "POST" : "GET");
    assert.equal(headers.get("Authorization"), "Bearer fixture-access");
    assert.equal(headers.get("Cookie"), null);
    assert.equal(headers.get("x-guest-session-id"), null);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    const accept = path === paymentStreamPath ? "text/event-stream"
      : path.endsWith("?format=pdf") ? "application/pdf" : "application/json";
    assert.equal(headers.get("Accept"), accept);
    if (path === pickupAppointmentPath) {
      assert.equal(headers.get("Content-Type"), "application/json");
      writes.push(JSON.parse(init.body));
    }
    if (path === withdrawPath) assert.equal(init.body, undefined);
    if (override.has(path)) return override.get(path)();
    if (path === "/orders?page=2&limit=12") return envelope([orderSummary], { page: 2, limit: 12, total: 14, totalPages: 2 });
    if (path === `/orders/${orderId}`) return envelope(orderDetail);
    if (path === `/orders/${orderId}/quotes`) return envelope({ orderId, quotes: [quote, { status: "DRAFT", quoteNo: "unpublished" }] });
    if (path === `/orders/${orderId}/final-confirmations`) return envelope({ orderId });
    if (path === `/orders/${orderId}/payments`) {
      return envelope({ orderId, totalPaidAmount: payment.amount, currency: "VND", payments: [{ ...payment, providerReference: "private" }] });
    }
    if (path === `/orders/${orderId}/consents`) return envelope({ items: [consent] });
    if (path === `/orders/${orderId}/personalization-sources`) return envelope([source,
      { ...source, sourceType: "SOUNDWAVE", status: "PENDING", acceptedAt: null, ringItemIds: [], bindingMode: null },
      { ...source, status: "DELETED" },
    ]);
    if (path === invoicePath) return envelope({
      invoiceNo: "INV-FIXTURE", orderId, orderNo: order.orderNo, status: "COMPLETED", issuedAt: time,
      totalAmount: payment.amount, totalPaidAmount: payment.amount, remainingAmount: 0, currency: "VND", items: [],
      downloadUrl: "https://external.example.test/private",
    });
    if (path === receiptPath) return envelope({
      receiptNo: payment.receiptNo, transactionId, orderId, orderNo: order.orderNo, paymentStage: payment.paymentStage,
      amount: payment.amount, currency: "VND", paymentMethod: "PAYOS", completedAt: time, issuedAt: time,
      recipientName: "private",
      downloadUrl: "https://external.example.test/private",
    });
    assert.fail(`Unexpected upstream request ${path}`);
  });
  return { calls, override, writes, cookie, read(query, accountCookie = cookie, signal, headers) {
    return GET(new Request(`https://web.example/api/account/orders?${query}`, { signal, headers: {
      Cookie: `${accountCookie}; guest=not-an-account`, Authorization: "Bearer injected", "x-guest-session-id": "ignored", ...headers,
    } }));
  } };
}

const pendingPayos = {
  ...payment, provider: "PAYOS", paymentMethod: "PAYOS", status: "PENDING", completedAt: null,
  metadataJson: "private-attempt-metadata",
};
const paymentQuery = `order=${orderId}&payment=${transactionId}`;
const updateQuery = `${paymentQuery}&paymentUpdate=once`;
const browserHeaders = { "Sec-Fetch-Site": "same-origin" };

test("a signed-in order list distinguishes a missing primary customer identity from an order service error", async (t) => {
  const { read, calls, override } = setup(t);
  const list = "/orders?page=1&limit=12";
  override.set(list, () => Response.json({ message: "Actor customer identity id is required" }, { status: 400 }));
  override.set("/identities/me", () => envelope({ primary: null, guestOrderSync: { status: "NONE" }, private: "do-not-expose" }));

  assert.equal((await read("page=1", "guest-only")).status, 401);
  assert.deepEqual(calls, []);
  const noIdentity = await read("page=1");
  assert.equal(noIdentity.status, 403);
  assert.equal(noIdentity.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await noIdentity.json(), {
    code: "CUSTOMER_IDENTITY_REQUIRED", error: "Orders are temporarily unavailable. Please try again.",
  });
  assert.deepEqual(calls.splice(0), [list, "/identities/me"]);

  for (const data of [{}, { primary: { id: otherIdentityId, contactEmail: "private@example.test", isPrimaryForUser: true } }]) {
    override.set("/identities/me", () => envelope(data));
    const unavailable = await read("page=1");
    assert.equal(unavailable.status, 502);
    assert.doesNotMatch(await unavailable.text(), /CUSTOMER_IDENTITY_REQUIRED|private@example|Actor customer/);
  }
  override.set("/identities/me", () => new Response(null, { status: 401 }));
  assert.equal((await read("page=1")).status, 401);
  assert.deepEqual(calls.splice(0), Array.from({ length: 3 }, () => [list, "/identities/me"]).flat());

  override.set(list, () => envelope([orderSummary], { page: 1, limit: 12, total: 1, totalPages: 1 }));
  assert.equal((await read("page=1")).status, 200);
  assert.deepEqual(calls.splice(0), [list]);
  override.set(`/orders/${orderId}`, () => new Response(null, { status: 400 }));
  assert.equal((await read(`order=${orderId}`)).status, 502);
  assert.deepEqual(calls, [`/orders/${orderId}`]);
});

test("opt-in payment updates recheck the exact signed-in order and payment before opening the stream", async (t) => {
  const { read, calls, override } = setup(t);
  override.set(paymentPath, () => envelope(pendingPayos));
  const detail = await read(paymentQuery);
  assert.equal(detail.status, 200);
  const display = await detail.json();
  assert.equal(display.canWatchStatus, true);
  assert.equal(display.payment.provider, undefined);
  assert.equal(display.payment.metadataJson, undefined);
  assert.deepEqual(calls.splice(0), [`/orders/${orderId}`, paymentPath]);

  assert.equal((await read(updateQuery)).status, 403);
  assert.equal((await read(updateQuery, "guest-only", undefined, browserHeaders)).status, 401);
  assert.equal((await read(`order=${orderId}&paymentUpdate=once`, undefined, undefined, browserHeaders)).status, 400);
  assert.deepEqual(calls, []);
  override.set(`/orders/${orderId}`, () => envelope({ ...orderDetail, id: otherIdentityId }));
  assert.equal((await read(updateQuery, undefined, undefined, browserHeaders)).status, 404);
  assert.deepEqual(calls.splice(0), [`/orders/${orderId}`]);
  override.delete(`/orders/${orderId}`);
  override.set(paymentPath, () => envelope({ ...pendingPayos, id: otherIdentityId }));
  assert.equal((await read(updateQuery, undefined, undefined, browserHeaders)).status, 404);
  assert.deepEqual(calls, [`/orders/${orderId}`, paymentPath]);
});

test("payment status watching requires a live PayOS invoice attempt", async (t) => {
  const { read, calls, override } = setup(t);
  override.set(paymentPath, () => envelope(pendingPayos));
  assert.equal((await (await read(paymentQuery)).json()).canWatchStatus, true);
  assert.deepEqual(calls.splice(0), [`/orders/${orderId}`, paymentPath]);

  for (const changes of [
    { provider: undefined }, { paymentMethod: "CASH" }, { status: "SUCCEEDED" },
    { transactionType: "REFUND" }, { amount: 0 }, { paymentStage: "SERVICE_FEE" }, { expiresAt: time },
  ]) {
    override.set(paymentPath, () => envelope({ ...pendingPayos, ...changes }));
    assert.equal((await read(updateQuery, undefined, undefined, browserHeaders)).status, 204);
    assert.deepEqual(calls.splice(0), [`/orders/${orderId}`, paymentPath]);
  }
});

test("payment events only send a refresh signal for the exact successful transaction", async (t) => {
  const { read, calls, override } = setup(t);
  const exact = { orderId, transactionId, status: "SUCCEEDED", amount: 17, context: "private-event-metadata" };
  const event = (type, fields) => `event: ${type}\r\ndata: ${JSON.stringify(fields)}\r\n\r\n`;
  let cancelled = false;
  override.set(paymentPath, () => envelope(pendingPayos));
  override.set(paymentStreamPath, () => new Response(new ReadableStream({
    start(controller) {
      const encode = new TextEncoder();
      controller.enqueue(encode.encode(event("connected", exact) + event("payment.succeeded", { ...exact, orderId: otherIdentityId })));
      controller.enqueue(encode.encode(event("payment.succeeded", { ...exact, transactionId: otherIdentityId })));
      controller.enqueue(encode.encode(event("payment.succeeded", { ...exact, status: "PENDING" })));
      const matching = event("payment.succeeded", exact);
      controller.enqueue(encode.encode(matching.slice(0, -1)));
      controller.enqueue(encode.encode(matching.slice(-1)));
    },
    cancel() { cancelled = true; },
  }), { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Set-Cookie": "private-event-cookie" } }));
  const response = await read(updateQuery, undefined, undefined, browserHeaders);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Set-Cookie"), null);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { refresh: true });
  assert.deepEqual(calls.splice(0), [`/orders/${orderId}`, paymentPath, paymentStreamPath]);
  assert.equal(cancelled, true);
});

test("payment status relay ends on an oversized frame, disconnected client, or wrong content type", async (t) => {
  const { read, calls, override } = setup(t);
  override.set(paymentPath, () => envelope(pendingPayos));
  override.set(paymentStreamPath, () => new Response("a".repeat(4097) + "\n\n", { headers: { "Content-Type": "text/event-stream" } }));
  assert.equal((await read(updateQuery, undefined, undefined, browserHeaders)).status, 204);
  override.set(paymentStreamPath, () => Response.json({ refresh: true }));
  assert.equal((await read(updateQuery, undefined, undefined, browserHeaders)).status, 204);
  const controller = new AbortController();
  let cancelled = false;
  override.set(paymentStreamPath, () => {
    setImmediate(() => controller.abort());
    return new Response(new ReadableStream({ cancel() { cancelled = true; } }), {
      headers: { "Content-Type": "text/event-stream" },
    });
  });
  assert.equal((await read(updateQuery, undefined, controller.signal, browserHeaders)).status, 204);
  assert.equal(cancelled, true);
  assert.deepEqual(calls, Array.from({ length: 3 }, () => [`/orders/${orderId}`, paymentPath, paymentStreamPath]).flat());
});

test("downloads an issued invoice or exact payment receipt through the signed-in owner's fixed path", async (t) => {
  const { read, override, calls } = setup(t);
  const document = await PDFDocument.create();
  document.addPage().drawText("Test sales document");
  const pdf = await document.save();
  for (const { path, query, name } of [
    { path: invoicePath, query: `order=${orderId}`, name: `invoice-${orderId}.pdf` },
    { path: receiptPath, query: `order=${orderId}&receipt=${transactionId}`, name: `receipt-${transactionId}.pdf` },
  ]) {
    override.set(`${path}?format=pdf`, () => new Response(pdf, { headers: {
      "Content-Type": "application/pdf", "Content-Disposition": "attachment; filename=untrusted.pdf",
      "Set-Cookie": "untrusted=1", "Cache-Control": "public, max-age=86400",
    } }));
    const response = await read(`${query}&download=pdf`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Content-Type"), "application/pdf");
    assert.equal(response.headers.get("Content-Disposition"), `attachment; filename="${name}"`);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(response.headers.get("Set-Cookie"), null);
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), pdf);
    assert.deepEqual(calls.splice(0), [`/orders/${orderId}`, path, `${path}?format=pdf`]);
  }
});

test("new Account Order reads reject mixed selections and verify the order ID before every subresource", async (t) => {
  const { read, calls, override } = setup(t);
  const query = `order=${orderId}`;
  for (const invalid of [
    `${query}&timeline=activity&receipt=${transactionId}`,
    `${query}&quote=${quoteId}`, `${query}&quoteVersion=1`,
    `${query}&quote=${quoteId}&quoteVersion=0`, `${query}&quote=${quoteId}&quoteVersion=2147483648`,
    `${query}&placement=${ringOne}`, `${query}&placementVersion=${currentVersionId}`,
    `${query}&placement=${ringOne}&placementVersion=${currentVersionId}&timeline=activity`,
  ]) {
    assert.equal((await read(invalid)).status, 400);
    assert.deepEqual(calls, []);
  }

  const path = `/orders/${orderId}`;
  override.set(path, () => envelope({ ...orderDetail, id: otherIdentityId }));
  for (const subview of [
    "timeline=activity", `quote=${quoteId}&quoteVersion=1`, `placement=${ringOne}&placementVersion=${currentVersionId}`,
  ]) {
    assert.equal((await read(`${query}&${subview}`)).status, 404);
    assert.deepEqual(calls.splice(0), [path]);
  }
});

test("order activity lazy read binds the exact owned order and leaves derived stages private", async (t) => {
  const { read, calls, override } = setup(t);
  const path = `/orders/${orderId}`;
  const recorded = {
    orderId, orderNo: order.orderNo, currentStatus: order.status,
    events: [{ eventType: "ORDER_CREATED", status: "COMPLETED", occurredAt: time, description: "private audit description" }],
    stageGates: [{ stageCode: "P1", status: "COMPLETED", completedAt: time }],
  };
  override.set(`${path}/timeline`, () => envelope(recorded));
  const response = await read(`order=${orderId}&timeline=activity`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(calls.splice(0), [path, `${path}/timeline`]);
  const delivered = await response.json();
  assert.equal(delivered.events.length, 1);
  assert.match(JSON.stringify(delivered), /ORDER_CREATED/);
  assert.doesNotMatch(JSON.stringify(delivered), /private audit description|stageGates|P1/);
  override.set(`${path}/timeline`, () => envelope({ ...recorded, orderNo: "different order" }));
  assert.equal((await read(`order=${orderId}&timeline=activity`)).status, 502);
});

test("quote detail reads only an available selected version for the owned order", async (t) => {
  const { read, calls, override } = setup(t);
  const path = `/orders/${orderId}`;
  const detailPath = `${path}/quotes/${quoteId}`;
  const query = `order=${orderId}&quote=${quoteId}&quoteVersion=`;
  override.set(path, () => envelope({ ...orderDetail, items: [ring, secondRing] }));
  override.set(`${path}/quotes`, () => envelope({ orderId, quotes: [{ ...quote, items: undefined }] }));
  override.set(detailPath, () => envelope({ ...quote, items: [{ ...quote.items[0], ringItemId: ringTwo }] }));
  assert.equal((await read(`${query}2`)).status, 404);
  assert.deepEqual(calls.splice(0), [path, `${path}/quotes`]);

  const result = await read(`${query}1`);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(calls.splice(0), [path, `${path}/quotes`, detailPath]);
  const quoteDetail = await result.json();
  assert.equal(quoteDetail.quote.id, quote.id);
  assert.equal(quoteDetail.lines[0].ringNumber, 2);
  assert.equal(quoteDetail.lines[0].description, "18K gold blank");
  assert.doesNotMatch(JSON.stringify(quoteDetail), /internal|api-line|ringItemId/);

  override.set(detailPath, () => envelope({ ...quote, status: "DRAFT" }));
  assert.equal((await read(`${query}1`)).status, 409);
  override.set(detailPath, () => envelope({ ...quote, items: [{ ...quote.items[0], ringItemId: otherIdentityId }] }));
  assert.equal((await read(`${query}1`)).status, 502);
});

test("account quote detail renders the exact published row without a dedicated read", async (t) => {
  const { read, calls, override } = setup(t);
  const path = `/orders/${orderId}`;
  const listed = { ...quote, items: [{ ...quote.items[0], ringItemId: ringTwo }] };
  const query = `order=${orderId}&quote=${quoteId}&quoteVersion=1`;
  override.set(path, () => envelope({ ...orderDetail, items: [ring, secondRing] }));
  override.set(`${path}/quotes`, () => envelope({ orderId, quotes: [{ ...quote, id: otherIdentityId, versionNo: 2 }, listed] }));
  const response = await read(query);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.quote.id, quoteId);
  assert.equal(body.lines[0].ringNumber, 2);
  assert.doesNotMatch(JSON.stringify(body), /internal|api-line|ringItemId/);
  assert.deepEqual(calls.splice(0), [path, `${path}/quotes`]);

  for (const contradictory of [{ ...listed, orderId: otherIdentityId },
    { ...listed, items: [{ ...listed.items[0], ringItemId: otherIdentityId }] },
    { ...listed, items: [{ ...listed.items[0], lineAmount: "not an amount" }] },
    { ...listed, items: null }]) {
    override.set(`${path}/quotes`, () => envelope({ orderId, quotes: [contradictory] }));
    assert.equal((await read(query)).ok, false);
    assert.deepEqual(calls.splice(0), [path, `${path}/quotes`]);
  }
});

test("placement refuses older versions and non-Fingerprint rings before reading a source", async (t) => {
  const { read, calls, override } = setup(t);
  const path = `/orders/${orderId}`;
  override.set(path, () => envelope({ ...orderDetail, items: [
    { ...ring, personalizationPackage: "FINGERPRINT" }, { ...secondRing, personalizationPackage: "SOUNDWAVE" },
  ] }));
  assert.equal((await read(`order=${orderId}&placement=${ringOne}&placementVersion=${earlierVersionId}`)).status, 409);
  assert.deepEqual(calls.splice(0), [path]);
  assert.equal((await read(`order=${orderId}&placement=${ringTwo}&placementVersion=${currentVersionId}`)).status, 404);
  assert.deepEqual(calls.splice(0), [path]);
});

test("requires session, exact IDs and issued document metadata before fetching PDF", async (t) => {
  const { read, override, calls } = setup(t);
  assert.equal((await read(`order=${orderId}&download=pdf`, "")).status, 401);
  for (const query of ["page=1&download=pdf", `order=${orderId}&download=pdf&download=pdf`,
    `order=${orderId}&receipt=../../me&download=pdf`, `order=${orderId}&download=external`]) {
    assert.equal((await read(query)).status, 400);
  }
  assert.deepEqual(calls, []);

  override.set(`/orders/${orderId}`, () => envelope({ ...orderDetail, id: otherIdentityId }));
  assert.equal((await read(`order=${orderId}&download=pdf`)).status, 404);
  assert.deepEqual(calls.splice(0), [`/orders/${orderId}`]);
  override.delete(`/orders/${orderId}`);

  const mismatched = { receiptNo: payment.receiptNo, orderId, transactionId: quoteId, orderNo: order.orderNo,
    paymentStage: payment.paymentStage, amount: payment.amount, currency: payment.currency, paymentMethod: "PAYOS",
    completedAt: time, issuedAt: time };
  override.set(receiptPath, () => envelope(mismatched));
  assert.equal((await read(`order=${orderId}&receipt=${transactionId}&download=pdf`)).status, 404);
  assert.deepEqual(calls.splice(0), [`/orders/${orderId}`, receiptPath]);

  override.set(invoicePath, () => new Response(null, { status: 404 }));
  assert.equal((await read(`order=${orderId}&download=pdf`)).status, 404);
  assert.deepEqual(calls.splice(0), [`/orders/${orderId}`, invoicePath]);
});

test("rejects non-PDF, truncated and oversized binary downloads and exposes a retry error", async (t) => {
  const { read, override } = setup(t);
  let oversizedCancelled = false;
  const sizedStream = new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(2 * 1024 * 1024 + 1)); },
    cancel() { oversizedCancelled = true; },
  });
  const invalid = [
    () => envelope({ pdfBytes: "embedded JSON" }),
    () => new Response("%PDF-1.7\ntruncated", { headers: { "Content-Type": "application/pdf" } }),
    () => new Response("%PDF-1.7", { headers: { "Content-Type": "application/pdf", "Content-Length": "2097153" } }),
    () => new Response(sizedStream, { headers: { "Content-Type": "application/pdf" } }),
    () => Response.redirect("https://external.example.test/private"),
    () => new Response(null, { status: 503 }),
  ];
  for (const pdf of invalid) {
    override.set(`${invoicePath}?format=pdf`, pdf);
    const response = await read(`order=${orderId}&download=pdf`);
    assert.equal(response.status, 502);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    assert.equal(response.headers.get("Content-Disposition"), null);
    assert.match((await response.json()).error, /try again/i);
  }
  assert.equal(oversizedCancelled, true);
});

test("cancels a stalled document stream when the download request is aborted", async (t) => {
  const { read, override } = setup(t);
  const { promise: started, resolve: start } = Promise.withResolvers();
  let cancelled = false;
  override.set(`${invoicePath}?format=pdf`, () => new Response(new ReadableStream({
    pull() { start(); },
    cancel() { cancelled = true; },
  }), { headers: { "Content-Type": "application/pdf" } }));
  const controller = new AbortController();
  const response = read(`order=${orderId}&download=pdf`, undefined, controller.signal);
  await started;
  controller.abort();
  assert.equal((await response).status, 502);
  assert.equal(cancelled, true);
});

test("order history reads the exact page with the signed-in account alone and projects customer fields", async (t) => {
  const { read, calls, override } = setup(t);
  assert.equal((await read("page=2", "")).status, 401);
  assert.equal((await read("page=2&page=2")).status, 400);
  assert.equal((await read("order=../../me")).status, 400);
  assert.deepEqual(calls, []);
  const response = await read("page=2");
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { orders: [{ ...order, itemsCount: 1, totalAmount: 9_500_000, currency: "VND" }], page: 2, totalPages: 2, limit: 12, total: 14 });
  assert.deepEqual(calls, ["/orders?page=2&limit=12"]);
  const path = "/orders?page=2&limit=12";
  override.set(path, () => envelope([orderSummary], { page: 1, totalPages: 2 }));
  assert.equal((await read("page=2")).status, 502);
  override.set(path, () => envelope([orderSummary, orderSummary], { page: 2, totalPages: 2 }));
  assert.equal((await read("page=2")).status, 502);
});

test("complete account order history is private, bounded and uses only owned summary pages", async (t) => {
  const { read, calls, override } = setup(t);
  const path = "/orders?page=1&limit=12";
  const first = Array.from({ length: 12 }, (_, i) => ({ ...orderSummary,
    id: `10000000-0000-4000-8000-${String(i).padStart(12, "0")}`, ownerCustomerIdentityId: "private" }));
  override.set(path, () => envelope(first, { page: 1, limit: 12, total: 13, totalPages: 2 }));
  override.set("/orders?page=2&limit=12", () => envelope([{ ...orderSummary, totalAmount: null }], { page: 2, limit: 12, total: 13, totalPages: 2 }));
  assert.equal((await read("history=complete", "")).status, 401);
  assert.equal((await read("history=complete&page=1")).status, 400);
  assert.deepEqual(calls, []);
  const response = await read("history=complete");
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  const result = await response.json();
  assert.equal(result.orders.length, 13);
  assert.equal(result.orders.at(-1).totalAmount, null);
  assert.doesNotMatch(JSON.stringify(result), /ownerCustomerIdentityId/);
  assert.deepEqual(calls.splice(0), [path, "/orders?page=2&limit=12"]);
  override.set(path, () => envelope(first, { page: 1, limit: 12, total: 121, totalPages: 11 }));
  const limited = await read("history=complete");
  assert.equal(limited.status, 409);
  assert.equal((await limited.json()).code, "ORDER_HISTORY_INCOMPLETE");
  assert.deepEqual(calls, [path]);
});

test("order detail projects BE payment amounts and keeps pending attempt identifiers private", async (t) => {
  const { read, override } = setup(t);
  const path = `/orders/${orderId}`;
  const stage = {
    stage: "DEPOSIT_P1", orderTotal: 9_350_000, currency: "VND", expiresAt: revokedAt,
  };
  const upstream = {
    ...stage, amountDue: 2_805_000, canPay: true, linkUrl: "https://private.example/pay",
    pendingAttempt: { transactionId, expiresAt: revokedAt, providerReference: "private-attempt" },
  };
  override.set(path, () => envelope({ ...orderDetail, status: "AWAITING_P1", nextPayment: upstream }));
  const current = await (await read(`order=${orderId}`)).json();
  assert.deepEqual(current.nextPayment, { state: "ready", value: {
    ...stage, amountDue: 2_805_000, paidAmount: 0, canPay: true, pendingAttempt: { expiresAt: revokedAt },
  } });

  const credited = { ...stage, paidAmount: 2_805_000 };
  override.set(path, () => envelope({ ...orderDetail, status: "AWAITING_P1", nextPayment: credited }));
  const settled = await (await read(`order=${orderId}`)).json();
  assert.deepEqual(settled.nextPayment, { state: "ready", value: { ...credited, amountDue: 0, canPay: false } });

  override.set(path, () => envelope({ ...orderDetail, status: "AWAITING_P1", nextPayment: { ...upstream, amountDue: -10 } }));
  const malformed = await (await read(`order=${orderId}`)).json();
  assert.deepEqual(malformed.nextPayment, { state: "unavailable" });
  assert.equal(malformed.payments.state, "ready");

  override.delete(path);
  const noStage = await (await read(`order=${orderId}`)).json();
  assert.deepEqual(noStage.nextPayment, { state: "absent" });
});

test("owned order detail exposes only the bound cancellation status and timestamps when BE supplies them", async (t) => {
  const { read, override } = setup(t);
  const path = `/orders/${orderId}`;
  const requestId = "13d4abf4-51eb-47ca-9fee-00f3886eac71";
  const cancellation = { requestId, status: "REFUND_PENDING", orderStatus: "IN_PRODUCTION",
    requestedAt: time, decidedAt: revokedAt, reason: "private-cancellation-reason", decisionReason: "private-decision-reason",
    refundAmount: 1000000, deductionAmount: 100000, paymentCredit: 1100000 };
  override.set(path, () => envelope({ ...orderDetail, status: "IN_PRODUCTION", cancellationRequest: cancellation }));
  const response = await read(`order=${orderId}`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  const detail = await response.json();
  assert.deepEqual(detail.cancellation, { status: "REFUND_PENDING", requestedAt: time, decidedAt: revokedAt });
  assert.doesNotMatch(JSON.stringify(detail), new RegExp(`${requestId}|private-cancellation-reason|private-decision-reason`));

  for (const cancellationRequest of [undefined, null, {}, { ...cancellation, orderStatus: "CANCELLED" },
    { ...cancellation, requestId: "invalid" }, { ...cancellation, status: "UNKNOWN" },
    { ...cancellation, requestedAt: "2026-12-02T03:00:00Z" }, { ...cancellation, requestedAt: revokedAt, decidedAt: time }]) {
    override.set(path, () => envelope({ ...orderDetail, status: "IN_PRODUCTION", cancellationRequest }));
    const fallback = await read(`order=${orderId}`);
    assert.equal(fallback.status, 200);
    assert.equal((await fallback.json()).cancellation, undefined);
  }

  override.set(path, () => envelope({ ...orderDetail, id: otherIdentityId, status: "IN_PRODUCTION", cancellationRequest: cancellation }));
  assert.equal((await read(`order=${orderId}`)).status, 404);
});

test("ring history reads only the selected ring of an owned order and projects its versions", async (t) => {
  const { read, calls, override } = setup(t);
  const detailPath = `/orders/${orderId}`;
  override.set(detailPath, () => envelope({ ...orderDetail, status: "IN_PRODUCTION", items: [secondRing, ring] }));
  override.set(versionsPath, () => envelope(history));

  const order = await (await read(`order=${orderId}`)).json();
  assert.deepEqual(order.rings, [
    { id: ringOne, itemNo: 1, templateName: "Aurelia", currentVersionId },
    { id: ringTwo, itemNo: 2, templateName: "Bar", currentVersionId },
  ]);
  assert.equal(calls.includes(versionsPath), false);
  calls.length = 0;

  const response = await read(`order=${orderId}&ring=${ringOne}`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(calls, [detailPath, versionsPath]);
  const result = await response.json();
  assert.deepEqual(result.ring, { id: ringOne, itemNo: 1, templateName: "Aurelia" });
  assert.equal(result.order.id, orderId);
  assert.equal(result.replacementCertificates, undefined);
  assert.deepEqual(result.versions, [currentVersion, earlierVersion].map((entry) => ({
    id: entry.id, versionNo: entry.versionNo, templateName: entry.templateName, materialName: entry.materialName,
    targetSize: entry.targetSize, personalizationPackage: entry.personalizationPackage, createdAt: entry.createdAt,
    isCurrent: entry.id === currentVersionId,
  })));
  assert.doesNotMatch(JSON.stringify(result), /private|changeReason|gemstones/);
});

test("ring history offers the SoundWave check only for the editable current release version", async (t) => {
  const { read, override } = setup(t);
  override.set(`/orders/${orderId}`, () => envelope({ ...orderDetail, status: "DESIGN_IN_PROGRESS",
    items: [{ ...ring, personalizationPackage: "SOUNDWAVE" }] }));
  for (const [status, eligible] of [["DRAFT", true], ["CHANGES_REQUESTED", true], ["READY_FOR_REVIEW", true],
    ["MANAGER_APPROVED", undefined], [undefined, undefined]]) {
    override.set(versionsPath, () => envelope({ ...history, versions: [
      { ...earlierVersion, personalizationPackage: "SOUNDWAVE", status: "DRAFT" },
      { ...currentVersion, personalizationPackage: "SOUNDWAVE", status },
    ] }));
    const response = await read(`order=${orderId}&ring=${ringOne}`);
    assert.equal(response.status, 200);
    const { versions } = await response.json();
    assert.equal(versions[0].canCheckSoundwave, eligible);
    assert.equal(versions[1].canCheckSoundwave, undefined);
    assert.equal(versions[0].status, status);
    assert.equal(versions[1].status, "DRAFT");
  }
});

test("ring history rejects malformed scope, foreign order IDs and stale or mismatched version records", async (t) => {
  const { read, calls, override } = setup(t);
  const detailPath = `/orders/${orderId}`;
  const query = `order=${orderId}&ring=${ringOne}`;
  for (const invalid of [`ring=${ringOne}`, `${query}&ring=${ringOne}`, `${query}&receipt=${transactionId}`, `${query}&download=pdf`]) {
    assert.equal((await read(invalid)).status, 400);
  }
  assert.equal((await read(query, "")).status, 401);
  assert.deepEqual(calls, []);
  for (const items of [undefined, [secondRing], [ring, { ...ring, itemNo: 2 }]]) {
    override.set(detailPath, () => envelope({ ...orderDetail, items }));
    assert.equal((await read(query)).status, 404);
  }
  override.set(detailPath, () => envelope({ ...orderDetail, id: otherIdentityId, items: [ring] }));
  assert.equal((await read(query)).status, 404);
  assert.equal(calls.includes(versionsPath), false);

  override.set(detailPath, () => envelope({ ...orderDetail, fulfillmentMode: "DELIVERY", items: [ring] }));
  for (const changed of [
    { orderId: quoteId }, { ringItemId: ringTwo }, { versions: [earlierVersion, earlierVersion] },
    { versions: [earlierVersion] }, { versions: [earlierVersion, { ...currentVersion, versionNo: 3 }] },
  ]) {
    override.set(versionsPath, () => envelope({ ...history, ...changed }));
    assert.equal((await read(query)).status, 502);
  }
  override.set(versionsPath, () => new Response(null, { status: 403 }));
  assert.equal((await read(query)).status, 404);
  override.set(versionsPath, () => new Response(null, { status: 401 }));
  assert.equal((await read(query)).status, 401);
});

test("replacement certificates are read only for the selected current ring in an eligible owned pickup order", async (t) => {
  const { read, calls, override } = setup(t);
  const detailPath = `/orders/${orderId}`;
  const query = `order=${orderId}&ring=${ringOne}`;
  const selected = { ...ring, orderId, privateAsset: "private-model" };
  const row = {
    gemstoneSlotId: consentId, lockedCertificateProvider: "GIA", lockedCertificateNumber: "ORIGINAL-001",
    certificateProvider: "IGI", certificateNumber: "REPLACEMENT-002", reportUrl: "private-report-link",
  };
  override.set(detailPath, () => envelope({ ...orderDetail, status: "READY_FOR_HANDOVER", items: [ring, secondRing] }));
  override.set(versionsPath, () => envelope(history));
  override.set(ringPath, () => envelope({ ...selected, replacementCertificates: [row] }));
  const response = await read(query);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(calls.splice(0), [detailPath, versionsPath, ringPath]);
  const result = await response.json();
  assert.deepEqual(result.replacementCertificates, { state: "ready", value: [{
    previous: { provider: "GIA", certificateNo: "ORIGINAL-001" },
    replacement: { provider: "IGI", certificateNo: "REPLACEMENT-002" },
  }] });
  assert.doesNotMatch(JSON.stringify(result), /private|gemstoneSlotId/);

  override.set(ringPath, () => envelope(selected));
  assert.deepEqual((await (await read(query)).json()).replacementCertificates, { state: "ready", value: [] });
  for (const changes of [
    { orderId: quoteId }, { id: ringTwo }, { itemNo: 2 }, { currentVersionId: earlierVersionId }, { versionNo: 1 },
    { replacementCertificates: [row, row] }, { replacementCertificates: [{ ...row, certificateNumber: "" }] },
  ]) {
    override.set(ringPath, () => envelope({ ...selected, replacementCertificates: [row], ...changes }));
    const invalid = await (await read(query)).json();
    assert.deepEqual(invalid.replacementCertificates, { state: "unavailable" });
    assert.equal(invalid.versions[0].id, currentVersionId);
  }
  override.set(ringPath, () => new Response(null, { status: 503 }));
  assert.deepEqual((await (await read(query)).json()).replacementCertificates, { state: "unavailable" });
  override.set(ringPath, () => new Response(null, { status: 401 }));
  assert.equal((await read(query)).status, 401);
  calls.length = 0;
  override.set(detailPath, () => envelope({ ...orderDetail, fulfillmentMode: "DELIVERY", items: [ring] }));
  assert.equal((await (await read(query)).json()).replacementCertificates, undefined);
  assert.deepEqual(calls, [detailPath, versionsPath]);
});

const soundwaveSource = {
  status: "READY", durationMs: 10_000, segmentStartMs: 0, segmentDurationMs: 3000,
  currentStyle: "CLASSIC", acceptedStyle: "HAIRLINE",
  rawAudioUrl: "https://storage.example.test/private-recording",
  segmentAudioUrl: "https://storage.example.test/private-segment",
  styles: [{ code: "CLASSIC" }, { code: "HAIRLINE", generated: true, previewSvgUrl: "https://storage.example.test/private-wavecode" }],
};
const soundwaveSummary = {
  state: "ready", durationMs: 10_000, segmentStartMs: 0, segmentDurationMs: 3000, style: "HAIRLINE", styleAccepted: true,
};

test("SoundWave source summaries report a generated source style and an exact three-second segment", () => {
  const wrap = (data) => ({ statusCode: 200, data });
  assert.deepEqual(readSoundwaveSourceSummary(wrap(soundwaveSource)), soundwaveSummary);
  assert.deepEqual(readSoundwaveSourceSummary(wrap(soundwaveSource), "https://storage.example.test"),
    { ...soundwaveSummary, playbackUrl: soundwaveSource.rawAudioUrl });
  assert.deepEqual(readSoundwaveSourceSummary(wrap(soundwaveSource), "https://other.example.test"), soundwaveSummary);
  assert.deepEqual(readSoundwaveSourceSummary(wrap({ ...soundwaveSource, currentStyle: "HAIRLINE", acceptedStyle: null })),
    { ...soundwaveSummary, styleAccepted: false });
  for (const changes of [{ segmentDurationMs: 3001 }, { segmentStartMs: 7001 }, { status: "PROCESSING" },
    { acceptedStyle: null }, { styles: [soundwaveSource.styles[1], soundwaveSource.styles[1]] }]) {
    assert.deepEqual(readSoundwaveSourceSummary(wrap({ ...soundwaveSource, ...changes })), { state: "unavailable" });
  }
});

test("SoundWave details match dedicated or shared sources and current consent", async (t) => {
  const { read, calls, override } = setup(t, { MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN: "https://storage.example.test" });
  const playableSource = { ...soundwaveSummary, playbackUrl: soundwaveSource.rawAudioUrl };
  const detailPath = `/orders/${orderId}`;
  const sourcesPath = detailPath + "/personalization-sources";
  const consentsPath = detailPath + "/consents";
  const wavecodePath = `/personalization-sources/${sourceId}/wavecode`;
  const secondWavecodePath = `/personalization-sources/${otherIdentityId}/wavecode`;
  const query = `order=${orderId}&wavecode=${ringOne}&wavecodeVersion=${currentVersionId}`;
  const exact = [detailPath, sourcesPath, consentsPath];
  const soundwaveRing = { ...ring, personalizationPackage: "SOUNDWAVE" };
  const orderPayload = { ...orderDetail, status: "DESIGN_IN_PROGRESS", items: [soundwaveRing] };
  const approved = { ...consent, status: "ACCEPTED", revokedAt: null, ringItemIds: [ringOne] };
  const ready = { ...source, sourceType: "SOUNDWAVE", status: "READY", acceptedAt: time, ringItemIds: [ringOne], bindingMode: "N/A" };
  let current = orderPayload;
  let afterRead;
  let activeConsent = approved;
  let bound = ready;
  override.set(detailPath, () => envelope(current));
  override.set(sourcesPath, () => envelope([bound]));
  override.set(consentsPath, () => envelope({ items: [activeConsent] }));
  override.set(wavecodePath, () => { afterRead?.(); return envelope(soundwaveSource); });
  override.set(versionsPath, () => envelope({
    ...history, versions: [earlierVersion, { ...currentVersion, personalizationPackage: "SOUNDWAVE" }],
  }));

  assert.equal((await read(query, "")).status, 401);
  assert.equal((await read(`order=${orderId}&wavecode=${ringOne}`)).status, 400);
  assert.equal((await read(`${query}&ring=${ringOne}`)).status, 400);
  assert.deepEqual(calls, []);
  assert.equal((await (await read(`order=${orderId}&ring=${ringOne}`)).json()).soundwaveSourceAvailable, true);
  assert.deepEqual(calls.splice(0), [detailPath, versionsPath]);
  assert.equal((await read(query.replace(currentVersionId, earlierVersionId))).status, 409);
  assert.deepEqual(calls.splice(0), [detailPath]);
  current = { ...orderPayload, items: [soundwaveRing, secondRing] };
  assert.equal((await read(query.replace(ringOne, ringTwo))).status, 404);
  assert.deepEqual(calls.splice(0), [detailPath]);
  for (const changes of [{ bindingMode: "SHARED" }, { status: "PROCESSING" }, { ringItemIds: [ringTwo] }]) {
    bound = { ...ready, ...changes };
    assert.deepEqual((await (await read(query)).json()).source, { state: "unavailable" });
    assert.deepEqual(calls.splice(0), exact);
  }
  bound = { ...ready, bindingMode: "SEPARATE" };
  const response = await read(query);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { orderId, ringId: ringOne, versionId: currentVersionId, source: playableSource });
  assert.deepEqual(calls.splice(0), [...exact, wavecodePath, ...exact]);
  afterRead = () => { activeConsent = { ...approved, status: "REVOKED", revokedAt }; };
  assert.deepEqual((await (await read(query)).json()).source, { state: "unavailable" });
  assert.deepEqual(calls.splice(0), [...exact, wavecodePath, ...exact]);
  activeConsent = approved;
  afterRead = () => { bound = { ...ready, sourceId: consentId }; };
  assert.deepEqual((await (await read(query)).json()).source, { state: "unavailable" });
  calls.length = 0;

  current = { ...orderPayload, items: [soundwaveRing, { ...secondRing, currentVersionId: earlierVersionId, personalizationPackage: "SOUNDWAVE" }] };
  override.set(sourcesPath, () => envelope([
    { ...ready, bindingMode: "SEPARATE" },
    { ...ready, sourceId: otherIdentityId, ringItemIds: [ringTwo], bindingMode: "SEPARATE" },
  ]));
  override.set(consentsPath, () => envelope({ items: [approved, { ...approved, consentId: transactionId, ringItemIds: [ringTwo] }] }));
  override.set(secondWavecodePath, () => envelope({ ...soundwaveSource, segmentStartMs: 1200 }));
  const second = await read(query.replace(ringOne, ringTwo).replace(currentVersionId, earlierVersionId));
  assert.deepEqual(await second.json(), {
    orderId, ringId: ringTwo, versionId: earlierVersionId, source: { ...playableSource, segmentStartMs: 1200 },
  });
  assert.deepEqual(calls, [...exact, secondWavecodePath, ...exact]);
  calls.length = 0;

  const shared = { ...ready, bindingMode: "SHARED", ringItemIds: [ringOne, ringTwo] };
  const sharedConsent = { ...approved, ringItemIds: [ringTwo, ringOne] };
  const otherSource = { ...ready, sourceId: otherIdentityId, ringItemIds: [ringTwo] };
  override.set(sourcesPath, () => envelope([shared, otherSource]));
  override.set(consentsPath, () => envelope({ items: [sharedConsent] }));
  assert.deepEqual((await (await read(query)).json()).source, { state: "unavailable" });
  assert.deepEqual(calls.splice(0), exact);
  override.set(sourcesPath, () => envelope([shared]));
  override.set(consentsPath, () => envelope({ items: [approved] }));
  assert.deepEqual((await (await read(query)).json()).source, { state: "unavailable" });
  assert.deepEqual(calls.splice(0), exact);
  override.set(consentsPath, () => envelope({ items: [sharedConsent] }));
  override.set(wavecodePath, () => envelope(soundwaveSource));
  assert.deepEqual(await (await read(query)).json(), {
    orderId, ringId: ringOne, versionId: currentVersionId, source: playableSource, sharedSource: true,
  });
  assert.deepEqual(calls.splice(0), [...exact, wavecodePath, ...exact]);

  const dualSoundwaveOrder = current;
  override.set(wavecodePath, () => {
    current = { ...dualSoundwaveOrder, items: [soundwaveRing, secondRing] };
    return envelope(soundwaveSource);
  });
  const scopeChanged = await (await read(query)).json();
  assert.deepEqual(scopeChanged.source, { state: "unavailable" });
  assert.equal(scopeChanged.sharedSource, undefined);
});

test("store handover status shows a verified actual receipt independently of the order status", async (t) => {
  const { read, calls, override } = setup(t);
  const detailPath = `/orders/${orderId}`;
  override.set(detailPath, () => envelope({ ...orderDetail, status: "READY_FOR_HANDOVER",
    items: [ring, secondRing].map((item) => ({ ...item, personalizationPackage: "NONE" })) }));
  override.set(handoverPath, () => envelope({ status: "COMPLETED", handoverId: quoteId, completedAt: time,
    qrToken: "private-qr", receiptNotes: "private-note" }));
  const detail = await (await read(`order=${orderId}`)).json();
  assert.equal(detail.storeHandoverStatusAvailable, true);
  assert.equal(detail.order.status, "READY_FOR_HANDOVER");
  assert.equal(calls.includes(handoverPath), false);

  calls.length = 0;
  const response = await read(`order=${orderId}&pickup=status`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { status: "COMPLETED", completedAt: time });
  assert.deepEqual(calls, [detailPath, handoverPath]);

  for (const status of ["CREATED", "VERIFIED", "EXPIRED", "NOT_STARTED"]) {
    override.set(handoverPath, () => envelope(status === "NOT_STARTED" ? { status } : { status, sessionId: sourceId }));
    override.set(`/fulfillment/handover-sessions/${sourceId}`, () => new Response(null, { status: 503 }));
    assert.deepEqual(await (await read(`order=${orderId}&pickup=status`)).json(), { status });
  }
});

test("store handover exposes timestamps only for the current matching session", async (t) => {
  const { read, calls, override } = setup(t);
  const detailPath = `/orders/${orderId}`;
  const sessionPath = `/fulfillment/handover-sessions/${sourceId}`;
  const query = `order=${orderId}&pickup=status`;
  override.set(detailPath, () => envelope({ ...orderDetail, items: [{ ...ring, personalizationPackage: "NONE" }] }));
  override.set(handoverPath, () => envelope({ status: "CREATED", sessionId: sourceId }));
  override.set(sessionPath, () => envelope({ status: "CREATED", sessionId: sourceId,
    expiresAt: revokedAt, qrToken: "private-qr", verifiedAt: time }));
  assert.deepEqual(await (await read(query)).json(), { status: "CREATED", sessionDetails: { expiresAt: revokedAt } });
  assert.deepEqual(calls, [detailPath, handoverPath, sessionPath, handoverPath]);

  override.set(handoverPath, () => envelope({ status: "VERIFIED", sessionId: sourceId }));
  override.set(sessionPath, () => envelope({ status: "VERIFIED", sessionId: sourceId,
    expiresAt: revokedAt, verifiedAt: time, qrToken: "private-qr" }));
  assert.deepEqual(await (await read(query)).json(), { status: "VERIFIED", sessionDetails: { expiresAt: revokedAt, verifiedAt: time } });

  override.set(sessionPath, () => envelope({ status: "VERIFIED", sessionId: otherIdentityId, expiresAt: revokedAt }));
  assert.deepEqual(await (await read(query)).json(), { status: "VERIFIED" });

  override.set(sessionPath, () => {
    override.set(handoverPath, () => envelope({ status: "COMPLETED", handoverId: quoteId, completedAt: time }));
    return envelope({ status: "COMPLETED", sessionId: sourceId, expiresAt: revokedAt });
  });
  assert.deepEqual(await (await read(query)).json(), { status: "COMPLETED", completedAt: time });

  override.set(handoverPath, () => envelope({ status: "VERIFIED", sessionId: sourceId }));
  override.set(sessionPath, () => {
    override.set(handoverPath, () => envelope({ status: "CREATED", sessionId: otherIdentityId }));
    return envelope({ status: "VERIFIED", sessionId: sourceId, expiresAt: revokedAt, verifiedAt: time });
  });
  assert.deepEqual(await (await read(query)).json(), { status: "CREATED" });

  override.set(handoverPath, () => envelope({ status: "CREATED", sessionId: sourceId }));
  override.set(sessionPath, () => new Response(null, { status: 401 }));
  assert.equal((await read(query)).status, 401);
});

test("store handover handles scheduled dates, verification deadlines and recovery from the new BE contract", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-04T03:00:00Z") });
  const { read, calls, override } = setup(t);
  const detailPath = `/orders/${orderId}`;
  const sessionPath = `/fulfillment/handover-sessions/${sourceId}`;
  const query = `order=${orderId}&pickup=status`;
  const appointment = { appointmentId: quoteId, status: "SCHEDULED", date: "2026-12-03", internal: "private" };
  const verificationExpiresAt = "2026-12-03T03:15:00.000Z";
  const verified = { orderStatus: "READY_FOR_HANDOVER", status: "VERIFIED", handoverStatus: "VERIFIED", sessionId: sourceId, appointment,
    deliveryRecipient: { name: "private-recipient" }, availablePickupDates: ["2026-12-04"] };
  override.set(detailPath, () => envelope({ ...orderDetail, status: "READY_FOR_HANDOVER", items: [
    { ...ring, personalizationPackage: "FINGERPRINT" }, { ...secondRing, personalizationPackage: "SOUNDWAVE" },
  ] }));
  assert.equal((await (await read(`order=${orderId}`)).json()).storeHandoverStatusAvailable, true);
  override.set(handoverPath, () => envelope(verified));
  override.set(sessionPath, () => envelope({ status: "VERIFIED", sessionId: sourceId, expiresAt: revokedAt,
    verifiedAt: time, verificationExpiresAt, qrToken: "private-qr" }));
  assert.deepEqual(await (await read(query)).json(), { status: "VERIFIED", scheduledDate: appointment.date, staffRescheduleRequired: true,
    sessionDetails: { expiresAt: revokedAt, verifiedAt: time, verificationExpiresAt } });

  override.set(sessionPath, () => {
    override.set(handoverPath, () => envelope({ ...verified, appointment: { ...appointment, appointmentId: otherIdentityId, date: "2026-12-04" } }));
    return envelope({ status: "VERIFIED", sessionId: sourceId, expiresAt: revokedAt, verifiedAt: time });
  });
  assert.deepEqual(await (await read(query)).json(), { status: "VERIFIED", scheduledDate: "2026-12-04", staffRescheduleRequired: true });

  const next = (status, result = {}) => envelope({ orderStatus: "READY_FOR_HANDOVER", status, handoverStatus: status, ...result });
  calls.length = 0;
  override.set(handoverPath, () => next("COMPLETED", { handoverId: quoteId, completedAt: time, sessionId: sourceId, appointment }));
  assert.deepEqual(await (await read(query)).json(), { status: "COMPLETED", completedAt: time });
  assert.deepEqual(calls, [detailPath, handoverPath]);

  override.set(handoverPath, () => next("RECOVERY_IN_PROGRESS", { appointment }));
  assert.deepEqual(await (await read(query)).json(), { status: "RECOVERY_IN_PROGRESS" });
  override.set(handoverPath, () => next("NOT_STARTED", { appointment: { ...appointment, date: "2026-02-30" } }));
  assert.deepEqual(await (await read(query)).json(), { status: "NOT_STARTED" });
  override.set(handoverPath, () => next("NOT_STARTED", { appointment, orderStatus: "CANCELLED" }));
  assert.deepEqual(await (await read(query)).json(), { status: "NOT_STARTED" });
});

test("owned pickup books a backend date and confirms the new appointment without exposing its ID", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-06T17:30:00Z") });
  const { read, calls, override, writes, cookie } = setup(t);
  const orderPath = `/orders/${orderId}`;
  const query = `order=${orderId}&pickup=status`;
  const now = "2026-12-07";
  const tomorrow = "2026-12-08";
  const later = "2026-12-09";
  let days = ["2026-12-06", now, tomorrow];
  let appointment;
  let handoverStatus = "NOT_STARTED";
  let orderStatus = "READY_FOR_HANDOVER";
  let fault;
  override.set(orderPath, () => envelope({ ...orderDetail, status: orderStatus, items: [{ ...ring, personalizationPackage: "FINGERPRINT" }] }));
  override.set(handoverPath, () => envelope({
    status: handoverStatus, orderStatus, handoverStatus, appointment, availablePickupDates: days,
    deliveryRecipient: { name: "private-recipient" }, qrToken: "private-qr",
  }));
  override.set(pickupAppointmentPath, () => {
    if (fault === "conflict") return new Response(null, { status: 409 });
    if (fault === "holiday") return Response.json({ message: "PICKUP_DATE_NOT_AVAILABLE" }, { status: 400 });
    if (fault === "unconfirmed") return envelope({ appointmentId: transactionId, date: writes.at(-1).date, status: "SCHEDULED" });
    appointment = { appointmentId: appointment ? transactionId : quoteId, date: writes.at(-1).date, status: "SCHEDULED" };
    if (fault === "lost-response") throw new Error("connection lost after save");
    return envelope(appointment);
  });
  const put = (pickup, date, extra = {}, origin = "https://web.example", session = cookie) =>
    ordersRoute.PUT(new Request("https://web.example/api/account/orders", {
      method: "PUT", headers: { Origin: origin, Cookie: session, "Content-Type": "application/json", Authorization: "Bearer injected" },
      body: JSON.stringify({ orderId, date, snapshot: pickup.booking.snapshot, ...extra }),
    }));

  const pickup = await (await read(query)).json();
  assert.deepEqual(pickup.booking?.dates, [now, tomorrow]);
  assert.doesNotMatch(JSON.stringify(pickup), /private-recipient|private-qr/);
  calls.length = 0;
  assert.equal((await put(pickup, now, {}, "https://foreign.example")).status, 403);
  assert.equal((await put(pickup, now, {}, "https://web.example", "")).status, 401);
  assert.equal((await put(pickup, now, { expectedAppointmentId: null })).status, 400);
  assert.deepEqual(calls, []);
  days = [tomorrow];
  assert.equal((await put(pickup, now)).status, 409);
  assert.deepEqual(writes, []);
  days = [now, tomorrow];
  fault = "holiday";
  const holiday = await put(pickup, tomorrow);
  assert.equal(holiday.status, 409);
  assert.equal((await holiday.json()).code, "PICKUP_DATE_NOT_AVAILABLE");
  assert.equal(appointment, undefined);
  assert.equal(writes.length, 1);
  writes.length = 0;
  fault = undefined;
  const booked = await put(pickup, tomorrow);
  assert.equal(booked.status, 200);
  assert.equal(booked.headers.get("Cache-Control"), "private, no-store");
  const receipt = await booked.json();
  assert.equal(receipt.scheduledDate, tomorrow);
  assert.doesNotMatch(JSON.stringify(receipt), new RegExp(quoteId + "|private"));
  assert.deepEqual(writes, [{ date: tomorrow, expectedAppointmentId: null }]);
  assert.deepEqual(calls.slice(-5), [orderPath, handoverPath, pickupAppointmentPath, orderPath, handoverPath]);
  assert.equal((await put(pickup, now)).status, 409);
  assert.equal(writes.length, 1);

  days = [now, tomorrow, later];
  const scheduled = await (await read(query)).json();
  assert.deepEqual(scheduled.booking.dates, [now, later]);
  fault = "conflict";
  assert.equal((await put(scheduled, later)).status, 409);
  fault = "unconfirmed";
  const uncertain = await put(scheduled, later);
  assert.equal(uncertain.status, 502);
  assert.equal((await uncertain.json()).code, "PICKUP_UNCONFIRMED");
  fault = "lost-response";
  const recovered = await put(scheduled, now);
  assert.equal(recovered.status, 200);
  assert.deepEqual(await recovered.json(), { status: "NOT_STARTED", scheduledDate: now, staffRescheduleRequired: true });
  assert.deepEqual(writes.slice(1), [
    { date: later, expectedAppointmentId: quoteId },
    { date: later, expectedAppointmentId: quoteId },
    { date: now, expectedAppointmentId: quoteId },
  ]);
  assert.equal((await put(scheduled, later)).status, 409);
  assert.equal(writes.length, 4);

  for (const [current, dates, status] of [
    [{ appointmentId: "invalid", date: later, status: "SCHEDULED" }, [later], "NOT_STARTED"],
    [undefined, undefined, "NOT_STARTED"], [undefined, ["2026-02-30"], "NOT_STARTED"],
    [undefined, [later], "RECOVERY_IN_PROGRESS"],
  ]) {
    appointment = current;
    days = dates;
    handoverStatus = status;
    assert.equal((await (await read(query)).json()).booking, undefined);
    assert.equal((await put(pickup, later)).status, 409);
  }
  orderStatus = "CANCELLED";
  assert.equal((await put(pickup, later)).status, 409);
  assert.equal(writes.length, 4);
});

test("store handover status rejects unsupported scope and unproven completion", async (t) => {
  const { read, calls, override } = setup(t);
  const detailPath = `/orders/${orderId}`;
  const query = `order=${orderId}&pickup=status`;
  const plainRing = { ...ring, personalizationPackage: "NONE" };
  for (const invalid of ["pickup=status", `${query}&pickup=status`, `${query}&ring=${ringOne}`, `${query}&receipt=${transactionId}`]) {
    assert.equal((await read(invalid)).status, 400);
  }
  assert.equal((await read(query, "")).status, 401);
  assert.deepEqual(calls, []);
  for (const detail of [
    { items: [plainRing], fulfillmentMode: "DELIVERY" },
    { items: [plainRing, { ...secondRing, personalizationPackage: "FUTURE_PACKAGE" }] },
    { items: [ring] },
    { items: [plainRing], id: otherIdentityId },
  ]) {
    override.set(detailPath, () => envelope({ ...orderDetail, ...detail }));
    assert.equal((await read(query)).status, 404);
  }
  assert.equal(calls.includes(handoverPath), false);

  override.set(detailPath, () => envelope({ ...orderDetail, items: [plainRing] }));
  for (const result of [
    { status: "COMPLETED", completedAt: time }, { status: "COMPLETED", handoverId: quoteId },
    { status: "VERIFIED", sessionId: sourceId, completedAt: time }, { status: "PENDING" },
  ]) {
    override.set(handoverPath, () => envelope(result));
    assert.equal((await read(query)).status, 502);
  }
  override.set(handoverPath, () => new Response(null, { status: 403 }));
  assert.equal((await read(query)).status, 404);
});

test("processing status uses the current owned ring binding and returns only progress and timestamps", async (t) => {
  const { read, calls, override } = setup(t);
  const detailPath = `/orders/${orderId}`;
  const sourcesPath = `${detailPath}/personalization-sources`;
  const processingPath = `/personalization-sources/${sourceId}/processing`;
  const query = `order=${orderId}&processing=${ringOne}&processingVersion=${currentVersionId}`;
  const versionView = { orderId, ringId: ringOne, versionId: currentVersionId };
  const items = [{ ...ring, personalizationPackage: "FINGERPRINT" }, { ...secondRing, personalizationPackage: "SOUNDWAVE" }];
  const linkedSource = { ...source, status: "PROCESSING" };
  const processing = { sourceId, sourceType: "FINGERPRINT", status: "PROCESSING", startedAt: time, finishedAt: null,
    failureCode: "private-code", assetUrl: "https://storage.example.test/private" };
  override.set(detailPath, () => envelope({ ...orderDetail, items }));
  override.set(sourcesPath, () => envelope([linkedSource, { ...source, sourceId: otherIdentityId, sourceType: "SOUNDWAVE", ringItemIds: [ringTwo] }]));
  override.set(processingPath, () => envelope(processing));

  for (const invalid of [`order=${orderId}&processing=${ringOne}`, `${query}&processing=${ringOne}`, `${query}&sourceId=${sourceId}`]) {
    assert.equal((await read(invalid)).status, 400);
  }
  assert.equal((await read(query, "guest-only")).status, 401);
  assert.deepEqual(calls, []);

  assert.equal((await read(query.replace(currentVersionId, earlierVersionId))).status, 409);
  assert.deepEqual(calls.splice(0), [detailPath]);

  const response = await read(query);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { ...versionView, processing: { state: "ready",
    value: { status: "PROCESSING", startedAt: time, finishedAt: null } } });
  assert.deepEqual(calls.splice(0), [detailPath, sourcesPath, processingPath, detailPath, sourcesPath]);

  for (const result of [{ ...processing, sourceId: otherIdentityId }, { ...processing, sourceType: "SOUNDWAVE" }]) {
    override.set(processingPath, () => envelope(result));
    assert.equal((await read(query)).status, 502);
    assert.deepEqual(calls.splice(0), [detailPath, sourcesPath, processingPath]);
  }

  const empty = { ...versionView, processing: { state: "unavailable" } };
  for (const records of [[], [linkedSource, { ...linkedSource, sourceId: otherIdentityId }],
    [{ ...linkedSource, bindingMode: "SHARED", ringItemIds: [ringOne, ringTwo] }],
    [{ ...linkedSource, bindingMode: null }]]) {
    override.set(sourcesPath, () => envelope(records));
    assert.deepEqual(await (await read(query)).json(), empty);
    assert.deepEqual(calls.splice(0), [detailPath, sourcesPath]);
  }
  override.set(sourcesPath, () => envelope([linkedSource]));
  override.set(processingPath, () => {
    override.set(sourcesPath, () => envelope([{ ...linkedSource, sourceId: otherIdentityId }]));
    return envelope(processing);
  });
  assert.deepEqual(await (await read(query)).json(), empty);
  assert.deepEqual(calls.splice(0), [detailPath, sourcesPath, processingPath, detailPath, sourcesPath]);
});

test("processing status supports exactly two same-package rings sharing one source", async (t) => {
  const { read, calls, override } = setup(t);
  const detailPath = `/orders/${orderId}`;
  const sourcesPath = `${detailPath}/personalization-sources`;
  const processingPath = `/personalization-sources/${sourceId}/processing`;
  const items = [ring, secondRing].map((item) => ({ ...item, personalizationPackage: "SOUNDWAVE" }));
  const shared = { ...source, sourceType: "SOUNDWAVE", bindingMode: "SHARED", ringItemIds: [ringOne, ringTwo] };
  const accepted = { sourceId, sourceType: "SOUNDWAVE", status: "ACCEPTED" };
  override.set(detailPath, () => envelope({ ...orderDetail, items }));
  override.set(sourcesPath, () => envelope([shared]));
  override.set(processingPath, () => envelope(accepted));
  for (const ringId of [ringOne, ringTwo]) {
    const response = await read(`order=${orderId}&processing=${ringId}&processingVersion=${currentVersionId}`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { orderId, ringId, versionId: currentVersionId,
      processing: { state: "ready", value: { status: "ACCEPTED" } } });
    assert.deepEqual(calls.splice(0), [detailPath, sourcesPath, processingPath, detailPath, sourcesPath]);
  }

  const query = `order=${orderId}&processing=${ringOne}&processingVersion=${currentVersionId}`;
  const empty = { orderId, ringId: ringOne, versionId: currentVersionId, processing: { state: "unavailable" } };
  const conflicting = { ...shared, sourceId: otherIdentityId, bindingMode: "SEPARATE", ringItemIds: [ringTwo] };
  override.set(sourcesPath, () => envelope([shared, conflicting]));
  assert.deepEqual(await (await read(query)).json(), empty);
  assert.deepEqual(calls.splice(0), [detailPath, sourcesPath]);

  override.set(sourcesPath, () => envelope([shared]));
  override.set(processingPath, () => {
    override.set(sourcesPath, () => envelope([{ ...shared, bindingMode: "SEPARATE", ringItemIds: [ringOne] }, conflicting]));
    return envelope(accepted);
  });
  assert.deepEqual(await (await read(query)).json(), empty);
  assert.deepEqual(calls.splice(0), [detailPath, sourcesPath, processingPath, detailPath, sourcesPath]);
});

test("an inaccessible or mismatched order cannot load order records or personalization metadata", async (t) => {
  const { read, calls, override } = setup(t);
  for (const restricted of [
    () => new Response(null, { status: 403 }),
    () => envelope({ ...orderDetail, id: otherIdentityId }),
  ]) {
    override.set(`/orders/${orderId}`, restricted);
    assert.equal((await read(`order=${orderId}`)).status, 404);
    assert.equal((await read(`order=${orderId}&receipt=${transactionId}`)).status, 404);
  }
  assert.deepEqual(calls, Array.from({ length: 4 }, () => [`/orders/${orderId}`]).flat());
});

test("account order sections accept runtime list wrappers after checking the order scope", async (t) => {
  const { read, override } = setup(t);
  const orderPath = `/orders/${orderId}`;
  const confirmation = { id: quoteId, orderId, quoteNo: quote.quoteNo, status: "CONFIRMED", confirmedAt: time, actorId: "private-staff-id" };
  override.set(`${orderPath}/final-confirmations`, () => envelope({ orderId, confirmations: [confirmation] }));
  const detail = await (await read(`order=${orderId}`)).json();
  assert.equal(detail.quotes.value.length, 1);
  assert.deepEqual(detail.confirmations.value, [{
    id: quoteId, quoteNo: quote.quoteNo, status: "CONFIRMED", confirmedAt: time,
  }]);
  assert.equal(detail.payments.value[0].id, transactionId);

  override.set(`${orderPath}/quotes`, () => envelope({ orderId: otherIdentityId, quotes: [quote] }));
  override.set(`${orderPath}/final-confirmations`, () => envelope({
    orderId, confirmations: [{ ...confirmation, orderId: otherIdentityId }],
  }));
  override.set(`${orderPath}/payments`, () => envelope({
    orderId: otherIdentityId, currency: "VND", payments: [payment],
  }));
  const mismatched = await (await read(`order=${orderId}`)).json();
  for (const key of ["quotes", "confirmations", "payments"]) assert.deepEqual(mismatched[key], { state: "unavailable" });
  assert.equal(mismatched.invoice.state, "ready");

  override.set(`${orderPath}/quotes`, () => envelope({ orderId }));
  override.set(`${orderPath}/final-confirmations`, () => envelope([]));
  override.set(`${orderPath}/payments`, () => envelope([payment]));
  const compatible = await (await read(`order=${orderId}`)).json();
  assert.deepEqual(compatible.quotes, { state: "ready", value: [] });
  assert.deepEqual(compatible.confirmations, { state: "ready", value: [] });
  assert.equal(compatible.payments.value[0].id, transactionId);
});

test("account order view lists only the SoundWave upload groups the customer can use", async (t) => {
  const { read, override } = setup(t, {
    MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN: "https://uploads.example.test",
  });
  const path = `/orders/${orderId}`;
  const personalized = { ...orderDetail, status: "DESIGN_IN_PROGRESS", sourcePlanMode: "SHARED",
    items: [secondRing, ring].map((item) => ({ ...item, personalizationPackage: "SOUNDWAVE" })) };
  const active = { ...consent, status: "ACCEPTED", revokedAt: null };
  override.set(path, () => envelope(personalized));
  override.set(`${path}/consents`, () => envelope({ items: [] }));
  override.set(`${path}/payments`, () => envelope([{ ...payment, paymentStage: "DEPOSIT_P1" }]));
  override.set(`${path}/personalization-sources`, () => envelope([{
    ...source, sourceType: "SOUNDWAVE", status: "PENDING", acceptedAt: null, ringItemIds: [], bindingMode: null,
  }]));
  const details = async () => {
    const result = await read(`order=${orderId}`);
    assert.equal(result.status, 200);
    return result.json();
  };
  const beforeConsent = await details();
  assert.deepEqual(beforeConsent.personalizationConsent, { state: "pending", acceptedRingIds: [] });
  assert.equal(beforeConsent.soundwaveUploadScopes, undefined);
  const secondRingProcessing = () => read(`order=${orderId}&processing=${ringTwo}&processingVersion=${secondRing.currentVersionId}`);
  assert.equal((await (await secondRingProcessing()).json()).canUploadSoundwave, undefined);
  override.set(`${path}/consents`, () => envelope({ items: [active] }));
  const afterConsent = await details();
  assert.deepEqual(afterConsent.personalizationConsent, { state: "complete", acceptedRingIds: [ringOne, ringTwo] });
  assert.deepEqual(afterConsent.soundwaveUploadScopes, [{ rings: [
    { id: ringOne, itemNo: 1 }, { id: ringTwo, itemNo: 2 },
  ] }]);
  assert.equal((await (await secondRingProcessing()).json()).canUploadSoundwave, true);
  override.set(`${path}/personalization-sources`, () => envelope([{
    ...source, sourceType: "SOUNDWAVE", status: "READY", ringItemIds: [ringOne, ringTwo], bindingMode: "SHARED",
  }]));
  const afterUpload = await details();
  assert.equal(afterUpload.soundwaveUploadScopes, undefined);
  assert.deepEqual(afterUpload.recordedSoundwaveRings, [ringOne, ringTwo]);
  override.set(`${path}/personalization-sources`, () => envelope([]));
  override.set(`${path}/payments`, () => envelope([]));
  assert.equal((await details()).soundwaveUploadScopes, undefined);
  assert.equal((await (await secondRingProcessing()).json()).canUploadSoundwave, undefined);
});

test("order ring exposes only the opted-in Memory card belonging to that ring", async (t) => {
  const { read, override } = setup(t);
  const path = `/orders/${orderId}`;
  const itemPath = `${path}/items/${ringOne}`;
  const item = { ...ring, orderId, personalizationPackage: "SOUNDWAVE", memoryEnabled: true,
    memoryCard: { id: otherIdentityId, status: "PENDING" } };
  override.set(path, () => envelope({ ...orderDetail, status: "DESIGN_IN_PROGRESS", items: [item] }));
  override.set(itemPath, () => envelope(item));
  override.set(`${itemPath}/versions`, () => envelope({ ...history, versions: [
    { ...currentVersion, personalizationPackage: "SOUNDWAVE", status: "DRAFT" },
  ] }));
  const ringView = () => read(`order=${orderId}&ring=${ringOne}`).then((response) => response.json());
  assert.equal((await ringView()).memoryCard, undefined);
  override.set(`${path}/payments`, () => envelope([{ ...payment, paymentStage: "DEPOSIT_P1" }]));
  const valid = await ringView();
  assert.equal(valid.memorySelected, true);
  assert.deepEqual(valid.memoryCard, item.memoryCard);
  override.set(itemPath, () => envelope({ ...item, orderId: otherIdentityId }));
  assert.equal((await ringView()).memoryCard, undefined);
  override.set(path, () => envelope({ ...orderDetail, status: "DESIGN_IN_PROGRESS", items: [{ ...item, memoryEnabled: false }] }));
  assert.equal((await ringView()).memorySelected, undefined);
});

test("reads and refreshes only the selected transaction from a verified owned order", async (t) => {
  const { read, calls, override } = setup(t);
  const orderPath = `/orders/${orderId}`;
  const query = `order=${orderId}&payment=${transactionId}`;
  const attempt = {
    id: transactionId, paymentStage: payment.paymentStage, transactionType: payment.transactionType,
    amount: payment.amount, currency: payment.currency, requestedAt: payment.requestedAt,
  };

  for (const invalid of [`payment=${transactionId}`, `${query}&payment=${transactionId}`, `${query}&ring=${ringOne}`,
    `${query}&receipt=${transactionId}`, `${query}&pickup=status`, `${query}&download=pdf`, `order=${orderId}&payment=../../me`]) {
    assert.equal((await read(invalid)).status, 400);
  }
  assert.equal((await read(query, "")).status, 401);
  assert.deepEqual(calls, []);

  override.set(orderPath, () => envelope({ ...orderDetail, id: otherIdentityId }));
  assert.equal((await read(query)).status, 404);
  assert.deepEqual(calls.splice(0), [orderPath]);
  override.delete(orderPath);

  override.set(paymentPath, () => envelope({
    ...attempt, orderId, status: "PROCESSING", metadataJson: "private-data", providerReference: "private-reference",
  }));
  const pending = await read(query);
  assert.equal(pending.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual((await pending.json()).payment, { ...attempt, status: "PROCESSING" });
  assert.deepEqual(calls.splice(0), [orderPath, paymentPath]);

  override.set(paymentPath, () => envelope({
    ...payment, receiptIssuedAt: time, failureReason: "private-reason", providerTransactionId: "private-id",
  }));
  const { order: savedOrder, payment: settled } = await (await read(query)).json();
  assert.equal(savedOrder.id, orderId);
  assert.deepEqual(settled, { ...attempt, status: "SUCCEEDED", receiptNo: payment.receiptNo, completedAt: time, receiptIssuedAt: time });
  assert.deepEqual(calls.splice(0), [orderPath, paymentPath]);
  for (const wrong of [{ ...payment, id: quoteId }, { ...payment, orderId: otherIdentityId }]) {
    override.set(paymentPath, () => envelope(wrong));
    assert.equal((await read(query)).status, 404);
  }
});

test("valid detail preserves independent quote/payment evidence and rejects mismatched receipts", async (t) => {
  const { read, override } = setup(t);
  override.set(`/orders/${orderId}/final-confirmations`, () => new Response(null, { status: 503 }));
  const response = await read(`order=${orderId}`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.order.orderNo, order.orderNo);
  assert.equal(payload.quotes.value[0].quoteNo, quote.quoteNo);
  assert.equal("items" in payload.quotes.value[0], false);
  assert.equal(payload.confirmations.state, "unavailable");
  assert.equal(payload.payments.value[0].receiptNo, payment.receiptNo);
  assert.equal(payload.invoice.value.invoiceNo, "INV-FIXTURE");
  assert.doesNotMatch(JSON.stringify(payload), /private|unpublished|do-not-return|internal/);
  const receipt = await (await read(`order=${orderId}&receipt=${transactionId}`)).json();
  assert.equal(receipt.receipt.receiptNo, payment.receiptNo);
  assert.equal(receipt.receipt.recipientName, undefined);
  override.set(`/orders/${orderId}/payments/${transactionId}/receipt`, () => envelope({
    ...receipt.receipt, orderId: otherIdentityId, transactionId, orderNo: order.orderNo,
  }));
  assert.equal((await read(`order=${orderId}&receipt=${transactionId}`)).status, 404);
});

test("order detail projects consent and source progress without exposing identifiers or source material", async (t) => {
  const { read, calls } = setup(t);
  const response = await read(`order=${orderId}`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.deepEqual(payload.consents, { state: "ready", value: [
    { consentType: "SOUNDWAVE_PROCESSING", status: "REVOKED", acceptedAt: time, revokedAt, ringCount: 2 },
  ] });
  assert.deepEqual(payload.personalizationSources, { state: "ready", value: [
    { sourceType: "FINGERPRINT", status: "PROCESSING_FAILED", acceptedAt: time, ringCount: 1 },
    { sourceType: "SOUNDWAVE", status: "PENDING", acceptedAt: null, ringCount: 0 },
  ] });
  assert.equal(payload.quotes.value[0].quoteNo, quote.quoteNo);
  assert.equal(payload.order.id, orderId);
  const progress = JSON.stringify([payload.consents, payload.personalizationSources]);
  assert.doesNotMatch(progress, /private|storage\.example|sourceId|consentId|ringItemIds|bindingMode|failureCode/);
  for (const protectedId of [sourceId, consentId, ringOne, ringTwo]) assert.equal(progress.includes(protectedId), false);
  assert.equal(calls.some((path) => path.includes("/processing")), false);
});

test("order details distinguish a captured fingerprint from a draft in the same order", async (t) => {
  const { read, override } = setup(t);
  const path = `/orders/${orderId}`;
  override.set(path, () => envelope({ ...orderDetail, status: "DESIGN_IN_PROGRESS",
    items: [ring, secondRing].map((item) => ({ ...item, personalizationPackage: "FINGERPRINT" })) }));
  override.set(`${path}/personalization-sources`, () => envelope([
    { ...source, status: "READY", ringItemIds: [ringOne] },
    { ...source, sourceId: otherIdentityId, status: "PROCESSING", ringItemIds: [ringTwo] },
  ]));
  const result = await read(`order=${orderId}`);
  assert.equal(result.status, 200);
  const { fingerprintSources } = await result.json();
  assert.deepEqual(fingerprintSources, [{ ringId: ringOne, status: "READY" }, { ringId: ringTwo, status: "PROCESSING" }]);
});

test("only signed-in owners can withdraw the exact reviewed consent and its two ring bindings", async (t) => {
  const { read, calls, override, cookie } = setup(t);
  const orderPath = `/orders/${orderId}`;
  const consentPath = `${orderPath}/consents`;
  const rings = [ring, secondRing].map((item) => ({ ...item, personalizationPackage: "SOUNDWAVE" }));
  const accepted = { ...consent, status: "ACCEPTED", revokedAt: null };
  let saved = accepted;
  override.set(orderPath, () => envelope({ ...orderDetail, status: "DESIGN_IN_PROGRESS", items: rings }));
  override.set(consentPath, () => envelope({ items: [saved] }));
  const { consents } = await (await read(`order=${orderId}`)).json();
  const review = consents.value[0].withdrawal;
  assert.deepEqual(review.ringNumbers, [1, 2]);
  assert.match(review.proof, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(JSON.stringify(consents), new RegExp([ringOne, ringTwo, consentId, "private-policy"].join("|")));
  calls.length = 0;
  const post = ({ proof = review.proof, origin = "https://web.example", session = cookie } = {}) =>
    withdrawConsent(new Request("https://web.example/api/account/orders/consent", {
      method: "POST", headers: { Origin: origin, Cookie: session, "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, proof }),
    }));
  assert.equal((await post({ origin: "https://other.example" })).status, 403);
  assert.equal((await post({ session: "guest=ignored" })).status, 401);
  assert.deepEqual(calls, []);
  for (const changed of [{ ...accepted, ringItemIds: [ringOne] }, { ...accepted, policyVersion: "changed-policy" }]) {
    saved = changed;
    assert.equal((await post()).status, 409);
    assert.deepEqual(calls.splice(0), [orderPath, consentPath]);
  }
  saved = accepted;
  override.set(withdrawPath, () => new Response(null, { status: 409 }));
  const conflict = await post();
  assert.equal(conflict.status, 409);
  assert.match((await conflict.json()).error, /submitted or approved/);
  assert.deepEqual(calls.splice(0), [orderPath, consentPath, withdrawPath, consentPath]);

  override.set(withdrawPath, () => { saved = consent; throw Error("Response lost"); });
  const result = await post();
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await result.json(), { state: "revoked" });
  assert.deepEqual(calls.splice(0), [orderPath, consentPath, withdrawPath, consentPath]);
  assert.equal((await post()).status, 200);
  assert.deepEqual(calls.splice(0), [orderPath, consentPath]);
});

test("restricted or mismatched personalization records do not disable independent order records", async (t) => {
  const { read, override } = setup(t);
  override.set(`/orders/${orderId}/consents`, () => new Response(null, { status: 403 }));
  override.set(`/orders/${orderId}/personalization-sources`, () => new Response(null, { status: 404 }));
  const restricted = await (await read(`order=${orderId}`)).json();
  assert.deepEqual(restricted.consents, { state: "unavailable" });
  assert.deepEqual(restricted.personalizationSources, { state: "unavailable" });
  assert.equal(restricted.order.orderNo, order.orderNo);
  assert.equal(restricted.quotes.value[0].quoteNo, quote.quoteNo);
  assert.equal(restricted.payments.value[0].receiptNo, payment.receiptNo);

  override.set(`/orders/${orderId}/consents`, () => envelope({ items: [{ ...consent, orderId: otherIdentityId }] }));
  override.set(`/orders/${orderId}/personalization-sources`, () => envelope([]));
  const mismatched = await (await read(`order=${orderId}`)).json();
  assert.deepEqual(mismatched.consents, { state: "unavailable" });
  assert.deepEqual(mismatched.personalizationSources, { state: "ready", value: [] });
});
