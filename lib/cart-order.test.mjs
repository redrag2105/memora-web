import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import { POST as accountCheckout } from "../app/api/account/cart/checkout/route.ts";
import { POST as guestCheckout } from "../app/api/guest/orders/checkout/route.ts";
import { POST as guestVerify } from "../app/api/guest/orders/verify/route.ts";
import { POST as guestAddress } from "../app/api/guest/cart/delivery-address/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { issueCheckoutReview, readCheckoutReview } from "../server/cart/checkout-review.ts";
import { guestSessionCookie } from "../server/guest/session.ts";

const origin = "https://store.example.test";
const base = "https://api.example.test/api/v1";
const draft = { draftId: randomUUID(), updatedAt: "2026-12-08T05:00:00.000Z" };
const contact = { recipientName: "Test Recipient", recipientPhone: "+84 900 000 001", recipientEmail: "buyer@example.test" };
const quote = { rings: [{ draftId: draft.draftId, lines: [{ componentType: "RING_BLANK", amount: 1000000 }] }],
  deliveryAmount: 0, finalTotal: 1000000, autoFinalQuoteEligible: true };
const envelope = (statusCode, data) => Response.json({ statusCode, data }, { status: statusCode });
function config(t) {
  const secret = randomBytes(32);
  for (const [name, value] of Object.entries({
    MEMORA_PRODUCTION: "true", MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_API_BASE_URL: base,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true", MEMORA_GUEST_CART: "true",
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
  assert.deepEqual(review.expectedDrafts, [draft]);
  assert.equal(review.expectedTotal, 1000000);
  assert.equal(readCheckoutReview(ticket, { ...actor, token: "other-session" }, secret, now), null);
  assert.equal(readCheckoutReview(ticket, actor, secret, review.expiresAt), null);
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
  const challengeCookie = challenge.headers.getSetCookie()[0].split(";")[0];
  const otp = { action: "confirm", otp: "123456" };
  assert.equal((await verify(otp, `${otherCart}; ${challengeCookie}`)).status, 409);
  const confirmed = await verify(otp, `${cartCookie}; ${challengeCookie}`);
  assert.equal(confirmed.status, 200);
  const verifiedCookie = confirmed.headers.getSetCookie()[0].split(";")[0];
  const command = { ...contact, checkoutTicket, fulfillmentMode: "DELIVERY", delivery };
  const place = (body, cookie = cartCookie) => guestCheckout(req(path + "/checkout", body, `${cookie}; ${verifiedCookie}`));
  assert.equal((await place(command, otherCart)).status, 401);
  assert.equal((await place({ ...command, recipientEmail: "wrong@example.test" })).status, 401);
  assert.equal((await place({ ...command, delivery: { ...delivery, address: { ...delivery.address, street: "456 Other Street" } } })).status, 409);
  assert.equal(writes, 0);
  assert.equal((await place(command)).status, 201);
  assert.equal(writes, 1);
});
