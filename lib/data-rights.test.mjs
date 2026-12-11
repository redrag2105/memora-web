import assert from "node:assert/strict";
import test from "node:test";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestOrderCookie } from "../server/guest/order-session.ts";
import { POST as accountSubmit } from "../app/api/account/privacy-requests/route.ts";
import { POST as guestSubmit } from "../app/api/guest/orders/privacy-requests/route.ts";

const base = "http://127.0.0.1:4010/api/v1";
const origin = "https://web.example";
const key = "b6".repeat(32);
const secret = Buffer.from(key, "hex");
const requestId = "14779ba9-577f-4e24-be74-1f1fb5374726";
const identityId = "3a102aad-0548-45d1-a294-41b7a9819d22";
const credential = "ga_" + "v".repeat(43);
const input = { requestId, requestType: "EXPORT_DATA" };
const receipt = { caseId: requestId, requestType: "EXPORT_DATA", requestNo: `PR-${requestId}` };
const response = (data) => Response.json({ statusCode: 201, data }, { status: 201 });

function setup(t) {
  const values = { MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_SESSION_SECRET: key, MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_GUEST_ORDERS: "true" };
  const previous = Object.fromEntries(Object.keys(values).map((name) => [name, process.env[name]]));
  Object.assign(process.env, values);
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  });
  const expiresAt = Date.now() + 300_000;
  const account = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({ accessToken: "fixture-account", accessExpiresAt: expiresAt,
    expiresAt, cookies: [{ name: "refresh", value: "fixture", path: "/api/v1/auth", httpOnly: true }] }, secret)}`;
  const guest = guestOrderCookie({ kind: "access", expiresAt, credential, identityId }, secret, true).split(";")[0];
  return (audience, body = input, cookie = audience === "account" ? account : guest, from = origin) => {
    const target = audience === "account" ? "/api/account/privacy-requests" : "/api/guest/orders/privacy-requests";
    const submit = audience === "account" ? accountSubmit : guestSubmit;
    return submit(new Request(origin + target, { method: "POST", body: JSON.stringify(body),
      headers: { Origin: from, Cookie: cookie, "Content-Type": "application/json", "X-Guest-Access": "browser-header" } }));
  };
}

test("privacy request binds the session and submits only fields from the reviewed customer request", async (t) => {
  const submit = setup(t);
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, `${base}/data-rights/requests`);
    assert.equal(init.redirect, "error");
    assert.equal(init.credentials, "omit");
    const headers = new Headers(init.headers);
    calls.push({ token: headers.get("Authorization"), guest: headers.get("X-Guest-Access"), body: JSON.parse(init.body) });
    return response({ ...receipt, requesterCustomerIdentityId: identityId });
  });
  for (const audience of ["account", "guest"]) {
    const result = await submit(audience);
    assert.equal(result.status, 201);
    assert.match(result.headers.get("Cache-Control"), /no-store/);
    assert.deepEqual(await result.json(), { requestNo: receipt.requestNo });
  }
  assert.deepEqual(calls, [{ token: "Bearer fixture-account", guest: null, body: input }, { token: null, guest: credential, body: input }]);
});

test("privacy request rejects missing verification, unsafe origin and extra identity fields", async (t) => {
  const submit = setup(t);
  t.mock.method(globalThis, "fetch", () => assert.fail("must not submit"));
  assert.equal((await submit("guest", input, "")).status, 401);
  assert.equal((await submit("account", { ...input, customerIdentityId: identityId })).status, 400);
  assert.equal((await submit("account", input, undefined, "https://different.example")).status, 403);
});

test("privacy request does not report a mismatched receipt and retries the same request ID", async (t) => {
  const submit = setup(t);
  const calls = [];
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    calls.push(JSON.parse(init.body));
    return response(calls.length === 1 ? { ...receipt, caseId: identityId } : receipt);
  });
  assert.equal((await submit("account")).status, 502);
  assert.equal((await submit("account")).status, 201);
  assert.deepEqual(calls, [input, input]);
});
