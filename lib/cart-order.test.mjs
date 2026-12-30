import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import { POST as accountCheckout } from "../app/api/account/cart/checkout/route.ts";
import { GET as getAccountCart, POST as reviewCart } from "../app/api/account/cart/route.ts";
import { GET as reviewPayment, POST as startPayment } from "../app/api/account/orders/payment/route.ts";
import { POST as guestCheckout } from "../app/api/guest/orders/checkout/route.ts";
import { POST as guestVerify } from "../app/api/guest/orders/verify/route.ts";
import { POST as guestAddress } from "../app/api/guest/cart/delivery-address/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { issueCheckoutReview, readCheckoutReview } from "../server/cart/checkout-review.ts";
import { findPrivacyNotice } from "./personalization-policy-content.ts";
import { guestSessionCookie } from "../server/guest/session.ts";
import { checkoutRecipient } from "./catalog/cart-order.ts";
import { accountDestination } from "./account-destination.ts";

test("My Designs sign-in returns use the Cart tab and preserve a selected draft", () => {
  const draft = "20000000-0000-4000-8000-000000000011";
  const designs = `/cart?tab=designs&design=${draft}&resume=1`;
  assert.equal(accountDestination(designs), designs);
  assert.equal(accountDestination("/account/designs"), undefined);
  assert.equal(accountDestination("/cart?tab=deposit&resume=1"), undefined);
});
import { cartCheckoutHref, cartSelectionHref, readCartSelection, studioCartDraftIds, studioCartEditBack } from "./catalog/studio-retail.ts";
import { exactOrderDraftIds, largeCartEditReturnHref, orderCheckoutCapabilityIssue, orderSelectionLimit } from "./catalog/order-selection.ts";

const origin = "https://store.example.test";
const base = "https://api.example.test/api/v1";
const draft = { draftId: randomUUID(), updatedAt: "2026-12-08T05:00:00.000Z" };
const contact = { recipientName: "Test Recipient", recipientPhone: "+84 900 000 001", recipientEmail: "buyer@example.test" };
const quote = { rings: [{ draftId: draft.draftId, lines: [{ componentType: "RING_BLANK", amount: 1000000 }] }],
  deliveryAmount: 0, finalTotal: 1000000, autoFinalQuoteEligible: true };
const envelope = (statusCode, data) => Response.json({ statusCode, data }, { status: statusCode });

test("checkout normalizes permitted contact formats and rejects controls in names", () => {
  assert.deepEqual(checkoutRecipient.parse({
    recipientName: "  Nguyễn Thị Ánh  ", recipientPhone: "+33 (0)1 23.45-67 89", recipientEmail: " Buyer@Example.Test ",
  }), { recipientName: "Nguyễn Thị Ánh", recipientPhone: "+330123456789", recipientEmail: "buyer@example.test" });
  assert.equal(checkoutRecipient.safeParse({ ...contact, recipientName: "\tTest Recipient" }).success, false);
  assert.equal(checkoutRecipient.safeParse({ ...contact, recipientPhone: "+84 123x56" }).success, false);
});
function config(t, gateway = base) {
  const secret = randomBytes(32);
  for (const [name, value] of Object.entries({
    NODE_ENV: gateway === base ? "production" : "development", MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_API_BASE_URL: gateway,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true", MEMORA_GUEST_CART: "true",
    MEMORA_MULTI_RING_CHECKOUT: "false",
  })) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => { if (previous === undefined) delete process.env[name]; else process.env[name] = previous; });
  }
  return secret;
}
const req = (path, body, Cookie, Origin = origin) => new Request(origin + path, {
  method: "POST", headers: { "Content-Type": "application/json", Cookie, Origin }, body: JSON.stringify(body),
});
const expiresAt = () => Date.now() + 900_000;
const receipt = (body) => ({ orderId: body.requestId, orderNo: "ORD-TEST-123", status: "AWAITING_P1", sourcePlanMode: "N/A",
  itemsCount: 1, items: [{ sourceRingDesignDraftId: draft.draftId, personalizationPackage: "NONE" }],
  currency: "VND", recipientEmail: contact.recipientEmail });

test("review tickets require every exact draft revision and bind price and request ID to the reviewed session", () => {
  const secret = randomBytes(32);
  const actor = { scope: "account", token: "legitimate-test-session" };
  const now = 1_800_000_000_000;
  assert.equal(issueCheckoutReview({ ...quote, autoFinalQuoteEligible: false }, [draft], actor, secret, now), undefined);
  assert.equal(issueCheckoutReview(quote, [{ draftId: draft.draftId }], actor, secret, now), undefined);
  const ticket = issueCheckoutReview(quote, [draft], actor, secret, now);
  const review = readCheckoutReview(ticket, actor, secret, now);
  assert.deepEqual(review.expectedDrafts, [{ ...draft, personalizationPackage: "NONE" }]);
  assert.equal(review.expectedTotal, 1000000);
  assert.equal(readCheckoutReview(ticket, { ...actor, token: "other-session" }, secret, now), null);
  assert.equal(readCheckoutReview(ticket, actor, secret, review.expiresAt), null);
});

test("cart and auth handoff preserve the entire intended selection while Studio retains its pair", () => {
  const ids = Array.from({ length: orderSelectionLimit }, randomUUID);
  for (const length of [1, 2, 3, 6, 10, orderSelectionLimit]) {
    const selected = ids.slice(0, length);
    const checkout = cartCheckoutHref(selected, true);
    const cart = cartSelectionHref(selected);
    assert.equal(accountDestination(checkout), checkout);
    assert.equal(accountDestination(cart), cart);
    assert.equal(studioCartEditBack(cart).href, cart);
    const edit = `/design/edit/${ids[0]}?${new URLSearchParams({ scope: "account", from: cart })}`;
    assert.equal(accountDestination(edit), edit);
    assert.deepEqual(readCartSelection(ids.map((draftId) => ({ draftId })), cart.split("?")[1]), selected);
  }
  assert.deepEqual(studioCartDraftIds(ids), ids.slice(0, 2));
  assert.deepEqual(exactOrderDraftIds([...ids, randomUUID()]), []);
  assert.equal(studioCartEditBack(largeCartEditReturnHref).href, largeCartEditReturnHref);
  const largeEdit = `/design/edit/${ids[0]}?${new URLSearchParams({ scope: "account", from: largeCartEditReturnHref })}`;
  assert.equal(accountDestination(largeEdit), largeEdit);
  assert.deepEqual(exactOrderDraftIds([ids[0], ids[0].toUpperCase()]), []);
  assert.deepEqual(exactOrderDraftIds([ids[0], "invalid"]), []);
  assert.equal(accountDestination(`/checkout?ring=${ids[0]}&purchase=${ids[1]}`), undefined);
  assert.equal(accountDestination("//attacker.example/cart"), undefined);
  assert.deepEqual(readCartSelection([{ draftId: ids[0] }], `ring=${ids[0]}&ring=${ids[1]}`), [ids[0]]);
  assert.ok(orderCheckoutCapabilityIssue(3, false));
  assert.equal(orderCheckoutCapabilityIssue(3, true), undefined);
  assert.equal(orderCheckoutCapabilityIssue(2, false), undefined);
});

test("multi-ring checkout sends one exact command and rejects a receipt missing a requested draft", async (t) => {
  const secret = config(t);
  const token = "fixture-multi-ring-account";
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: token, accessExpiresAt: expiresAt(), expiresAt: expiresAt(),
    cookies: [{ name: "refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret)}`;
  const items = Array.from({ length: 10 }, () => ({ ...draft, draftId: randomUUID(), personalizationPackage: "NONE" }));
  const multiQuote = { ...quote, finalTotal: 10_000_000,
    rings: items.map(({ draftId }) => ({ ...quote.rings[0], draftId })) };
  const ticket = issueCheckoutReview(multiQuote, items, { scope: "account", token }, secret);
  assert.ok(ticket.length > 1536);
  assert.equal(readCheckoutReview(ticket.replace(/.$/, ticket.endsWith("0") ? "1" : "0"), { scope: "account", token }, secret), null);
  const command = { ...contact, checkoutTicket: ticket, fulfillmentMode: "PICKUP" };
  const received = [];
  let incomplete = true;
  let repricing = false;
  const cartId = randomUUID();
  const affected = items.slice(0, 3).map(({ draftId }) => draftId);
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (repricing && url === `${base}/cart`) return envelope(200, {
      id: cartId, status: "ACTIVE", itemsCount: items.length, totalEstimatedPrice: multiQuote.finalTotal, currency: "VND",
      items: items.map((item) => ({ ...item, templateVariantId: item.draftId, targetSize: 12,
        estimatedPrice: 1_000_000, status: "IN_CART", currency: "VND" })),
    });
    if (repricing && url === `${base}/cart/validate-checkout`) {
      assert.deepEqual(JSON.parse(init.body).selectedDraftIds, items.map(({ draftId }) => draftId));
      return envelope(200, {
        isValid: false, currency: "VND", totalEstimatedPrice: 10_300_000, finalTotal: 10_300_000,
        issues: affected.map((draftId) => ({ draftId, code: "PRICE_CHANGED" })),
        priceLines: [{ componentType: "DELIVERY_FEE", quantity: 1 }, ...items.map(({ draftId }) => {
          const amount = affected.includes(draftId) ? 1_100_000 : 1_000_000;
          return { draftId, componentType: "RING_BLANK", unitAmount: amount, lineAmount: amount, quantity: 1 };
        })],
      });
    }
    assert.equal(url, `${base}/orders`);
    const body = JSON.parse(init.body);
    received.push(body);
    assert.deepEqual(body.expectedDrafts, items.map(({ draftId, updatedAt }) => ({ draftId, updatedAt })));
    if (repricing) return Response.json({ message: "PRICE_CHANGED:10300000" }, { status: 409 });
    return envelope(201, { ...receipt(body), itemsCount: items.length, items: (incomplete ? items.slice(1) : items)
      .map(({ draftId, personalizationPackage }) => ({ sourceRingDesignDraftId: draftId, personalizationPackage })) });
  });
  process.env.MEMORA_MULTI_RING_CHECKOUT = "false";
  assert.equal((await accountCheckout(req("/api/account/cart/checkout", command, cookie))).status, 422);
  assert.equal(received.length, 0);
  process.env.MEMORA_MULTI_RING_CHECKOUT = "true";
  const uncertain = await accountCheckout(req("/api/account/cart/checkout", command, cookie));
  assert.equal((await uncertain.json()).code, "uncertain");
  assert.equal(received.length, 1);
  incomplete = false;
  const success = await accountCheckout(req("/api/account/cart/checkout", command, cookie));
  assert.equal(success.status, 201);
  assert.equal(received.length, 2);
  assert.equal(received[0].requestId, received[1].requestId);
  repricing = true;
  const changed = await accountCheckout(req("/api/account/cart/checkout", command, cookie));
  assert.equal(changed.status, 409);
  assert.deepEqual((await changed.json()).priceReview, { currentTotal: 10_300_000, updateDraftIds: affected });
});

test("personalized checkout binds acknowledgements and derives independent sources for the exact signed pair", async (t) => {
  const gateway = base;
  const secret = config(t, gateway);
  const token = "fixture-personalized-account";
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: token, accessExpiresAt: expiresAt(), expiresAt: expiresAt(),
    cookies: [{ name: "refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret)}`;
  const members = [draft, ...Array.from({ length: 2 }, () => ({ ...draft, draftId: randomUUID() }))];
  const cartId = randomUUID(), quoteId = randomUUID(), paymentId = randomUUID();
  const checkoutUrl = "https://pay.payos.vn/web/pl_fixture_p1";
  const paymentExpiry = new Date(expiresAt()).toISOString();
  const orderWrites = [];
  let items, created, paymentWrites = 0, version = "v1";
  let rejectNotice = true;
  let receiptMode;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = url.slice(gateway.length);
    const headers = new Headers(init.headers);
    if (path === "/personalization/policies/current") {
      assert.equal(headers.get("Authorization"), null);
      return envelope(200, { consentPolicyVersion: version, privacyNoticeVersion: version });
    }
    assert.equal(headers.get("Authorization"), `Bearer ${token}`);
    assert.equal(headers.get("X-Guest-Access"), null);
    if (path === "/cart") {
      return envelope(200, { id: cartId, status: "ACTIVE", itemsCount: items.length, items,
        totalEstimatedPrice: items.length * 1000000, currency: "VND" });
    }
    if (path === "/cart/validate-checkout") {
      assert.deepEqual(JSON.parse(init.body).selectedDraftIds, items.map(({ draftId }) => draftId));
      return envelope(200, { isValid: true, totalEstimatedPrice: items.length * 1000000, currency: "VND",
        autoFinalQuoteEligible: false, finalTotal: items.length * 1000000, deliveryAmount: 0,
        priceLines: [...items.map(({ draftId }) => ({ draftId, componentType: "RING_BLANK", lineAmount: 1000000,
          unitAmount: 1000000, quantity: 1 })), { componentType: "DELIVERY_FEE", unitAmount: 0, lineAmount: 0, quantity: 1 }],
      });
    }
    if (path === "/orders") {
      const command = JSON.parse(init.body);
      orderWrites.push(command);
      assert.deepEqual(command.expectedDrafts, members.slice(0, items.length));
      assert.equal(command.confirmFinalQuote, undefined);
      assert.equal(command.expectedTotal, items.length * 1000000);
      assert.deepEqual(command.preP1Acknowledgement,
        { noticeVersion: "v1", privacyNoticeAcknowledged: true, p1NonrefundAcknowledged: true });
      if (rejectNotice) return Response.json({ message: "The privacy notice changed; reload and acknowledge the current notice" }, { status: 409 });
      created = { orderId: command.requestId, orderNo: "ORD-PERSONALIZED", status: "AWAITING_P1",
        sourcePlanMode: command.sourcePlanMode ?? "N/A", itemsCount: items.length, totalAmount: items.length * 1000000,
        items: items.map(({ draftId, personalizationPackage }) => ({ sourceRingDesignDraftId: draftId, personalizationPackage })), currency: "VND" };
      return envelope(201, receiptMode ? { ...created, sourcePlanMode: receiptMode } : created);
    }
    if (path === `/orders/${created.orderId}`) {
      return envelope(200, { id: created.orderId, status: "AWAITING_P1",
        productTotal: 1200000, currentQuote: { quoteId, quoteType: "FINAL", status: "ACCEPTED", currency: "VND" },
        items: items.map(({ draftId, personalizationPackage }, index) => ({
          id: draftId, itemNo: index + 1, templateName: "Fixture ring", currentVersionId: draftId, versionNo: 1, personalizationPackage,
        })),
        nextPayment: { stage: "DEPOSIT_P1", paidAmount: 0, amountDue: 600000, canPay: true, currency: "VND",
          ...(paymentWrites > 0 && { pendingAttempt: { transactionId: paymentId, expiresAt: paymentExpiry } }) },
      });
    }
    if (path === `/orders/${created.orderId}/payments`) {
      const command = JSON.parse(init.body);
      assert.equal(command.expectedQuoteId, quoteId);
      assert.equal(command.expectedAmountDue, 600000);
      assert.equal(command.paymentStage, "DEPOSIT_P1");
      paymentWrites++;
      return envelope(201, { transactionId: paymentId, paymentStage: "DEPOSIT_P1", currency: "VND", status: "PENDING",
        amount: 600000, checkoutUrl, expiresAt: paymentExpiry });
    }
    assert.equal(path, `/orders/${created.orderId}/payments/${paymentId}`);
    return envelope(200, { id: paymentId, orderId: created.orderId, amount: 600000, currency: "VND", paymentStage: "DEPOSIT_P1",
      status: "PENDING", transactionType: "PAYMENT", paymentMethod: "PAYOS", provider: "PAYOS", metadataJson: JSON.stringify({ checkoutUrl }) });
  });
  function setPackages(packages) {
    items = packages.map((personalizationPackage, index) => ({
      ...members[index], templateVariantId: members[index].draftId, templateName: "Fixture ring",
      materialName: "Yellow Gold", targetSize: 12, estimatedPrice: 1000000, personalizationPackage, status: "IN_CART", currency: "VND",
    }));
  }
  async function review(expectedStatus = 200) {
    const view = await (await getAccountCart(new Request(origin + "/api/account/cart", { headers: { Cookie: cookie } }))).json();
    const selected = view.cart.items.map(({ draftId, reviewKey }) => ({ draftId, reviewKey }));
    const response = await reviewCart(req("/api/account/cart", { selected }, cookie));
    assert.equal(response.status, expectedStatus);
    return response.json();
  }
  setPackages(["SOUNDWAVE", "SOUNDWAVE"]);
  const notice = { noticeVersion: "v1", privacyNoticeAcknowledged: true, p1NonrefundAcknowledged: true };
  const quotes = await review();
  assert.ok(findPrivacyNotice("v1")?.paragraphs.length);
  assert.deepEqual(quotes.preP1Notice, { ...findPrivacyNotice("v1"), version: "v1" });
  assert.equal(quotes.checkoutQuote.autoFinalQuoteEligible, false);
  const command = { ...contact, checkoutTicket: quotes.checkoutTicket, fulfillmentMode: "PICKUP" };
  const place = (details) => accountCheckout(req("/api/account/cart/checkout", details, cookie));
  assert.equal((await place(command)).status, 409);
  assert.equal((await place({ ...command, sourcePlanMode: "SHARED", preP1Acknowledgement: notice })).status, 400);
  assert.equal((await place({ ...command, sourcePlanMode: "SEPARATE", preP1Acknowledgement: notice })).status, 400);
  assert.equal((await place({ ...command, preP1Acknowledgement: { ...notice, noticeVersion: "v2" } })).status, 409);
  assert.equal(orderWrites.length, 0);
  const body = { ...command, preP1Acknowledgement: notice };
  assert.equal((await (await place(body)).json()).code, "notice-changed");
  rejectNotice = false;
  receiptMode = "SHARED";
  assert.equal((await (await place(body)).json()).code, "uncertain");
  receiptMode = undefined;
  const reply = await place(body);
  assert.equal(reply.status, 201);
  assert.deepEqual(orderWrites[1], orderWrites[0]);
  assert.deepEqual(orderWrites[2], orderWrites[0]);
  assert.equal(created.sourcePlanMode, "SEPARATE");
  const payment = await reviewPayment(new Request(origin + `/api/account/orders/payment?order=${created.orderId}`, { headers: { Cookie: cookie } }));
  const { snapshot, stage } = await payment.json();
  assert.equal(stage, "DEPOSIT_P1");
  const started = await startPayment(req("/api/account/orders/payment", { orderId: created.orderId, snapshot }, cookie));
  assert.equal(started.status, 200);
  assert.equal((await started.json()).url, checkoutUrl);

  for (const [packages, mode] of [[["FINGERPRINT", "SOUNDWAVE"], undefined], [["FINGERPRINT", "FINGERPRINT"], "SEPARATE"], [["FINGERPRINT"], undefined]]) {
    setPackages(packages);
    const { checkoutTicket } = await review();
    const payload = { ...command, checkoutTicket, preP1Acknowledgement: notice };
    assert.equal((await place(payload)).status, 201);
    assert.equal(created.sourcePlanMode, mode ?? "N/A");
  }
  for (const packages of [["FINGERPRINT", "FINGERPRINT", "FINGERPRINT"], ["FINGERPRINT", "SOUNDWAVE", "NONE"]]) {
    setPackages(packages);
    const blocked = await review(422);
    assert.equal(blocked.code, "multi-ring-unavailable");
    assert.equal(blocked.checkoutTicket, undefined);
    const fixtureQuote = { ...quote, finalTotal: 3_000_000, autoFinalQuoteEligible: false,
      rings: items.map(({ draftId }) => ({ ...quote.rings[0], draftId })) };
    const checkoutTicket = issueCheckoutReview(fixtureQuote, items, { scope: "account", token }, secret, Date.now(), { version: "v1" });
    assert.ok(checkoutTicket);
    const writesBefore = orderWrites.length;
    assert.equal((await place({ ...command, checkoutTicket, preP1Acknowledgement: notice })).status, 422);
    assert.equal(orderWrites.length, writesBefore);
  }
  setPackages(["FINGERPRINT"]);
  version = "v2";
  const unpublished = await review();
  assert.equal(unpublished.checkoutTicket, undefined);
  assert.equal(unpublished.preP1Notice, undefined);
  assert.equal(issueCheckoutReview({ ...quote, autoFinalQuoteEligible: false }, items,
    { scope: "guest", token }, secret, Date.now(), { version: "v1" }), undefined);
});

test("account checkout replays the exact request after an interrupted reply and returns only the matched order", async (t) => {
  const secret = config(t);
  const token = "fixture-customer-token";
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: token, accessExpiresAt: expiresAt(), expiresAt: expiresAt(),
    cookies: [{ name: "refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret)}`;
  const ticket = issueCheckoutReview(quote, [draft], { scope: "account", token }, secret);
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, base + "/orders");
    assert.equal(new Headers(init.headers).get("Authorization"), `Bearer ${token}`);
    assert.equal(new Headers(init.headers).get("X-Guest-Access"), null);
    const body = JSON.parse(init.body);
    calls.push(body);
    if (calls.length === 1) throw Error("Interrupted");
    return envelope(201, receipt(body));
  });
  const command = { ...contact, checkoutTicket: ticket, fulfillmentMode: "PICKUP" };
  const place = () => accountCheckout(req("/api/account/cart/checkout", command, cookie));
  assert.equal((await accountCheckout(req("/api/account/cart/checkout", command, cookie, "https://other.example.test"))).status, 403);
  assert.equal((await place()).status, 502);
  const reply = await place();
  assert.equal(reply.status, 201);
  assert.deepEqual(calls[1], calls[0]);
  assert.deepEqual(calls[0], { ...contact, recipientPhone: "+84900000001", fulfillmentMode: "PICKUP",
    requestId: calls[0].requestId, selectedDraftIds: [draft.draftId], expectedDrafts: [draft], expectedTotal: 1000000, confirmFinalQuote: true });
  assert.deepEqual(await reply.json(), { orderId: calls[0].requestId, orderNo: "ORD-TEST-123", status: "AWAITING_P1" });
});

test("checkout separates missing customer identity from definitive request rejection", async (t) => {
  const secret = config(t);
  const token = "fixture-customer-token";
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: token, accessExpiresAt: expiresAt(), expiresAt: expiresAt(),
    cookies: [{ name: "refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret)}`;
  const checkoutTicket = issueCheckoutReview(quote, [draft], { scope: "account", token }, secret);
  let identityReads = 0;
  let issue = "Actor customer identity id is required";
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(new Headers(init.headers).get("Authorization"), `Bearer ${token}`);
    if (url === base + "/orders") return Response.json({ message: issue }, { status: 400 });
    assert.equal(url, base + "/identities/me");
    identityReads++;
    return envelope(200, { primary: null, guestOrderSync: { status: "NONE" } });
  });
  const place = () => accountCheckout(req("/api/account/cart/checkout",
    { ...contact, checkoutTicket, fulfillmentMode: "PICKUP" }, cookie));
  const missing = await place();
  assert.equal(missing.status, 403);
  assert.equal((await missing.json()).code, "CUSTOMER_IDENTITY_REQUIRED");
  issue = "An upstream reason unrelated to identity";
  const rejected = await place();
  assert.equal(rejected.status, 422);
  assert.equal((await rejected.json()).code, "order-rejected");
  assert.equal(identityReads, 1);
});

test("an order price conflict validates the selected cart again before issuing a new review", async (t) => {
  const secret = config(t);
  const token = "fixture-customer-token";
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: token, accessExpiresAt: expiresAt(), expiresAt: expiresAt(),
    cookies: [{ name: "refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret)}`;
  const actor = { scope: "account", token };
  const checkoutTicket = issueCheckoutReview(quote, [draft], actor, secret);
  const cartId = randomUUID();
  const amount = 1250000;
  let savedAmount = amount;
  let changedDraft = false;
  let stockIssue = false;
  let conflict = "PRICE_CHANGED:1999999";
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(new Headers(init.headers).get("Authorization"), `Bearer ${token}`);
    if (url === `${base}/orders`) {
      const body = JSON.parse(init.body);
      writes.push(body);
      return body.expectedTotal === amount ? envelope(201, receipt(body)) : Response.json({ message: conflict }, { status: 409 });
    }
    if (url === `${base}/cart`) {
      return envelope(200, { id: cartId, status: "ACTIVE", itemsCount: 1, totalEstimatedPrice: savedAmount, currency: "VND",
        items: [{ ...draft, ...(changedDraft && { updatedAt: "2026-12-08T07:00:00.000Z" }), templateVariantId: draft.draftId,
          targetSize: 12, estimatedPrice: savedAmount, personalizationPackage: "NONE", status: "IN_CART", currency: "VND" }],
      });
    }
    assert.equal(url, `${base}/cart/validate-checkout`);
    assert.deepEqual(JSON.parse(init.body), { selectedDraftIds: [draft.draftId] });
    const issues = [
      ...(savedAmount !== amount ? [{ draftId: draft.draftId, code: "PRICE_CHANGED" }] : []),
      ...(stockIssue ? [{ draftId: draft.draftId, code: "OUT_OF_STOCK" }] : []),
    ];
    return envelope(200, { isValid: issues.length === 0, currency: "VND", totalEstimatedPrice: amount, finalTotal: amount,
      autoFinalQuoteEligible: issues.length === 0, issues, priceLines: [
        { draftId: draft.draftId, componentType: "RING_BLANK", unitAmount: amount, lineAmount: amount, quantity: 1 },
        { componentType: "DELIVERY_FEE", quantity: 1 },
      ],
    });
  });
  const place = (ticket = checkoutTicket) => accountCheckout(req("/api/account/cart/checkout",
    { ...contact, checkoutTicket: ticket, fulfillmentMode: "PICKUP" }, cookie));

  const conflictResponse = await place();
  assert.equal(conflictResponse.status, 409);
  const { code, priceReview } = await conflictResponse.json();
  assert.equal(code, "price-changed");
  assert.equal(priceReview.checkoutQuote.finalTotal, amount);
  assert.equal(writes.length, 1);
  assert.equal((await place(priceReview.checkoutTicket)).status, 201);
  assert.equal(writes[1].expectedTotal, amount);
  assert.notEqual(writes[0].requestId, writes[1].requestId);

  savedAmount = 1000000;
  conflict = `The price for draft ${draft.draftId} changed. Update your cart item before placing the order`;
  const stale = await (await place()).json();
  assert.equal(stale.priceReview.currentTotal, amount);
  assert.deepEqual(stale.priceReview.updateDraftIds, [draft.draftId]);
  assert.equal(stale.priceReview.checkoutTicket, undefined);

  stockIssue = true;
  assert.equal((await (await place()).json()).code, "out-of-stock");
  changedDraft = true;
  assert.equal((await (await place()).json()).code, "cart-changed");
});

test("guest delivery checks the reviewed address, verifies email for the same cart and uses only verified access for placement", async (t) => {
  const secret = config(t);
  const guest = "gs_" + randomBytes(32).toString("base64url");
  const access = "ga_" + randomBytes(32).toString("base64url");
  const challengeId = randomBytes(32).toString("base64url");
  const cartCookie = guestSessionCookie({ token: guest, expiresAt: expiresAt() }, secret, true).split(";")[0];
  const otherCart = guestSessionCookie({ token: "gs_" + randomBytes(32).toString("base64url"), expiresAt: expiresAt() }, secret, true).split(";")[0];
  const checkoutTicket = issueCheckoutReview(quote, [draft], { scope: "guest", token: guest }, secret);
  const refId = "test-place";
  const path = "/api/guest/orders";
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const endpoint = url.slice(base.length);
    const headers = new Headers(init.headers);
    if (endpoint === "/delivery-addresses/places/test-place") {
      assert.equal(headers.get("X-Guest-Session"), guest);
      return envelope(200, { display: "123 Test Street", houseNumber: "123", street: "Test Street",
        wardCode: "18700", ward: "Test Ward", latitude: 10.8, longitude: 106.7, inServiceArea: true, provinceCode: "12" });
    }
    if (endpoint === "/identities/guest/verify/request") return envelope(202, { challengeId, expiresInSeconds: 120 });
    if (endpoint === "/identities/guest/verify/confirm") {
      assert.equal(headers.get("X-Guest-Session"), guest);
      assert.deepEqual(JSON.parse(init.body), { challengeId, otp: "123456" });
      return envelope(200, { customerIdentityId: randomUUID(), guestAccessToken: access, guestAccessExpiresInSeconds: 300 });
    }
    assert.equal(endpoint, "/orders");
    assert.equal(headers.get("X-Guest-Access"), access);
    assert.equal(headers.get("X-Guest-Session"), null);
    assert.equal(headers.get("Authorization"), null);
    const body = JSON.parse(init.body);
    assert.equal(body.fulfillmentMode, "DELIVERY");
    assert.deepEqual(body.deliveryAddress, { street: "123 Test Street", city: "Ho Chi Minh City", ward: "Test Ward", wardCode: "18700" });
    writes++;
    return envelope(201, receipt(body));
  });
  const lookup = await guestAddress(req("/api/guest/cart/delivery-address", { action: "place", refId, forCheckout: true }, cartCookie));
  assert.equal(lookup.status, 200);
  const { checkout: delivery } = await lookup.json();
  const verify = (body, cookie = cartCookie) => guestVerify(req(path + "/verify", body, cookie));
  const challenge = await verify({ action: "request", email: contact.recipientEmail, checkoutTicket });
  assert.equal(challenge.status, 200);
  const timing = await challenge.json();
  assert.deepEqual(Object.keys(timing).sort(), ["expiresAt", "ok", "resendAt"]);
  assert.equal(timing.ok, true);
  assert.ok(timing.resendAt > Date.now() && timing.expiresAt > timing.resendAt);
  const challengeCookie = challenge.headers.getSetCookie()[0].split(";")[0];
  const otp = { action: "confirm", otp: "123456" };
  assert.equal((await (await verify(otp)).json()).code, "challenge-expired");
  assert.equal((await verify(otp, `${otherCart}; ${challengeCookie}`)).status, 409);
  const confirmed = await verify(otp, `${cartCookie}; ${challengeCookie}`);
  assert.equal(confirmed.status, 200);
  const verifiedCookie = confirmed.headers.getSetCookie()[0].split(";")[0];
  const command = { ...contact, checkoutTicket, fulfillmentMode: "DELIVERY", delivery };
  const place = (body, cookie = cartCookie) => guestCheckout(req(path + "/checkout", body, `${cookie}; ${verifiedCookie}`));
  assert.equal((await (await place(command, "")).json()).code, "guest-session");
  assert.equal((await place(command, otherCart)).status, 401);
  assert.equal((await place({ ...command, recipientEmail: "wrong@example.test" })).status, 401);
  assert.equal((await place({ ...command, delivery: { ...delivery, address: { ...delivery.address, street: "456 Other Street" } } })).status, 409);
  assert.equal(writes, 0);
  const renewedTicket = issueCheckoutReview(quote, [draft], { scope: "guest", token: guest }, secret);
  assert.notEqual(renewedTicket, checkoutTicket);
  assert.equal((await place({ ...command, checkoutTicket: renewedTicket })).status, 201);
  assert.equal(writes, 1);
});
