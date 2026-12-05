import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import { GET } from "../app/api/account/orders/route.ts";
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
const versionsPath = `/orders/${orderId}/items/${ringOne}/versions`;
const history = { orderId, ringItemId: ringOne, versions: [earlierVersion, currentVersion] };
const handoverPath = `/orders/${orderId}/handover`;
const orderSummary = { ...order, itemsCount: 1, totalAmount: 9_500_000, currency: "VND" };
const payment = { id: transactionId, orderId, paymentStage: "FINAL_P3", transactionType: "PAYMENT", amount: 9_500_000,
  currency: "VND", status: "SUCCEEDED", requestedAt: time, completedAt: time, receiptNo: "REC-FIXTURE" };
const paymentPath = `/orders/${orderId}/payments/${transactionId}`;
const quote = { id: quoteId, quoteNo: "QUO-FIXTURE", quoteType: "FINAL", versionNo: 1, status: "ISSUED", createdAt: time,
  subtotalAmount: 9_500_000, deliveryAmount: 0, adjustmentAmount: 0, totalAmount: 9_500_000, currency: "VND",
  items: [{ id: "api-line", componentType: "RING_BLANK", description: "18K gold blank", quantity: 1, unitAmount: 9_500_000,
    lineAmount: 9_500_000, priceSourceType: "internal" }] };
const consent = { consentId, orderId, consentType: "SOUNDWAVE_PROCESSING", policyVersion: "private-policy",
  status: "REVOKED", acceptedAt: time, revokedAt, ringItemIds: [ringOne, ringTwo] };
const source = { sourceId, sourceType: "FINGERPRINT", status: "PROCESSING_FAILED", acceptedAt: time,
  ringItemIds: [ringOne], bindingMode: "SEPARATE", failureCode: "private-failure-code", objectKey: "private-object-key",
  artworkUrl: "https://storage.example.test/private-artwork", checksum: "private-checksum", rawAudioUrl: "private-audio-url" };
const invoicePath = `/orders/${orderId}/invoice`;
const receiptPath = `/orders/${orderId}/payments/${transactionId}/receipt`;

function envelope(data, meta) {
  return Response.json({ statusCode: 200, message: "SUCCESS", data, ...(meta && { meta }) });
}

function setup(t) {
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_SESSION_SECRET: secret };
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
  const override = new Map();
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const target = new URL(url);
    const path = target.pathname.replace("/api/v1", "") + target.search;
    const headers = new Headers(init.headers);
    calls.push(path);
    assert.equal(init.method ?? "GET", "GET");
    assert.equal(headers.get("Authorization"), "Bearer fixture-access");
    assert.equal(headers.get("Cookie"), null);
    assert.equal(headers.get("x-guest-session-id"), null);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    assert.equal(headers.get("Accept"), path.endsWith("?format=pdf") ? "application/pdf" : "application/json");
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
  return { calls, override, read(query, accountCookie = cookie, signal) {
    return GET(new Request(`https://web.example/api/account/orders?${query}`, { signal, headers: {
      Cookie: `${accountCookie}; guest=not-an-account`, Authorization: "Bearer injected", "x-guest-session-id": "ignored",
    } }));
  } };
}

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
  assert.deepEqual(await response.json(), { orders: [{ ...order, itemsCount: 1, totalAmount: 9_500_000, currency: "VND" }], page: 2, totalPages: 2 });
  assert.deepEqual(calls, ["/orders?page=2&limit=12"]);
  const path = "/orders?page=2&limit=12";
  override.set(path, () => envelope([orderSummary], { page: 1, totalPages: 2 }));
  assert.equal((await read("page=2")).status, 502);
  override.set(path, () => envelope([orderSummary, orderSummary], { page: 2, totalPages: 2 }));
  assert.equal((await read("page=2")).status, 502);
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

test("ring history reads only the selected ring of an owned order and projects its versions", async (t) => {
  const { read, calls, override } = setup(t);
  const detailPath = `/orders/${orderId}`;
  override.set(detailPath, () => envelope({ ...orderDetail, items: [secondRing, ring] }));
  override.set(versionsPath, () => envelope(history));

  const order = await (await read(`order=${orderId}`)).json();
  assert.deepEqual(order.rings, [
    { id: ringOne, itemNo: 1, templateName: "Aurelia" },
    { id: ringTwo, itemNo: 2, templateName: "Bar" },
  ]);
  assert.equal(calls.includes(versionsPath), false);
  calls.length = 0;

  const response = await read(`order=${orderId}&ring=${ringOne}`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(calls, [detailPath, versionsPath]);
  const result = await response.json();
  assert.deepEqual(result.ring, order.rings[0]);
  assert.equal(result.order.id, orderId);
  assert.deepEqual(result.versions, [currentVersion, earlierVersion].map((entry) => ({
    id: entry.id, versionNo: entry.versionNo, templateName: entry.templateName, materialName: entry.materialName,
    targetSize: entry.targetSize, personalizationPackage: entry.personalizationPackage, createdAt: entry.createdAt,
    isCurrent: entry.id === currentVersionId,
  })));
  assert.doesNotMatch(JSON.stringify(result), /private|changeReason|gemstones/);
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

  override.set(detailPath, () => envelope({ ...orderDetail, items: [ring] }));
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
    assert.deepEqual(await (await read(`order=${orderId}&pickup=status`)).json(), { status });
  }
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
    { items: [plainRing, { ...secondRing, personalizationPackage: "SOUNDWAVE" }] },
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
