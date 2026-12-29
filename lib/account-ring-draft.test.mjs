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
const originalStone = "ab3be0fb-e9e9-4eb9-b79a-486ff19b96df";
const replacementStone = "bb3be0fb-e9e9-4eb9-b79a-486ff19b96df";
const certifiedOption = "cb3be0fb-e9e9-4eb9-b79a-486ff19b96df";
const certified = "db3be0fb-e9e9-4eb9-b79a-486ff19b96df";
const slotIds = ["d17436fa-8cc9-42b0-b14a-e90a72b9d222", "d17436fa-8cc9-42b0-b14a-e90a72b9d223"];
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
  let stone = originalStone;
  let concurrentGemstoneChange = false;
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = url.slice(base.length);
    assert.equal(new Headers(init.headers).get("Authorization"), path.startsWith("/orders/") ? "Bearer fixture" : null);
    if (path === `/orders/${order}`) return envelope({
      id: order, status: orderStatus, orderNo: "ORD-TEST", createdAt, updatedAt: createdAt,
      items: [{ id: ring, itemNo: 1, currentVersionId: version, versionNo: 2, personalizationPackage: "FINGERPRINT", templateName: "Bar" }],
    });
    if (path === versions) return envelope({ orderId: order, ringItemId: ring, versions: [{
      id: version, versionNo: 2, status, revision, targetSize, personalizationPackage: "FINGERPRINT",
      templateCode: "SIGNET_001_FP", templateVariantId: variantId, templateName: "Bar", materialName: "Gold", createdAt,
      ...(memoryEnabled && { memoryEnabled }),
      gemstones: [{ slotNumber: 1, gemstoneOptionId: stone, optionName: stone === originalStone ? "Ruby" : "Sapphire" },
        { slotNumber: 2, gemstoneOptionId: certifiedOption, optionName: "Diamond", certifiedGemstoneId: certified }],
    }] });
    if (path.startsWith("/catalog/templates?")) return envelope([
      { id: templateId, templateCode: "SIGNET_001_FP", name: "Bar", description: "", status: "ACTIVE" },
    ]);
    if (path === `/catalog/templates/${templateId}/configuration-options`) return envelope({
      templateId, allowedPersonalizationPackages: ["FINGERPRINT"],
      gemstoneSlots: slotIds.map((id, index) => ({
        id, ringTemplateId: templateId, slotNumber: index + 1, slotType: "CENTER_STONE", isRequired: index === 0,
      })),
      variantSlotOptions: slotIds.map((slotId, index) => ({ templateVariantId: variantId, slotId, slotNumber: index + 1,
        gemstoneOptionIds: [originalStone, replacementStone, certifiedOption] })),
      gemstoneOptions: [{ id: originalStone, name: "Ruby", status: "ACTIVE", isCertified: false },
        { id: replacementStone, name: "Sapphire", status: "ACTIVE", isCertified: false },
        { id: certifiedOption, name: "Diamond", status: "ACTIVE", isCertified: true }],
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
    if (concurrentGemstoneChange) {
      concurrentGemstoneChange = false;
      stone = replacementStone;
      revision = "fedcba9876543210";
      return Response.json({ message: `VERSION_CONTENT_CHANGED:${revision}` }, { status: 409 });
    }
    targetSize = body.targetSize ?? targetSize;
    memoryEnabled = body.memoryEnabled ?? memoryEnabled;
    if (body.gemstoneSelections) stone = body.gemstoneSelections[0].gemstoneOptionId;
    revision = (BigInt(revision) + 1n).toString().padStart(16, "0");
    return envelope({ ringItemId: ring, versionId: version, versionNo: 2, status, targetSize, revision });
  });

  const get = () => GET(new Request(`${endpoint}?${new URLSearchParams(selection)}`, { headers: { Cookie } }));
  const patch = (body, from = origin) => PATCH(new Request(endpoint, { method: "PATCH",
    headers: { Origin: from, Cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ ...selection, revision, ...body }),
  }));
  assert.deepEqual(await (await get()).json(), { version, revision, targetSize: 12, memoryEnabled: false, sizeRange: { min: 10, max: 14 },
    gemstoneSlots: [{ slotNumber: 1, gemstoneOptionId: originalStone, optionName: "Ruby", options: [{ id: replacementStone, name: "Sapphire" }] }] });
  assert.equal((await patch({ targetSize: 13 }, "https://other.example.test")).status, 403);
  assert.equal((await patch({ targetSize: 15 })).status, 422);
  const stale = await patch({ targetSize: 13, revision: "ffffffffffffffff" });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).code, "VERSION_CONTENT_CHANGED");
  assert.equal((await patch({ memoryEnabled: true, gemstoneSelections: [] })).status, 400);
  assert.equal(writes.length, 0);
  assert.deepEqual(await (await patch({ targetSize: 13.5, memoryEnabled: true })).json(), { state: "saved" });
  assert.equal(writes.length, 1);
  assert.equal((await (await get()).json()).targetSize, 13.5);
  assert.equal((await patch({ gemstoneSelections: [{ slotNumber: 2, gemstoneOptionId: replacementStone }] })).status, 422);
  assert.equal((await patch({ gemstoneSelections: [{ slotNumber: 1, gemstoneOptionId: certifiedOption }] })).status, 422);
  assert.equal(writes.length, 1);
  assert.deepEqual(await (await patch({ gemstoneSelections: [{ slotNumber: 1, gemstoneOptionId: replacementStone }] })).json(), { state: "saved" });
  assert.deepEqual(writes[1].gemstoneSelections, [{ slotNumber: 1, gemstoneOptionId: replacementStone }]);
  assert.equal((await (await get()).json()).gemstoneSlots[0].gemstoneOptionId, replacementStone);
  concurrentGemstoneChange = true;
  const conflict = await patch({ gemstoneSelections: [{ slotNumber: 1, gemstoneOptionId: originalStone }] });
  assert.equal(conflict.status, 409);
  assert.equal((await conflict.json()).code, "VERSION_CONTENT_CHANGED");
  assert.equal((await (await get()).json()).revision, revision);
  assert.equal((await (await get()).json()).gemstoneSlots[0].gemstoneOptionId, replacementStone);
  status = "SUBMITTED";
  assert.equal((await patch({ memoryEnabled: false })).status, 409);
  status = "DRAFT";
  orderStatus = "AWAITING_FINAL_CONFIRMATION";
  assert.equal((await patch({ memoryEnabled: false })).status, 409);
  assert.equal(writes.length, 3);
});
