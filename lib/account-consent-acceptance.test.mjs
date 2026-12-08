import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST } from "../app/api/account/orders/consent/accept/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { findConsentText } from "./personalization-policy-content.ts";

const base = "http://127.0.0.1:4010/api/v1";
const origin = "http://localhost:5174";
const route = origin + "/api/account/orders/consent/accept";
const secret = "a4".repeat(32);
const orderId = "986f32a9-9fd5-46e3-aa4d-9a83119f7127";
const ringOne = "891565ba-d043-4f6a-b45c-9f8ea6e1ced0";
const ringTwo = "4b7f41e6-1960-4abb-abea-8e8fe3d46425";
const versionId = "e6594127-9b39-4132-884d-f04de910259e";
const receiptId = "21820709-5e83-4063-b303-ae14ad519e6e";
const now = "2026-12-06T03:00:00.000Z";
const path = `/orders/${orderId}`;
const first = { id: ringOne, itemNo: 1, templateName: "Aurelia", versionNo: 1, currentVersionId: versionId, personalizationPackage: "SOUNDWAVE" };
const second = { ...first, id: ringTwo, itemNo: 2 };
const envelope = (data) => Response.json({ statusCode: 200, data });

test("acceptance binds approved policy, paid deposit and exact shared or separate ring groups", async (t) => {
  const settings = {
    MEMORA_ACCOUNT_API_BASE_URL: base,
    MEMORA_ACCOUNT_SESSION_SECRET: secret,
    MEMORA_ACCOUNT_ORIGIN: origin,
  };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => Object.entries(previous).forEach(([key, value]) => {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }));
  const expiresAt = Date.now() + 300_000;
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "fixture-account-access", accessExpiresAt: expiresAt, expiresAt,
    cookies: [{ name: "upstream_refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, Buffer.from(secret, "hex"))}`;
  let policy = "v1";
  let mode = "SHARED";
  let paid = false;
  let items = [first, second];
  const records = [];
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(new Headers(options.headers).get("Authorization"), "Bearer fixture-account-access");
    assert.equal(new Headers(options.headers).get("Cookie"), null);
    switch (url.slice(base.length)) {
      case path: return envelope({ id: orderId, orderNo: "ORD-FIXTURE", status: "DESIGN_IN_PROGRESS",
        createdAt: now, updatedAt: now, sourcePlanMode: mode, items });
      case `${path}/payments`: return envelope(paid ? [{ id: receiptId, orderId, paymentStage: "DEPOSIT_P1", transactionType: "PAYMENT",
        amount: 100_000, currency: "VND", status: "SUCCEEDED", requestedAt: now, completedAt: now }] : []);
      case "/personalization/policies/current": return envelope({ consentPolicyVersion: policy, privacyNoticeVersion: policy });
      case `${path}/consents`: {
        if (options.method !== "POST") return envelope({ items: records });
        const body = JSON.parse(options.body);
        writes.push(body);
        records.push({ ...body, consentId: receiptId, orderId, status: "ACCEPTED", acceptedAt: now, revokedAt: null });
        throw new Error("The write succeeded before its response was lost");
      }
      default: throw new Error(`Unexpected path ${url}`);
    }
  });
  const get = () => GET(new Request(`${route}?order=${orderId}`, { headers: { Cookie: cookie } }));
  const post = (proof, acknowledged = true) => POST(new Request(route, { method: "POST",
    headers: { Cookie: cookie, Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ orderId, proof, acknowledged }) }));

  assert.deepEqual(await (await get()).json(), { state: "not-applicable" });
  paid = true;
  const { options: [shared] } = await (await get()).json();
  assert.deepEqual(shared.ringNumbers, [1, 2]);
  assert.deepEqual(shared.content, findConsentText("v1", "SOUNDWAVE_PROCESSING"));
  assert.equal((await post(shared.proof, false)).status, 400);
  policy = "v2";
  assert.deepEqual(await (await get()).json(), { state: "unavailable" });
  assert.equal((await post(shared.proof)).status, 409);
  policy = "v1";
  mode = "SEPARATE";
  assert.equal((await post(shared.proof)).status, 409);
  assert.deepEqual((await (await get()).json()).options.map(({ ringNumbers }) => ringNumbers), [[1], [2]]);
  mode = "N/A";
  items = [first, { ...second, personalizationPackage: "FINGERPRINT" }];
  assert.deepEqual((await (await get()).json()).options.map(({ consentType, ringNumbers, content }) => [consentType, ringNumbers, content.title]),
    [["SOUNDWAVE_PROCESSING", [1], findConsentText("v1", "SOUNDWAVE_PROCESSING").title],
      ["FINGERPRINT_PROCESSING", [2], findConsentText("v1", "FINGERPRINT_PROCESSING").title]]);
  assert.deepEqual(writes, []);

  mode = "SHARED";
  items = [first, second];
  assert.deepEqual(await (await post(shared.proof)).json(), { state: "accepted" });
  assert.deepEqual(await (await post(shared.proof)).json(), { state: "accepted" });
  assert.deepEqual(await (await get()).json(), { state: "complete" });
  assert.deepEqual(writes, [{ consentType: "SOUNDWAVE_PROCESSING", policyVersion: "v1", ringItemIds: [ringOne, ringTwo] }]);
});
