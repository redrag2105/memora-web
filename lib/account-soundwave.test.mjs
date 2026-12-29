import assert from "node:assert/strict";
import test from "node:test";
import { getSoundwaveStorageOrigin } from "../server/account/soundwave.ts";
import { GET } from "../app/api/account/orders/fingerprint-ring/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const id = "986f32a9-9fd5-46e3-aa4d-9a83119f7127";
const accountId = "de273701-a790-4507-9da0-99e5f654e495";
const ringId = "4b7f41e6-1960-4abb-abea-8e8fe3d46425";
const versionId = "406f16a9-cc99-4ac8-864e-5cdefa5808c8";
const time = "2026-12-03T03:00:00.000Z";
const success = (data) => ({ statusCode: 200, data });
const ring = { id: ringId, itemNo: 1, currentVersionId: versionId, versionNo: 1, personalizationPackage: "FINGERPRINT", templateName: "Aurelia" };
const order = { id, orderNo: "FIXTURE", status: "DESIGN_IN_PROGRESS", createdAt: time, updatedAt: time, items: [ring] };
const secondId = "92804809-cad1-462a-9e3d-2f61eb7160cd";
const secondVersionId = "9ef793ee-ec83-4ced-8181-ee3f46c017c8";

test("private playback only accepts a valid storage origin", () => {
  const storageSettings = {
    MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN: "https://uploads.example.test",
  };
  assert.equal(getSoundwaveStorageOrigin({ ...storageSettings, NODE_ENV: "production" }), "https://uploads.example.test");
  assert.equal(getSoundwaveStorageOrigin({
    ...storageSettings, NODE_ENV: "production", MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN: "http://127.0.0.1:4011",
  }), null);
});

test("the fingerprint preview only loads the owned current fingerprint ring", async (t) => {
  const secret = "cd".repeat(32);
  const app = "https://shop.example.test";
  const settings = {
    MEMORA_ACCOUNT_API_BASE_URL: "http://127.0.0.1:4010/api/v1", MEMORA_ACCOUNT_SESSION_SECRET: secret,
    MEMORA_ACCOUNT_ORIGIN: app, MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN: "https://storage.example.test",
  };
  const names = [...Object.keys(settings), "NODE_ENV"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  Object.assign(process.env, settings);
  process.env.NODE_ENV = "development";
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  const expiresAt = Date.now() + 60_000;
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "pilot-access", accessExpiresAt: expiresAt, expiresAt,
    cookies: [{ name: "fixture", value: "private", path: "/api/v1/auth", httpOnly: true }],
  }, Buffer.from(secret, "hex"))}`;
  const studioUrl = `${app}/api/account/orders/fingerprint-ring?order=${id}&ring=${ringId}`;
  const templateCode = "SIGNET_001_FP";
  const templateId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
  const version = { id: versionId, versionNo: 1, templateName: ring.templateName, templateCode,
    templateVariantId: accountId, materialName: "White Gold 14K", targetSize: 12, createdAt: time,
    status: "READY_FOR_REVIEW", personalizationPackage: "FINGERPRINT",
    gemstones: [{ slotNumber: 1, gemstoneOptionId: secondId, optionName: "Sapphire" }] };
  const studioFixture = {
    [`/orders/${id}/items/${ringId}/versions`]: success({ orderId: id, ringItemId: ringId, versions: [version] }),
    "/catalog/templates?page=1&limit=100": success([{ id: templateId, templateCode, name: ring.templateName, description: "", status: "ACTIVE" }]),
  };
  let selected = ring;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = String(url).slice(settings.MEMORA_ACCOUNT_API_BASE_URL.length);
    assert.equal(init.method, "GET");
    assert.equal(new Headers(init.headers).get("Authorization"), path.startsWith("/orders/") ? "Bearer pilot-access" : null);
    if (path === "/orders/" + id) return Response.json(success({ ...order, items: [selected] }));
    return Response.json(studioFixture[path]);
  });
  assert.equal((await GET(new Request(studioUrl))).status, 401);
  assert.equal((await GET(new Request(`${studioUrl}&version=${secondVersionId}`, { headers: { Cookie: cookie } }))).status, 409);
  const studio = await GET(new Request(`${studioUrl}&version=${versionId}`, { headers: { Cookie: cookie } }));
  assert.equal(studio.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await studio.json(), { itemNo: 1, versionId, templateId, templateCode, variantId: accountId,
    name: ring.templateName, material: "White Gold 14K",
    gemstones: [{ slotNumber: 1, name: "Sapphire", optionId: secondId, certified: false }] });
  selected = { ...ring, personalizationPackage: "SOUNDWAVE" };
  assert.equal((await GET(new Request(studioUrl + "&version=" + versionId, { headers: { Cookie: cookie } }))).status, 409);
});
