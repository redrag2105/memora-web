import assert from "node:assert/strict";
import test from "node:test";
import * as route from "../app/api/account/orders/cancel/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";

const origin = "https://shop.example.test";
const base = "https://api.example.test/api/v1";
const secret = Buffer.alloc(32, 39);
const id = (n) => `ac000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const orderId = id(1);
const orderPath = `/orders/${orderId}`;
const paymentsPath = `${orderPath}/payments`;
const cancelPath = `${orderPath}/cancel`;
const time = "2026-12-07T10:00:00.000Z";
const updatedAt = "2026-12-07T10:05:00.000Z";
const ring = { id: id(2), itemNo: 1, templateName: "Roseraie", currentVersionId: id(3), versionNo: 1, personalizationPackage: "NONE" };
const order = { id: orderId, orderNo: "ORD-FIXTURE", status: "AWAITING_P1", fulfillmentMode: "PICKUP",
  createdAt: time, updatedAt, items: [ring], recipientEmail: "private@example.test" };
const payment = { id: id(4), orderId, paymentStage: "FULL_PAYMENT", transactionType: "PAYMENT", amount: 200_000,
  currency: "VND", status: "PENDING", requestedAt: time };
const envelope = (data) => Response.json({ statusCode: 200, data });

function fixture(t) {
  const vars = { MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"),
    MEMORA_GUEST_ORDERS: "true" };
  const previous = Object.fromEntries(Object.keys(vars).map((key) => [key, process.env[key]]));
  Object.assign(process.env, vars);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const cookie = (accessToken = "fixture-access") => `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken, accessExpiresAt: Date.now() + 60_000, expiresAt: Date.now() + 90_000,
    cookies: [{ name: "refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret)}`;
  const f = { order, payments: [], calls: [], writes: [], write: undefined, guest: false, authentication: [] };
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    assert.equal(url.origin, "https://api.example.test");
    const headers = new Headers(init.headers);
    if (f.guest) {
      assert.equal(headers.get("Authorization"), null);
      assert.equal(headers.get("X-Guest-Session"), null);
      assert.match(headers.get("X-Guest-Access"), /^ga_/);
    } else {
      assert.match(headers.get("Authorization"), /^Bearer fixture-/);
      assert.equal(headers.get("X-Guest-Access"), null);
    }
    f.authentication.push(headers.get("X-Guest-Access"));
    assert.equal(headers.get("Cookie"), null);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    const path = url.pathname.replace("/api/v1", "");
    f.calls.push(`${init.method ?? "GET"} ${path}`);
    if (path === orderPath) return envelope(f.order);
    if (path === paymentsPath) return envelope({ orderId, currency: "VND", payments: f.payments });
    if (path === cancelPath) {
      f.writes.push(JSON.parse(init.body));
      if (f.write) return f.write();
      f.order = { ...f.order, status: "CANCELLED" };
      return envelope({ orderId, status: "CANCELLED", cancelledAt: updatedAt, cancellationReason: "private" });
    }
    assert.fail(`Unexpected upstream path ${path}`);
  });
  const path = `${origin}/api/account/orders/cancel`;
  return { f, cookie,
    read: () => route.GET(new Request(`${path}?order=${orderId}`, { headers: { Cookie: cookie() } })),
    submit: (body, headers = {}) => route.POST(new Request(path, { method: "POST",
      headers: { Cookie: cookie(), Origin: origin, "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) })),
  };
}

test("direct cancellation verifies the presented All-NONE pre-production order and confirms the exact observed status", async (t) => {
  const { f, read, submit } = fixture(t);
  const review = await read();
  assert.equal(review.headers.get("cache-control"), "private, no-store");
  const { review: snapshot } = await review.json();
  assert.match(snapshot, /^[a-f0-9]{64}$/);
  assert.deepEqual(f.calls.splice(0), [`GET ${orderPath}`, `GET ${paymentsPath}`]);
  const result = await submit({ orderId, snapshot, confirmed: true });
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { orderId, status: "CANCELLED" });
  assert.deepEqual(f.writes, [{}]);
  assert.deepEqual(f.calls, [`GET ${orderPath}`, `GET ${paymentsPath}`, `POST ${cancelPath}`, `GET ${orderPath}`]);
});

test("direct cancellation does not write for foreign origin, another session, an unapproved stage or a new payment", async (t) => {
  const { f, read, submit, cookie } = fixture(t);
  const { review: snapshot } = await (await read()).json();
  const body = { orderId, snapshot, confirmed: true };
  assert.equal((await submit(body, { Origin: "https://foreign.example" })).status, 403);
  assert.equal((await submit(body, { Cookie: "" })).status, 401);
  assert.equal((await submit({ ...body, confirmed: false })).status, 400);
  assert.equal((await submit(body, { Cookie: cookie("fixture-other") })).status, 409);
  for (const value of [{ ...order, id: id(7) }, { ...order, status: "PRODUCTION_AUTHORIZED" },
    { ...order, items: [{ ...ring, currentVersionId: id(9) }] }, { ...order, items: [{ ...ring, personalizationPackage: "FINGERPRINT" }] }]) {
    f.order = value;
    assert.equal((await submit(body)).status, 409);
  }
  f.order = order;
  for (const status of ["PENDING", "SUCCEEDED"]) {
    f.payments = [{ ...payment, status }];
    assert.equal((await submit(body)).status, 409);
  }
  assert.deepEqual(f.writes, []);
});

test("interrupted direct cancellation is read once without replay and stays uncertain until the exact order is cancelled", async (t) => {
  const { f, read, submit } = fixture(t);
  const { review: snapshot } = await (await read()).json();
  const body = { orderId, snapshot, confirmed: true };
  f.write = () => { throw new Error("Connection interrupted"); };
  assert.equal((await submit(body)).status, 502);
  f.write = () => { f.order = { ...order, status: "CANCELLED" }; throw new Error("Connection interrupted"); };
  assert.deepEqual(await (await submit(body)).json(), { orderId, status: "CANCELLED" });
  assert.equal(f.writes.length, 2);
  assert.equal((await submit(body)).status, 409);
  assert.equal(f.writes.length, 2);
});

test("a contradictory cancellation receipt cannot verify a successful outcome", async (t) => {
  const { f, read, submit } = fixture(t);
  const { review: snapshot } = await (await read()).json();
  f.write = () => {
    f.order = { ...order, status: "CANCELLED" };
    return envelope({ orderId: id(7), status: "CANCELLED" });
  };
  const result = await submit({ orderId, snapshot, confirmed: true });
  assert.equal(result.status, 502);
  assert.equal(f.writes.length, 1);
});

test("verified Guest Orders can cancel only within the exact access session and never use bearer or Cart credentials", async (t) => {
  const { f, cookie } = fixture(t);
  f.guest = true;
  const guestRoute = await import("../app/api/guest/orders/cancel/route.ts");
  const credential = "ga_" + "z".repeat(43);
  const guest = (value, identityId = id(8)) => guestOrderCookie({
    kind: "access", credential: value, identityId, expiresAt: Date.now() + 90_000,
  }, secret, true).split(";")[0];
  const path = `${origin}/api/guest/orders/cancel`;
  const headers = { Authorization: "Bearer injected", "X-Guest-Session": "guest-cart-only", "X-Guest-Access": "injected" };
  const read = (session) => guestRoute.GET(new Request(`${path}?order=${orderId}`, { headers: { ...headers, Cookie: session } }));
  const submit = (snapshot, session, from = origin) => guestRoute.POST(new Request(path, { method: "POST",
    headers: { ...headers, Cookie: session, Origin: from, "Content-Type": "application/json" },
    body: JSON.stringify({ orderId, snapshot, confirmed: true }),
  }));
  assert.equal((await read(cookie())).status, 401);
  assert.equal((await read(guest(credential, null))).status, 401);
  assert.equal(f.calls.length, 0);
  const verified = `${guest(credential)}; ${cookie()}`;
  const { review } = await (await read(verified)).json();
  assert.match(review, /^[a-f0-9]{64}$/);
  assert.equal((await submit(review, verified, "https://foreign.example")).status, 403);
  assert.equal((await submit(review, guest("ga_" + "a".repeat(43)))).status, 409);
  assert.equal((await submit(review, guest(credential, id(6)))).status, 409);
  assert.equal(f.writes.length, 0);
  assert.deepEqual(await (await submit(review, verified)).json(), { orderId, status: "CANCELLED" });
  assert.deepEqual(f.writes, [{}]);
  assert.ok(f.authentication.slice(-4).every((value) => value === credential));
});

test("a signed-in personalized order can be cancelled before the first deposit only", async (t) => {
  const { f, read, submit } = fixture(t);
  const unpaid = { ...order, status: "AWAITING_P1", items: [
    { ...ring, personalizationPackage: "SOUNDWAVE" },
    { ...ring, id: id(12), currentVersionId: id(13), itemNo: 2 },
  ] };
  f.order = { ...unpaid, items: [ring], status: "PENDING_FINAL_QUOTE" };
  assert.deepEqual(await (await read()).json(), { review: null });
  f.order = unpaid;
  const { review: snapshot } = await (await read()).json();
  assert.match(snapshot, /^[a-f0-9]{64}$/);
  const request = { orderId, snapshot, confirmed: true };
  f.payments = [{ ...payment, paymentStage: "DEPOSIT_P1" }];
  assert.equal((await submit(request)).status, 409);
  f.payments = [{ ...f.payments[0], status: "SUCCEEDED" }];
  assert.equal((await submit(request)).status, 409);
  f.payments = [];
  f.order = { ...unpaid, status: "DESIGN_IN_PROGRESS" };
  assert.equal((await submit(request)).status, 409);
  f.order = unpaid;
  assert.deepEqual(f.writes, []);
  assert.deepEqual(await (await submit(request)).json(), { orderId, status: "CANCELLED" });
  assert.deepEqual(f.writes, [{}]);
});
