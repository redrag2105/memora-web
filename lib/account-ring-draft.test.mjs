import assert from "node:assert/strict";
import test from "node:test";
import { GET, PATCH } from "../app/api/account/orders/ring-draft/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const origin = "https://customer.example.test";
const base = "https://gateway.example.test/api/v1";
const order = "e91c21b6-c88c-4938-a043-53a46280829e";
const ring = "ac4040f1-e658-4ce8-a48e-432b67044eb2";
const version = "986f32a9-9fd5-46e3-aa4d-9a83119f7127";
const templateId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const variantId = "fa3be0fb-e9e9-4eb9-b79a-486ff19b96df";
const materialId = "582e1467-1861-49f1-aba2-55491cacebce";
const createdAt = "2026-12-08T09:00:00.000Z";
const endpoint = `${origin}/api/account/orders/ring-draft`;
const versions = `/orders/${order}/items/${ring}/versions`;
const selection = { order, ring, version };
const envelope = (data) => Response.json({ statusCode: 200, data });

test("edit the owned DRAFT with its exact resize range and revision, then confirm the BE readback", async (t) => {
  const secret = Buffer.alloc(32, 18);
  const env = { MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex") };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const expiry = Date.now() + 60000;
  const Cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({ accessToken: "fixture", accessExpiresAt: expiry,
    expiresAt: expiry, cookies: [{ name: "refresh", value: "fixture", path: "/api/v1/auth", httpOnly: true }] }, secret)}`;
  let status = "DRAFT";
  let orderStatus = "DESIGN_IN_PROGRESS";
  let revision = "0000000000000001";
  let targetSize = 12;
  let memoryEnabled = false;
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = url.slice(base.length);
    assert.equal(new Headers(init.headers).get("Authorization"), path.startsWith("/orders/") ? "Bearer fixture" : null);
    if (path === `/orders/${order}`) return envelope({
      id: order, status: orderStatus, orderNo: "ORD-TEST", createdAt, updatedAt: createdAt,
      items: [{ id: ring, itemNo: 1, currentVersionId: version, versionNo: 2, personalizationPackage: "SOUNDWAVE", templateName: "Bar" }],
    });
    if (path === versions) return envelope({ orderId: order, ringItemId: ring, versions: [{
      id: version, versionNo: 2, status, revision, targetSize, personalizationPackage: "SOUNDWAVE",
      templateCode: "BAR_001_SW", templateVariantId: variantId, templateName: "Bar", materialName: "Gold", createdAt,
      ...(memoryEnabled && { memoryEnabled }),
    }] });
    if (path.startsWith("/catalog/templates?")) return envelope([
      { id: templateId, templateCode: "BAR_001_SW", name: "Bar", description: "", status: "ACTIVE" },
    ]);
    if (path === `/catalog/templates/${templateId}/configuration-options`) return envelope({
      templateId, allowedPersonalizationPackages: ["SOUNDWAVE"], gemstoneSlots: [],
      availableVariants: [{ id: variantId, ringTemplateId: templateId, materialId, standardSize: 12, status: "ACTIVE" }],
      availableMaterials: [{ id: materialId, name: "Gold", status: "ACTIVE", materialCode: "YG18K" }],
    });
    if (path === `/catalog/resize-policies?templateId=${templateId}`) return envelope([
      { templateId, templateVariantId: variantId, standardSize: 12, minSize: 10, maxSize: 14 },
    ]);
    assert.equal(path, `${versions}/current`);
    assert.equal(init.method, "PATCH");
    const body = JSON.parse(init.body);
    writes.push(body);
    assert.equal(body.expectedVersionId, version);
    assert.equal(body.expectedRevision, revision);
    targetSize = body.targetSize ?? targetSize;
    memoryEnabled = body.memoryEnabled ?? memoryEnabled;
    revision = "0000000000000002";
    return envelope({ ringItemId: ring, versionId: version, versionNo: 2, status, targetSize, revision });
  });

  const get = () => GET(new Request(`${endpoint}?${new URLSearchParams(selection)}`, { headers: { Cookie } }));
  const patch = (body, from = origin) => PATCH(new Request(endpoint, { method: "PATCH",
    headers: { Origin: from, Cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ ...selection, revision, ...body }),
  }));
  assert.deepEqual(await (await get()).json(), { version, revision, targetSize: 12, memoryEnabled: false, sizeRange: { min: 10, max: 14 } });
  assert.equal((await patch({ targetSize: 13 }, "https://other.example.test")).status, 403);
  assert.equal((await patch({ targetSize: 15 })).status, 422);
  assert.equal((await patch({ targetSize: 13, revision: "ffffffffffffffff" })).status, 409);
  assert.equal((await patch({ memoryEnabled: true, gemstoneSelections: [] })).status, 400);
  assert.equal(writes.length, 0);
  assert.deepEqual(await (await patch({ targetSize: 13.5, memoryEnabled: true })).json(), { state: "saved" });
  assert.equal(writes.length, 1);
  assert.equal((await (await get()).json()).targetSize, 13.5);
  status = "SUBMITTED";
  assert.equal((await patch({ memoryEnabled: false })).status, 409);
  status = "DRAFT";
  orderStatus = "AWAITING_FINAL_CONFIRMATION";
  assert.equal((await patch({ memoryEnabled: false })).status, 409);
  assert.equal(writes.length, 1);
});
