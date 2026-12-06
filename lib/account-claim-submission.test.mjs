import assert from "node:assert/strict";
import test from "node:test";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const base = "http://127.0.0.1:4010/api/v1";
const origin = "https://web.example";
const secret = "f4".repeat(32);
const orderId = "e0eab76b-ccdd-4e91-bfa4-531535ddc590";
const ringItemId = "3a102aad-0548-45d1-a294-41b7a9819d22";
const versionId = "8a7421ce-53e8-4e95-a54b-ff740188e636";
const requestId = "14779ba9-577f-4e24-be74-1f1fb5374726";
const otherId = "c6826483-d1bb-4815-b7e1-e8eec840b0a9";
const at = "2026-12-02T15:25:00.000Z";
const sent = { orderId, ringItemId, versionId, requestId, claimType: "WARRANTY", issueCategory: "Loose setting",
  description: "The center stone moves when touched.", requestedResolution: "Inspect the setting" };
const receipt = { claimId: requestId, claimNo: `CLM-${requestId.toUpperCase()}`, status: "DECISION_PENDING", submittedAt: at };
const order = { id: orderId, orderNo: "ORDER-01", status: "COMPLETED", createdAt: at, updatedAt: at,
  fulfillmentMode: "PICKUP", items: [{ id: ringItemId, itemNo: 1, templateName: "Bar ring", currentVersionId: versionId, versionNo: 1 }] };
const envelope = (data, status = 200) => Response.json({ statusCode: status, data }, { status });

async function setup(t) {
  const values = { MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_SESSION_SECRET: secret, MEMORA_ACCOUNT_ORIGIN: origin };
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  Object.assign(process.env, values);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
  const expiry = Date.now() + 300_000;
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({ accessToken: "fixture-account", accessExpiresAt: expiry, expiresAt: expiry,
    cookies: [{ name: "refresh", value: "test", path: "/api/v1/auth", httpOnly: true }] }, Buffer.from(secret, "hex"))}`;
  const calls = [];
  const overrides = new Map();
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.ok(url.startsWith(base));
    assert.deepEqual([...new Headers(init.headers).entries()].filter(([name]) => name !== "content-type"),
      [["accept", "application/json"], ["authorization", "Bearer fixture-account"]]);
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "error");
    const path = url.slice(base.length);
    const body = init.body && JSON.parse(init.body);
    calls.push({ path, method: init.method, body });
    if (overrides.has(path)) return overrides.get(path)(body);
    if (path === `/orders/${orderId}`) return envelope(order);
    if (path === "/claims") return envelope({ ...receipt, eligibility: { private: "do not return" } }, 201);
    assert.fail(`Unexpected upstream request ${path}`);
  });
  const { POST } = await import("../app/api/account/claims/submit/route.ts");
  return { calls, overrides, submit(input, { from = origin, accountCookie = cookie } = {}) {
    return POST(new Request(`${origin}/api/account/claims/submit`, { method: "POST", headers: {
      Cookie: accountCookie, Origin: from, "Content-Type": "application/json", Authorization: "Bearer browser-value",
    }, body: JSON.stringify(input) }));
  } };
}

test("an exact owned completed ring submits through the released claim route and projects its matching receipt", async (t) => {
  const { submit, calls, overrides } = await setup(t);
  for (const mode of ["PICKUP", "DELIVERY"]) {
    overrides.set(`/orders/${orderId}`, () => envelope({ ...order, fulfillmentMode: mode }));
    const response = await submit(sent);
    assert.equal(response.status, 201);
    assert.match(response.headers.get("Cache-Control"), /no-store/);
    assert.deepEqual(await response.json(), receipt);
    const body = { ...sent };
    delete body.versionId;
    assert.deepEqual(calls.splice(0), [{ path: `/orders/${orderId}`, method: "GET", body: undefined }, { path: "/claims", method: "POST", body }]);
  }
});

test("claim creation rejects injected, unowned, not completed, and stale ring requests before mutation", async (t) => {
  const { submit, calls, overrides } = await setup(t);
  assert.equal((await submit(sent, { accountCookie: "guest=fixture" })).status, 401);
  assert.equal((await submit(sent, { from: "https://elsewhere.example" })).status, 403);
  assert.equal((await submit({ ...sent, userId: otherId })).status, 400);
  assert.equal(calls.length, 0);
  assert.equal((await submit({ ...sent, ringItemId: otherId })).status, 404);
  assert.equal((await submit({ ...sent, versionId: otherId })).status, 409);
  overrides.set(`/orders/${orderId}`, () => envelope({ ...order, id: otherId }));
  assert.equal((await submit(sent)).status, 404);
  overrides.set(`/orders/${orderId}`, () => envelope({ ...order, status: "READY_FOR_HANDOVER" }));
  assert.equal((await submit(sent)).status, 409);
  assert.ok(calls.every(({ method }) => method === "GET"));
});

test("unconfirmed submit keeps the same immutable request for a user retry and does not disclose mismatched receipts", async (t) => {
  const { submit, calls, overrides } = await setup(t);
  overrides.set("/claims", () => envelope({ ...receipt, claimId: otherId }, 201));
  const first = await submit(sent);
  assert.equal(first.status, 502);
  assert.doesNotMatch(await first.text(), new RegExp(otherId));
  overrides.set("/claims", () => envelope(receipt, 201));
  assert.deepEqual(await (await submit(sent)).json(), receipt);
  const writes = calls.filter(({ method }) => method === "POST");
  assert.equal(writes.length, 2);
  assert.deepEqual(writes[0], writes[1]);
});

test("a backend handover or open-claim conflict cannot appear as a successful submission", async (t) => {
  const { submit, overrides } = await setup(t);
  for (const message of ["ORDER_NOT_HANDED_OVER", `OPEN_CLAIM_EXISTS:${otherId}`]) {
    overrides.set("/claims", () => Response.json({ message }, { status: 409 }));
    const response = await submit(sent);
    assert.equal(response.status, 409);
    const failure = await response.json();
    assert.equal(failure.claimId, undefined);
    assert.doesNotMatch(failure.error, new RegExp(otherId));
  }
});
