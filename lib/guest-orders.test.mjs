import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import {
  guestOrderQuery, readGuestInvoice, readGuestOrder, readGuestOrderPage, readGuestQuote, readGuestQuotes,
} from "./guest-orders.ts";
import {
  guestOrderCookie, readGuestOrderAccess, readGuestOrderChallenge, readGuestOrderSession,
} from "../server/guest/order-session.ts";
import { DELETE as endAccess, GET as readOrders } from "../app/api/guest/orders/route.ts";
import { POST as verifyEmail } from "../app/api/guest/orders/verify/route.ts";

const orderId = "a6bc1b1d-1883-4418-88d2-dc1ebcd205c0";
const ringId = "c83f89ea-29e8-4014-8a84-864a200617de";
const version = "97383171-fbcc-45ad-b931-39e0c2542755";
const quoteId = "d65da469-cbd7-452c-9aaf-be673a1880d8";
const createdAt = "2026-12-05T07:30:00Z";
const item = {
  id: ringId, itemNo: 1, templateName: "Aurelia", currentVersionId: version, versionNo: 1, personalizationPackage: "NONE",
};
const order = { id: orderId, orderNo: "MEM-239", status: "IN_PRODUCTION", createdAt, updatedAt: createdAt };
const payload = { statusCode: 200, data: { ...order, items: [item], recipientEmail: "private@example.test", recipientName: "Private name" } };
const quote = {
  id: quoteId, quoteNo: "QT-04", quoteType: "FINAL", versionNo: 2, status: "ISSUED", totalAmount: 1500000, currency: "VND", createdAt,
};

test("the guest session seals OTP challenges and verified access separately from Cart and checkout proof", () => {
  const now = Date.parse(createdAt);
  const secret = randomBytes(32);
  const challenge = randomBytes(32).toString("base64url");
  const token = "ga_" + randomBytes(32).toString("base64url");
  const pending = readGuestOrderChallenge({ statusCode: 202, data: { challengeId: challenge, expiresInSeconds: 300 } }, now);
  const verified = readGuestOrderAccess({
    statusCode: 200, data: { guestAccessToken: token, guestAccessExpiresInSeconds: 86400,
      customerIdentityId: ringId, guestProof: challenge, expiresInSeconds: 900 },
  }, now);
  assert.deepEqual(pending, { kind: "challenge", credential: challenge, expiresAt: now + 300_000 });
  assert.deepEqual(verified, { kind: "access", credential: token, identityId: ringId, expiresAt: now + 86_400_000 });
  for (const record of [pending, verified]) {
    const cookie = guestOrderCookie(record, secret, true, now);
    assert.match(cookie, /Path=\/api\/guest\/orders; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax$/);
    assert.ok(!cookie.includes(record.credential));
    const header = cookie.split(";")[0];
    assert.deepEqual(readGuestOrderSession(header, secret, now), record);
    assert.equal(readGuestOrderSession(header, secret, record.expiresAt), null);
    assert.equal(readGuestOrderSession(header, randomBytes(32), now), null);
    assert.equal(readGuestOrderSession(`${header}; ${header}`, secret, now), null);
  }
});

test("guest order routes admit only an exact order, quote or invoice selection and a bounded list page", () => {
  assert.deepEqual(guestOrderQuery({ page: "2" }), { page: 2 });
  assert.deepEqual(guestOrderQuery({ order: orderId, quote: quoteId, quoteVersion: "2" }),
    { order: orderId, quote: quoteId, quoteVersion: 2 });
  assert.deepEqual(guestOrderQuery({ order: orderId, invoice: "summary" }), { order: orderId, invoice: "summary" });
  for (const raw of [{ order: "bad" }, { order: [orderId, orderId] }, { page: "1000000" }, { page: "1", order: orderId },
    { order: orderId, quote: quoteId }, { payment: orderId }, { quote: quoteId, quoteVersion: "2" },
    { invoice: "summary" }, { order: orderId, invoice: "pdf" }, { order: orderId, invoice: "summary", quote: quoteId, quoteVersion: "2" }]) {
    assert.equal(guestOrderQuery(raw), undefined);
  }
});

const invoice = {
  orderId, orderNo: order.orderNo, invoiceNo: "INV-MEM-239", issuedAt: createdAt, currency: "VND",
  totalAmount: 1500000, totalPaidAmount: 1500000,
  recipientName: "Private person", recipientPhone: "Private phone", deliveryAddressJson: "Private address",
  items: [{ description: "Private details" }], paymentTransactions: [{ id: version }], downloadUrl: "Private link",
};
const invoiceSummary = {
  invoiceNo: invoice.invoiceNo, issuedAt: createdAt, currency: "VND",
  totalAmount: invoice.totalAmount, totalPaidAmount: invoice.totalPaidAmount, remainingAmount: 0,
};

test("issued invoices project only exact order metadata and preserve the unencoded zero balance", () => {
  const response = { statusCode: 200, data: invoice };
  assert.deepEqual(readGuestInvoice(response, order), invoiceSummary);
  assert.deepEqual(readGuestInvoice({ ...response, data: { ...invoice, totalAmount: undefined, totalPaidAmount: undefined } }, order),
    { ...invoiceSummary, totalAmount: 0, totalPaidAmount: 0 });
  for (const fields of [{ orderId: version }, { orderNo: "Other order" }, { invoiceNo: "" }, { remainingAmount: -1 },
    { totalPaidAmount: undefined }, { remainingAmount: 100 }]) {
    assert.throws(() => readGuestInvoice({ ...response, data: { ...invoice, ...fields } }, order));
  }
});

test("guest PDF downloads bind the issued invoice or paid receipt to the verified All-NONE order", async (t) => {
  const origin = "https://store.example.test";
  const baseUrl = "https://api.example.test/api/v1";
  const secret = randomBytes(32);
  const env = {
    MEMORA_PRODUCTION: "true", MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_API_BASE_URL: baseUrl,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true",
    MEMORA_GUEST_ORDER_INVOICE: "true", MEMORA_GUEST_ORDER_PAYMENTS: "true",
  };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const token = "ga_" + randomBytes(32).toString("base64url");
  const cookie = guestOrderCookie({ kind: "access", credential: token, expiresAt: Date.now() + 300000 }, secret, true).split(";")[0];
  const orderPath = `/orders/${orderId}`;
  const invoicePath = `${orderPath}/invoice`;
  const paymentPath = `${orderPath}/payments/${quoteId}`;
  const receiptPath = `${paymentPath}/receipt`;
  const payment = { id: quoteId, orderId, paymentStage: "FULL_PAYMENT", transactionType: "PAYMENT", status: "SUCCEEDED",
    currency: "VND", amount: 1500000, paymentMethod: "PAYOS", completedAt: createdAt, requestedAt: createdAt };
  const receipt = { orderId, orderNo: order.orderNo, transactionId: quoteId, receiptNo: "R-14",
    paymentStage: payment.paymentStage, paymentMethod: payment.paymentMethod, currency: payment.currency,
    amount: payment.amount, completedAt: createdAt, issuedAt: createdAt,
  };
  const document = await PDFDocument.create();
  document.addPage();
  const pdf = await document.save();
  let fault;
  let pdfRead = false;
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = url.slice(baseUrl.length);
    calls.push(path);
    assert.ok(url.startsWith(baseUrl));
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    const headers = new Headers(init.headers);
    assert.deepEqual([...headers], [["accept", path.endsWith("?format=pdf") ? "application/pdf" : "application/json"], ["x-guest-access", token]]);
    if (path === orderPath) {
      if (fault === "wrong-owner" || (fault === "lost-access" && pdfRead)) return new Response(null, { status: 403 });
      return Response.json(payload);
    }
    if (path === invoicePath) return fault === "unissued" ? new Response(null, { status: 404 }) : Response.json({ statusCode: 200, data: invoice });
    if (path === paymentPath) return Response.json({ statusCode: 200, data: fault === "pending" ? { ...payment, status: "PENDING" } : payment });
    if (path === receiptPath) return Response.json({ statusCode: 200, data: fault === "wrong-receipt" ? { ...receipt, transactionId: version } : receipt });
    assert.ok([invoicePath, receiptPath].some((entry) => `${entry}?format=pdf` === path));
    pdfRead = true;
    return new Response(fault === "invalid-pdf" ? "upstream response" : pdf, { headers: {
      "Content-Type": "application/pdf", "Content-Disposition": "inline; filename=untrusted.pdf",
    } });
  });

  const request = (paymentId, headers = { Cookie: cookie }) => readOrders(new Request(
    `${origin}/api/guest/orders?order=${orderId}&download=pdf${paymentId ? `&receipt=${paymentId}` : ""}`, { headers },
  ));
  assert.equal((await request(undefined, { "X-Guest-Access": token })).status, 401);
  process.env.MEMORA_GUEST_ORDER_INVOICE = "false";
  assert.equal((await request()).status, 404);
  assert.deepEqual(calls, []);
  process.env.MEMORA_GUEST_ORDER_INVOICE = "true";
  for (const [paymentId, documentPath, filename] of [
    [undefined, invoicePath, `invoice-${orderId}.pdf`], [quoteId, receiptPath, `receipt-${quoteId}.pdf`],
  ]) {
    calls.length = 0;
    const response = await request(paymentId);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Content-Disposition"), `attachment; filename="${filename}"`);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    assert.equal(response.headers.get("Cross-Origin-Resource-Policy"), "same-origin");
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), pdf);
    assert.deepEqual(calls, [orderPath, ...(paymentId ? [paymentPath] : []), documentPath, `${documentPath}?format=pdf`, orderPath]);
  }
  for (const [error, paymentId, status] of [
    ["wrong-owner", undefined, 404], ["unissued", undefined, 404], ["pending", quoteId, 404], ["wrong-receipt", quoteId, 502],
  ]) {
    fault = error;
    pdfRead = false;
    assert.equal((await request(paymentId)).status, status);
    assert.equal(pdfRead, false);
  }
  fault = "lost-access";
  assert.equal((await request()).status, 404);
  fault = "invalid-pdf";
  const error = await request();
  assert.equal(error.status, 502);
  assert.doesNotMatch(await error.text(), /upstream response/);
});

test("viewing an invoice verifies the guest All-NONE order and distinguishes absence, errors and lost access", async (t) => {
  const origin = "https://store.example.test";
  const baseUrl = "https://api.example.test/api/v1";
  const secret = randomBytes(32);
  const env = {
    MEMORA_PRODUCTION: "true", MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_API_BASE_URL: baseUrl,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true", MEMORA_GUEST_ORDER_INVOICE: "true",
  };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const token = "ga_" + randomBytes(32).toString("base64url");
  const cookie = guestOrderCookie({ kind: "access", credential: token, expiresAt: Date.now() + 300000 }, secret, true).split(";")[0];
  const calls = [];
  const orderPath = `/orders/${orderId}`;
  const invoicePath = orderPath + "/invoice";
  let orderState = "ready";
  let invoiceStatus = 200;
  let orderReads = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.ok(url.startsWith(baseUrl));
    assert.equal(init.method ?? "GET", "GET");
    const headers = new Headers(init.headers);
    assert.deepEqual([...headers], [["accept", "application/json"], ["x-guest-access", token]]);
    const path = url.slice(baseUrl.length);
    calls.push(path);
    if (path === orderPath) {
      orderReads++;
      if (orderState === "other-guest" || (orderState === "lost-access" && orderReads > 1)) return new Response(null, { status: 404 });
      return Response.json(orderState === "personalized"
        ? { ...payload, data: { ...payload.data, items: [{ ...item, personalizationPackage: "SOUNDWAVE" }] } }
        : payload);
    }
    if (path === orderPath + "/quotes") return Response.json({ statusCode: 200, data: { orderId } });
    assert.equal(path, invoicePath);
    return invoiceStatus === 200 ? Response.json({ statusCode: 200, data: invoice }) : new Response(null, { status: invoiceStatus });
  });

  const request = (query = `?order=${orderId}&invoice=summary`, Cookie = cookie) => readOrders(new Request(origin + "/api/guest/orders" + query, {
    headers: { Cookie, Authorization: "Bearer ignored", "X-Guest-Session": "ignored" },
  }));
  assert.equal((await request(undefined, "memora_guest_session=anonymous")).status, 401);
  assert.equal((await request(`?order=${orderId}&invoice=summary&invoice=summary`)).status, 400);
  process.env.MEMORA_GUEST_ORDER_INVOICE = "false";
  assert.equal((await request()).status, 404);
  assert.deepEqual(calls, []);
  process.env.MEMORA_GUEST_ORDER_INVOICE = "true";
  const details = await request(`?order=${orderId}`);
  assert.equal((await details.json()).invoiceAvailable, true);
  assert.ok(!calls.includes(invoicePath));
  calls.length = 0;
  assert.deepEqual(await (await request()).json(), { orderId, invoice: { state: "ready", value: invoiceSummary } });
  assert.deepEqual(calls, [orderPath, invoicePath]);

  invoiceStatus = 404;
  calls.length = 0;
  assert.deepEqual(await (await request()).json(), { orderId, invoice: { state: "not-issued" } });
  assert.deepEqual(calls, [orderPath, invoicePath, orderPath]);
  orderState = "lost-access";
  orderReads = 0;
  assert.equal((await request()).status, 404);
  for (const state of ["other-guest", "personalized"]) {
    orderState = state;
    calls.length = 0;
    assert.equal((await request()).status, 404);
    assert.deepEqual(calls, [orderPath]);
  }
  orderState = "ready";
  invoiceStatus = 503;
  assert.equal((await request()).status, 502);
});

test("owner-scoped reads project only display data and require all rings to use NONE", () => {
  const summary = { ...order, itemsCount: 1, totalAmount: 1500000, currency: "VND", recipientName: "Private name" };
  const list = readGuestOrderPage({ statusCode: 200, data: [summary], meta: { page: 1, totalPages: 1 } }, 1);
  assert.equal(list.orders[0].orderNo, "MEM-239");
  assert.doesNotMatch(JSON.stringify(list), /Private name/);
  const unquoted = readGuestOrderPage({
    statusCode: 200, data: [{ ...summary, totalAmount: undefined }], meta: { page: 1, totalPages: 1 },
  }, 1);
  assert.equal(unquoted.orders[0].totalAmount, null);
  const record = readGuestOrder(payload, orderId);
  assert.deepEqual(record.order, order);
  assert.deepEqual(record.rings, [{ itemNo: 1, templateName: "Aurelia" }]);
  assert.equal(readGuestOrder(payload, ringId), null);
  for (const items of [[], [{ ...item, personalizationPackage: "FINGERPRINT" }], [{ ...item, personalizationPackage: undefined }], [item, item]]) {
    assert.equal(readGuestOrder({ ...payload, data: { ...payload.data, items } }, orderId), null);
  }
});

test("a guest quote must be published, belong to the selected order and match the ring and quote versions", async () => {
  const record = readGuestOrder(payload, orderId);
  const list = { statusCode: 200, data: { orderId, quotes: [quote, { ...quote, id: version, status: "DRAFT" }] } };
  const quotes = readGuestQuotes(list, orderId);
  assert.throws(() => readGuestQuotes(list, ringId), /Unexpected guest order quotes/);
  const details = { statusCode: 200, data: { ...quote, orderId, items: [
    { ringItemId: ringId, componentType: "BASE", quantity: 1, lineAmount: 1500000 },
  ] } };
  const notLoaded = () => assert.fail("An unavailable quote must not trigger another request");
  assert.equal((await readGuestQuote(quotes, async () => details, orderId, quoteId, 2, record.references)).detail.lines[0].ringNumber, 1);
  assert.equal(await readGuestQuote(quotes, notLoaded, orderId, version, 2, record.references), null);
  assert.equal(await readGuestQuote(quotes, notLoaded, orderId, quoteId, 1, record.references), null);
  assert.equal(await readGuestQuote(quotes, async () => ({ ...details, data: { ...details.data, orderId: ringId } }),
    orderId, quoteId, 2, record.references), null);
  await assert.rejects(() => readGuestQuote(quotes, async () => ({
    ...details, data: { ...details.data, items: [{ ...details.data.items[0], ringItemId: version }] },
  }), orderId, quoteId, 2, record.references), /unrelated ring/);
});

test("guest OTP and orders use only the independently verified credential, with same-origin writes", async (t) => {
  const site = "https://store.example.test";
  t.mock.method(Date, "now", () => Date.parse(createdAt));
  const secret = randomBytes(32);
  const env = {
    MEMORA_PRODUCTION: "true", MEMORA_ACCOUNT_ORIGIN: site, MEMORA_ACCOUNT_API_BASE_URL: "https://api.example.test/api/v1",
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true",
  };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const challenge = randomBytes(32).toString("base64url");
  const guestAccessToken = "ga_" + randomBytes(32).toString("base64url");
  const trace = [];
  let fulfillmentMode = "PICKUP";
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.ok(url.startsWith(env.MEMORA_ACCOUNT_API_BASE_URL));
    const path = url.slice(env.MEMORA_ACCOUNT_API_BASE_URL.length);
    trace.push(path);
    const headers = new Headers(options.headers);
    assert.equal(headers.get("authorization"), null);
    assert.equal(headers.get("x-guest-session"), null);
    assert.equal(headers.get("cookie"), null);
    if (path.endsWith("/verify/request")) {
      assert.equal(headers.get("x-guest-access"), null);
      assert.deepEqual(JSON.parse(options.body), { contactEmail: "owner@example.test" });
      return Response.json({ statusCode: 202, data: { challengeId: challenge, expiresInSeconds: 300 } }, { status: 202 });
    }
    if (path.endsWith("/verify/confirm")) {
      assert.equal(headers.get("x-guest-access"), null);
      const { challengeId, otp } = JSON.parse(options.body);
      assert.equal(challengeId, challenge);
      if (otp === "000000") return Response.json({ message: "private error" }, { status: 400 });
      assert.equal(otp, "123456");
      return Response.json({ statusCode: 200, data: { guestAccessToken, guestAccessExpiresInSeconds: 86400, guestProof: "private" } });
    }
    assert.equal(headers.get("x-guest-access"), guestAccessToken);
    if (path === `/orders/${orderId}`) return Response.json({ ...payload, data: { ...payload.data, fulfillmentMode, cancellationRequest: {
      requestId: quoteId, status: "REQUESTED", orderStatus: order.status, requestedAt: createdAt,
      reason: "private-customer-text", decisionReason: "private-decision-text",
    } } });
    if (path === `/orders/${orderId}/handover`) return Response.json({ statusCode: 200, data: {
      status: "CREATED", handoverStatus: "CREATED", orderStatus: order.status, sessionId: quoteId, qrToken: "private-qr",
      appointment: { appointmentId: quoteId, status: "SCHEDULED", date: "2026-12-12" },
    } });
    if (path === `/orders/${orderId}/quotes`) return Response.json({ statusCode: 200, data: { orderId, quotes: [] } });
    assert.ok(["/orders?page=1&limit=12", "/orders?page=1&limit=12&status=CANCELLED"].includes(path));
    return Response.json({ statusCode: 200, data: [], meta: { page: 1, totalPages: 0 } });
  });
  const originalCookies = "memora_guest_session=anonymous; memora_account_session=account";
  const post = (body, cookie = originalCookies, origin = site) => verifyEmail(new Request(site + "/api/guest/orders/verify", {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify(body),
  }));
  const get = (cookie, query = "") => readOrders(new Request(site + "/api/guest/orders" + query, { headers: { Cookie: cookie } }));
  const pickup = `?order=${orderId}&pickup=status`;
  assert.equal((await post({ action: "request", email: "owner@example.test" }, originalCookies, "https://foreign.example")).status, 403);
  assert.equal((await post({ action: "confirm", otp: "123456" })).status, 400);
  assert.equal((await get(originalCookies)).status, 401);
  assert.equal((await get(originalCookies, pickup)).status, 401);
  assert.deepEqual(trace, []);
  const request = await post({ action: "request", email: "OWNER@EXAMPLE.TEST" });
  expectOkay(await request.json());
  const pending = originalCookies + "; " + request.headers.get("Set-Cookie").split(";")[0];
  assert.equal((await (await get(pending)).json()).verification, "pending");
  const invalid = await post({ action: "confirm", otp: "000000" }, pending);
  assert.equal(invalid.status, 400);
  assert.equal(invalid.headers.has("Set-Cookie"), false);
  assert.doesNotMatch(await invalid.text(), /private error/);
  const access = await post({ action: "confirm", otp: "123456" }, pending);
  expectOkay(await access.json());
  const verified = originalCookies + "; " + access.headers.get("Set-Cookie").split(";")[0];
  assert.equal((await get(verified, "?page=1&page=2")).status, 400);
  assert.equal((await get(verified, `?order=${orderId}&status=CANCELLED`)).status, 400);
  assert.equal((await get(verified, "?status=SHIPPED")).status, 400);
  const result = await get(verified);
  assert.deepEqual(await result.json(), { page: 1, totalPages: 0, orders: [] });
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await (await get(verified, "?status=CANCELLED")).json(), { page: 1, totalPages: 0, orders: [] });
  const guestDetail = await get(verified, `?order=${orderId}`);
  assert.equal(guestDetail.status, 200);
  assert.equal(guestDetail.headers.get("Cache-Control"), "private, no-store");
  const guestResult = await guestDetail.json();
  assert.equal(guestResult.storeHandoverStatusAvailable, true);
  assert.deepEqual(guestResult.cancellation, { status: "REQUESTED", requestedAt: createdAt });
  assert.doesNotMatch(JSON.stringify(guestResult), new RegExp(`${quoteId}|private-customer-text|private-decision-text`));
  assert.deepEqual(trace, ["/identities/guest/verify/request", "/identities/guest/verify/confirm",
    "/identities/guest/verify/confirm", "/orders?page=1&limit=12", "/orders?page=1&limit=12&status=CANCELLED",
    `/orders/${orderId}`, `/orders/${orderId}/quotes`]);
  trace.length = 0;
  const handover = await get(verified, pickup);
  assert.equal(handover.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await handover.json(), { status: "CREATED", scheduledDate: "2026-12-12" });
  fulfillmentMode = "DELIVERY";
  assert.equal((await get(verified, pickup)).status, 404);
  assert.equal((await get(verified, `${pickup}&payment=${quoteId}`)).status, 400);
  assert.deepEqual(trace, [`/orders/${orderId}`, `/orders/${orderId}/handover`, `/orders/${orderId}`]);
  const ended = await endAccess(new Request(site + "/api/guest/orders", { method: "DELETE", headers: { Origin: site } }));
  assert.match(ended.headers.get("Set-Cookie"), /^memora_guest_order_access=; Path=\/api\/guest\/orders; Max-Age=0;/);
});

function expectOkay(payload) {
  assert.deepEqual(payload, { ok: true });
}
