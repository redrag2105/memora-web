import assert from "node:assert/strict";
import test from "node:test";
import { GET as accountGet, PATCH as accountReply, POST as accountPost } from "../app/api/account/orders/delivery-appointment/route.ts";
import { GET as guestGet, PATCH as guestReply, POST as guestPost } from "../app/api/guest/orders/delivery-appointment/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";

const origin = "https://customer.example.test";
const base = "https://gateway.example.test/api/v1";
const orderId = "0ec7dafe-961a-4cf3-9b75-c00f68868614";
const appointmentId = "337de330-4d60-44aa-9f91-93611b4dc3e1";
const noticeId = "666d8d8e-5b52-4ff4-a45e-6fa4fadcd322";
const newId = "e117865c-1c3a-4036-a57f-4b82e3514a47";
const requestId = "87e3bd9a-eb6d-4d13-b57b-ae4a97eb2e06";
const orderNo = "ORD-TEST";
const guestToken = "ga_" + "g".repeat(43);
const currentDate = "2026-12-12";
const choice = "2026-12-14";
const point = { latitude: 10.765432, longitude: 106.765432 };
const current = { appointmentId, date: currentDate, status: "SCHEDULED", paymentDeadlineAt: "2026-12-11T08:00:00Z", ...point };
const replacement = { ...current, appointmentId: newId, date: choice, paymentDeadlineAt: "2026-12-13T08:00:00Z" };

function setup(t, clock = () => Date.parse("2026-12-10T02:00:00Z")) {
  const now = clock();
  const secret = Buffer.from("c1".repeat(32), "hex");
  t.mock.method(Date, "now", clock);
  for (const [key, value] of Object.entries({ MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true", NODE_ENV: "production" })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const account = ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken: "local-account-bearer", accessExpiresAt: now + 600_000, expiresAt: now + 900_000,
    cookies: [{ name: "refreshToken", value: "local-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret);
  const guest = guestOrderCookie({ kind: "access", credential: guestToken, expiresAt: now + 600_000, identityId: requestId }, secret, true, now).split(";")[0];
  return { account, guest };
}

function call(route, scope, cookie, input, source = origin) {
  const pathname = `/api/${scope}/orders/delivery-appointment`;
  return route(new Request(origin + pathname + (input ? "" : `?order=${orderId}`), {
    method: input ? "POST" : "GET", headers: { Origin: source, Cookie: cookie, "Content-Type": "application/json" },
    body: input && JSON.stringify({ orderId, date: choice, requestId, ...input }),
  }));
}
function response(data, status = 200) { return Response.json({ statusCode: status, data }, { status }); }
function order(overrides) {
  return response({ id: orderId, orderNo, fulfillmentMode: "DELIVERY", status: "READY_FOR_HANDOVER", createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-03T00:00:00Z", items: [{ id: requestId, itemNo: 1, templateName: "Fixture", currentVersionId: newId,
      versionNo: 1, personalizationPackage: "NONE" }], ...overrides });
}
function handover(overrides) {
  return response({ orderStatus: "READY_FOR_HANDOVER", status: "NOT_STARTED", handoverStatus: "NOT_STARTED",
    deliveryAppointment: current, availableDeliveryDates: [currentDate, choice], ...overrides });
}
function invoice(overrides) {
  return response({ orderId, orderNo, invoiceNo: "INV-TEST", issuedAt: "2026-12-03T00:00:00Z", currency: "VND",
    totalAmount: 4000000, totalPaidAmount: 4000000, ...overrides });
}
function command(booking) { return { snapshot: booking.snapshot, expectedAppointmentId: booking.expectedAppointmentId }; }

test("both owner scopes can see and respond to the sent D-1 window without booking another date", async (t) => {
  const { account, guest } = setup(t);
  let scope = "account";
  let appointment = { ...current, timeWindow: "09:00–12:00", windowNoticeId: noticeId };
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    assert.equal(headers.get("Authorization"), scope === "account" ? "Bearer local-account-bearer" : null);
    assert.equal(headers.get("X-Guest-Access"), scope === "guest" ? guestToken : null);
    if (url.endsWith(orderId)) return order();
    if (url.endsWith("/handover")) return handover({ deliveryAppointment: appointment, availableDeliveryDates: [] });
    if (url.endsWith("/invoice")) return new Response(null, { status: 502 });
    assert.equal(options.method, "POST");
    assert.equal(url, `${base}/orders/${orderId}/delivery-appointment/window-response`);
    const input = JSON.parse(options.body);
    writes.push(input);
    if (input.expectedNoticeId !== noticeId) {
      return Response.json({ message: `WINDOW_NOTICE_CHANGED:${noticeId}` }, { status: 409 });
    }
    if (scope === "account" && appointment?.windowNoticeId !== noticeId) {
      return Response.json({ message: `WINDOW_NOTICE_CHANGED:${newId}` }, { status: 409 });
    }
    if (input.response === "NOT_AVAILABLE" && appointment) {
      appointment = undefined;
      throw new Error("The booking was released before the reply was lost");
    }
    return response({ requestId, appointmentId, windowNoticeId: noticeId, response: input.response,
      respondedAt: "2026-12-10T02:00:00Z", ...(input.response === "NOT_AVAILABLE" && {
        deliveryUnscheduled: true, declinesRemaining: 1, homeDeliveryClosed: false,
      }) });
  });
  function reply(route, cookie, window, answer = "OK", source = origin) {
    return route(new Request(`${origin}/api/${scope}/orders/delivery-appointment`, {
      method: "PATCH", headers: { Origin: source, Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, response: answer, requestId, expectedAppointmentId: window.review.appointmentId,
        expectedNoticeId: window.noticeId, snapshot: window.review.snapshot }),
    }));
  }

  const { booking, date, window } = await (await call(accountGet, "account", account)).json();
  assert.equal(booking, null);
  assert.equal(date, currentDate);
  assert.equal(window.timeWindow, "09:00–12:00");
  assert.equal(window.noticeId, noticeId);
  assert.equal(window.respondBy, "2026-12-11T13:00:00.000Z");
  assert.equal((await reply(accountReply, account, window, "OK", "https://other.example.test")).status, 403);
  appointment = { ...appointment, timeWindow: "14:00–17:00", windowNoticeId: newId };
  const stale = await reply(accountReply, account, window);
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).code, "WINDOW_NOTICE_CHANGED");
  assert.equal(writes.length, 1);
  appointment = { ...appointment, timeWindow: "09:00–12:00", windowNoticeId: noticeId };
  scope = "guest";
  assert.equal((await reply(guestReply, guest, window)).status, 409);
  const fresh = (await (await call(guestGet, scope, guest)).json()).window;
  assert.equal((await reply(guestReply, guest, fresh, "NOT_AVAILABLE")).status, 502);
  assert.deepEqual(await (await reply(guestReply, guest, fresh, "NOT_AVAILABLE")).json(), {
    response: "NOT_AVAILABLE", respondedAt: "2026-12-10T02:00:00Z", windowNoticeId: noticeId,
    deliveryUnscheduled: true, declinesRemaining: 1, homeDeliveryClosed: false,
  });
  assert.deepEqual(writes.slice(1), Array(2).fill({
    requestId, expectedAppointmentId: appointmentId, expectedNoticeId: noticeId, response: "NOT_AVAILABLE",
  }));

  scope = "account";
  appointment = { ...current, timeWindow: "09:00–12:00", windowNoticeId: noticeId };
  assert.equal((await reply(accountReply, account, window)).status, 200);
  appointment = { ...appointment, date: "2026-12-10" };
  const closed = (await (await call(accountGet, scope, account)).json()).window;
  assert.equal(closed.timeWindow, window.timeWindow);
  assert.equal(closed.review, undefined);
  appointment = { ...current, timeWindow: "09:00–12:00" };
  assert.equal((await (await call(accountGet, scope, account)).json()).window, undefined);
});

test("signed-in owners reschedule the exact paid appointment using its saved pin and readback", async (t) => {
  const { account, guest } = setup(t);
  let appointment = current;
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    assert.equal(headers.get("Authorization"), "Bearer local-account-bearer");
    assert.equal(headers.get("X-Guest-Access"), null);
    assert.equal(options.cache, "no-store");
    if (url === `${base}/orders/${orderId}`) return order();
    if (url.endsWith("/invoice")) return invoice();
    if (url.endsWith("/handover")) return handover({ deliveryAppointment: appointment });
    assert.equal(url, `${base}/orders/${orderId}/delivery-appointment`);
    assert.equal(options.method, "PUT");
    assert.deepEqual(JSON.parse(options.body), { date: choice, expectedAppointmentId: appointmentId, expectedRedeliveryId: "none", requestId, ...point });
    writes++;
    appointment = replacement;
    return response(replacement);
  });
  const cookies = `${account}; ${guest}`;
  const read = await call(accountGet, "account", cookies);
  assert.equal(read.headers.get("Cache-Control"), "private, no-store");
  const view = await read.json();
  assert.deepEqual(view, { date: currentDate, booking: { dates: [choice], expectedAppointmentId: appointmentId, snapshot: view.booking.snapshot } });
  const reply = await call(accountPost, "account", cookies, command(view.booking));
  assert.equal(reply.status, 200);
  assert.deepEqual(await reply.json(), { date: choice });
  assert.equal(writes, 1);
});

test("verified guests can first book only from the Store-approved pin and recover through an exact stable replay", async (t) => {
  const { account, guest } = setup(t);
  let appointment;
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    assert.equal(headers.get("X-Guest-Access"), guestToken);
    assert.equal(headers.get("Authorization"), null);
    if (url === `${base}/orders/${orderId}`) return order();
    if (url.endsWith("/invoice")) return invoice();
    if (url.endsWith("/handover")) return handover({ deliveryAppointment: appointment, deliveryChange: { status: "APPROVED" }, deliveryAddress: point });
    writes.push(JSON.parse(options.body));
    appointment = replacement;
    if (writes.length === 1) throw new Error("Receipt lost after commit");
    return response(replacement);
  });
  const cookie = `${account}; ${guest}`;
  const { booking } = await (await call(guestGet, "guest", cookie)).json();
  assert.equal(booking.expectedAppointmentId, null);
  assert.equal((await call(guestPost, "guest", cookie, command(booking))).status, 502);
  assert.equal(writes.length, 1);
  const reply = await call(guestPost, "guest", cookie, command(booking));
  assert.deepEqual(await reply.json(), { date: choice });
  assert.deepEqual(writes, [{ date: choice, expectedRedeliveryId: "none", requestId, ...point },
    { date: choice, expectedRedeliveryId: "none", requestId, ...point }]);
});

test("missing payment evidence, stale pin, foreign origin, redelivery and active handover never write", async (t) => {
  const { account, guest } = setup(t);
  let progress = {};
  let financial = {};
  let selectedOrder = {};
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url === `${base}/orders/${orderId}`) return order(selectedOrder);
    if (url.endsWith("/invoice")) return invoice(financial);
    if (url.endsWith("/handover")) return handover(progress);
    assert.fail("Ineligible delivery reached the write endpoint");
  });
  const { booking } = await (await call(accountGet, "account", account)).json();
  const input = command(booking);
  assert.equal((await call(accountPost, "account", account, input, "https://other.example.test")).status, 403);
  assert.equal((await call(guestPost, "guest", account, input)).status, 401);
  assert.equal((await call(guestPost, "guest", guest, input)).status, 409);
  assert.equal((await call(accountPost, "account", account, { ...input, latitude: 3 })).status, 400);
  progress = { deliveryAppointment: { ...current, latitude: 11 } };
  assert.equal((await call(accountPost, "account", account, input)).status, 409);
  progress = { deliveryAppointment: undefined, deliveryAddress: point };
  assert.equal((await call(accountPost, "account", account, input)).status, 409);
  progress = { redeliveryId: newId };
  assert.equal((await call(accountPost, "account", account, input)).status, 409);
  progress = { sessionId: newId };
  assert.equal((await call(accountPost, "account", account, input)).status, 409);
  progress = {};
  financial = { totalPaidAmount: 3999000 };
  assert.equal((await call(accountPost, "account", account, input)).status, 409);
  financial = {};
  selectedOrder = { nextPayment: { stage: "FULL_PAYMENT", amountDue: 1000, paidAmount: 3999000, orderTotal: 4000000, currency: "VND", canPay: true } };
  assert.equal((await call(accountPost, "account", account, input)).status, 409);
});

test("a normal request is rejected when a redelivery opens after the last handover read", async (t) => {
  const { account } = setup(t);
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === `${base}/orders/${orderId}`) return order();
    if (url.endsWith("/invoice")) return invoice();
    if (url.endsWith("/handover")) return handover();
    assert.equal(url, `${base}/orders/${orderId}/delivery-appointment`);
    if (JSON.parse(options.body).expectedRedeliveryId === "none") return response({ error: `REDELIVERY_CHANGED:${newId}` }, 409);
    return response(replacement);
  });
  const { booking } = await (await call(accountGet, "account", account)).json();
  const reply = await call(accountPost, "account", account, command(booking));
  assert.equal(reply.status, 409);
  assert.match((await reply.json()).error, /booking options changed/i);
});

test("owners can book an eligible free second delivery and cannot reuse its review for another attempt", async (t) => {
  const cookies = setup(t);
  const deliveryId = "cc86fc79-1965-4a15-9e03-b83046ba46f2";
  let redeliveryId = deliveryId;
  let fee = 0;
  let appointment;
  let scope;
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    assert.equal(headers.get("Authorization"), scope === "account" ? "Bearer local-account-bearer" : null);
    assert.equal(headers.get("X-Guest-Access"), scope === "guest" ? guestToken : null);
    if (url === `${base}/orders/${orderId}`) return order();
    if (url.endsWith("/invoice")) return invoice();
    if (url.endsWith("/handover")) return handover({ deliveryAppointment: appointment, deliveryAddress: point,
      redeliveryId, rebookReason: "CUSTOMER_REDELIVERY", redeliveryAmountDue: fee });
    assert.equal(url, `${base}/orders/${orderId}/delivery-appointment`);
    assert.equal(options.method, "PUT");
    assert.deepEqual(JSON.parse(options.body), { date: choice, expectedRedeliveryId: deliveryId, requestId, ...point });
    writes += 1;
    appointment = replacement;
    if (scope === "guest" && writes === 2) throw new Error("Connection dropped after commit");
    return response(replacement);
  });
  for (const [kind, read, save] of [["account", accountGet, accountPost], ["guest", guestGet, guestPost]]) {
    scope = kind;
    appointment = undefined;
    const { booking } = await (await call(read, kind, cookies[kind])).json();
    assert.equal(booking.freeRebook, true);
    assert.equal(booking.expectedAppointmentId, null);
    redeliveryId = newId;
    assert.equal((await call(save, kind, cookies[kind], command(booking))).status, 409);
    redeliveryId = deliveryId;
    fee = 30_000;
    assert.equal((await (await call(read, kind, cookies[kind])).json()).booking, null);
    assert.equal((await call(save, kind, cookies[kind], command(booking))).status, 409);
    fee = 0;
    const saved = await call(save, kind, cookies[kind], command(booking));
    assert.equal(saved.status, kind === "account" ? 200 : 502);
    if (kind === "guest") assert.deepEqual(await (await call(save, kind, cookies[kind], command(booking))).json(), { date: choice });
  }
  assert.equal(writes, 3);
});

test("an unpaid final balance holds a date against the matching checkout address and the Gateway deadline", async (t) => {
  const { account } = setup(t);
  const nextPayment = { stage: "FINAL_P3", amountDue: 2000000, paidAmount: 2000000, orderTotal: 4000000, currency: "VND", canPay: true };
  const deliveryAddressJson = JSON.stringify({ street: "123 Lê Lợi", wardCode: "18700", city: "Ho Chi Minh City" });
  let appointment;
  let placeWard = "18700";
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith(`/orders/${orderId}`)) return order({ productTotal: 4_000_000, nextPayment, deliveryAddressJson });
    if (url.endsWith("/handover")) return handover({ deliveryAppointment: appointment });
    if (url.includes("/delivery-addresses/suggestions?")) {
      assert.equal(new URL(url).searchParams.get("wardCode"), "18700");
      return response({ items: [{ refId: "matched", display: "123 Lê Lợi, Hồ Chí Minh", provinceCode: "12" }] });
    }
    if (url.endsWith("/delivery-addresses/places/matched")) return response({
      display: "123 Lê Lợi, Hồ Chí Minh", provinceCode: "12", inServiceArea: true, wardCode: placeWard, street: "Lê Lợi", houseNumber: "123", ...point,
    });
    assert.equal(url, `${base}/orders/${orderId}/delivery-appointment`);
    assert.equal(options.method, "PUT");
    assert.deepEqual(JSON.parse(options.body), { date: choice, expectedRedeliveryId: "none", requestId, ...point });
    writes += 1;
    appointment = replacement;
    return response(replacement);
  });
  const { booking } = await (await call(accountGet, "account", account)).json();
  assert.equal(booking.holdForPayment, true);
  placeWard = "18701";
  assert.equal((await call(accountPost, "account", account, command(booking))).status, 409);
  assert.equal(writes, 0);
  placeWard = "18700";
  assert.deepEqual(await (await call(accountPost, "account", account, command(booking))).json(), { date: choice, payBy: replacement.paymentDeadlineAt });
  assert.equal((await (await call(accountGet, "account", account)).json()).payBy, replacement.paymentDeadlineAt);
});

test("verified guests can use a no-fee operational rebook and cannot submit it if the fee is introduced", async (t) => {
  const { guest } = setup(t);
  const deliveryId = "cc86fc79-1965-4a15-9e03-b83046ba46f2";
  let free = true;
  let appointment;
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(new Headers(options.headers).get("X-Guest-Access"), guestToken);
    if (url.endsWith(orderId)) return order();
    if (url.endsWith("/invoice")) return invoice();
    if (url.endsWith("/handover")) return handover({ deliveryAppointment: appointment, deliveryAddress: point,
      redeliveryId: deliveryId, ...(free ? { rebookReason: "OPERATIONAL" } : { rebookReason: "CUSTOMER_REDELIVERY", redeliveryAmountDue: 30000 }) });
    assert.deepEqual(JSON.parse(options.body), { date: choice, expectedRedeliveryId: deliveryId, requestId, ...point });
    writes += 1;
    appointment = replacement;
    return response(appointment);
  });
  const { booking } = await (await call(guestGet, "guest", guest)).json();
  assert.equal(booking.freeRebook, true);
  assert.equal(booking.redelivery, undefined);
  free = false;
  assert.equal((await call(guestPost, "guest", guest, command(booking))).status, 409);
  assert.equal(writes, 0);
  free = true;
  assert.deepEqual(await (await call(guestPost, "guest", guest, command(booking))).json(), { date: choice });
  assert.equal(writes, 1);
});

test("owners can only reserve a returned window and the saved window must match", async (t) => {
  const credentials = setup(t);
  let active;
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith(orderId)) return order();
    if (url.endsWith("/invoice")) return invoice();
    if (url.endsWith("/handover")) return handover({ deliveryAppointment: active,
      availableDeliveryWindows: { [currentDate]: ["AM"], [choice]: ["PM"] } });
    writes++;
    assert.equal(JSON.parse(options.body).timeWindow, "PM");
    active = { ...replacement, timeWindow: "PM" };
    return response(active);
  });
  for (const [scope, get, save] of [["account", accountGet, accountPost], ["guest", guestGet, guestPost]]) {
    active = { ...current, timeWindow: "AM" };
    const cookie = credentials[scope];
    const { booking } = await (await call(get, scope, cookie)).json();
    assert.deepEqual(booking.dates, [choice]);
    const input = command(booking);
    assert.equal((await call(save, scope, cookie, input)).status, 409);
    assert.equal((await call(save, scope, cookie, { ...input, timeWindow: "AM" })).status, 409);
    assert.deepEqual(await (await call(save, scope, cookie, { ...input, timeWindow: "PM" })).json(), { date: choice, timeWindow: "PM" });
  }
  assert.equal(writes, 2);
});

test("a paid booking stays editable past its payment deadline, until 16:00 Vietnam time on D-1", async (t) => {
  let now = Date.parse("2026-12-11T15:59:59+07:00");
  const { account } = setup(t, () => now);
  t.mock.method(globalThis, "fetch", async url => {
    if (url.endsWith(orderId)) return order();
    if (url.endsWith("/invoice")) return invoice();
    if (url.endsWith("/handover")) return handover({
      availableDeliveryDates: ["2026-12-11", currentDate, choice, "2027-01-10", "2027-01-11"],
    });
    assert.fail("A stale selection should not be submitted after cutoff");
  });
  const { booking } = await (await call(accountGet, "account", account)).json();
  assert.deepEqual(booking.dates, [choice, "2027-01-10"]);
  now += 1000;
  const locked = await (await call(accountGet, "account", account)).json();
  assert.equal(locked.booking, null);
  assert.equal(locked.scheduleLocked, true);
  assert.equal((await call(accountPost, "account", account, command(booking))).status, 409);
});
