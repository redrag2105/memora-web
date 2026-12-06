import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST } from "../app/api/account/orders/placement-check/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { readFingerprintArtworkBinding } from "../server/account/fingerprint-artwork.ts";
import { readPlacementCheckContext, readPlacementCheckResult } from "./account-placement-check.ts";

const origin = "https://shop.example.test";
const base = "https://backend.example.test/api/v1";
const secret = "22".repeat(32);
const orderId = "e91c21b6-c88c-4938-a043-53a46280829e";
const ringId = "ac4040f1-e658-4ce8-a48e-432b67044eb2";
const versionId = "91601122-2009-4902-920d-702ae1ddded9";
const sourceId = "a81a9c55-003d-44e5-8b69-04c6f862d446";
const consentId = "93f0f6ea-ef62-4b3f-b831-9008bf6156b7";
const time = "2026-12-04T03:00:00Z";
const hash = "ab".repeat(32);
const ring = { id: ringId, itemNo: 1, templateName: "Signet", currentVersionId: versionId, versionNo: 1, personalizationPackage: "FINGERPRINT" };
const order = { id: orderId, orderNo: "MEM-101", status: "PERSONALIZATION_IN_PROGRESS", createdAt: time, updatedAt: time, items: [ring] };
const source = { sourceId, status: "READY", sourceType: "FINGERPRINT", acceptedAt: time, ringItemIds: [ringId], bindingMode: "N/A" };
const consent = { consentId, orderId, status: "ACCEPTED", consentType: "FINGERPRINT_PROCESSING", acceptedAt: time, revokedAt: null, ringItemIds: [ringId] };
const placement = {
  ringItemId: ringId, ringItemVersionId: versionId, sourceId, personalizationPackage: "FINGERPRINT", editable: true, versionStatus: "DRAFT",
  constraints: {
    surfaces: [{ surfaceId: "face", surfaceType: "PLANE" }],
    sizeMinMm: 2, sizeMaxMm: 4, mappingVersion: "signet-1", constraintsHash: hash,
    defaultPlacement: { centerUMm: 0, sizeMm: 3 },
  },
  privateVectorKey: "private-vector-asset",
};
const envelope = (data) => ({ statusCode: 200, data });
const firstArtwork = { versionId: "v0", createdAt: time, previewPngUrl: "https://storage.example.test/private-preview" };
const secondArtwork = { ...firstArtwork, versionId: "v1", createdAt: "2026-12-04T03:10:00Z" };
const artwork = {
  status: "READY", currentVersionId: "v0", acceptedVersionId: null, versions: [firstArtwork],
  baseImageUrl: "https://storage.example.test/private-base",
};
const binding = { ringId, versionId, sourceId };
const orderPath = `/orders/${orderId}`;
const placementPath = `${orderPath}/items/${ringId}/placement`;
const checkPath = placementPath + "/validate";
const artworkPath = `/personalization-sources/${sourceId}/artwork`;
const contextPaths = [orderPath, orderPath + "/personalization-sources", orderPath + "/consents", placementPath, artworkPath];

test("placement setup distinguishes flat from curved coordinates and accepts documented zero defaults", () => {
  const flat = readPlacementCheckContext(envelope(placement), binding);
  assert.deepEqual(flat.view.initial, { center: 0, heightMm: 0, sizeMm: 3, rotationDeg: 0 });
  assert.equal(readPlacementCheckContext(envelope({ ...placement, editable: false }), binding), null);
  const curved = {
    ...placement,
    constraints: { ...placement.constraints, surfaces: [{ surfaceId: "side", surfaceType: "CYLINDER" }] },
  };
  assert.equal(readPlacementCheckContext(envelope(curved), binding), null);
  const stored = { surfaceId: "side", surfaceType: "CYLINDER", centerAngleDeg: -12, centerVMm: 2, sizeMm: 2.5 };
  const view = readPlacementCheckContext(envelope({ ...curved, placement: stored }), binding).view;
  assert.deepEqual(view.surface, { id: "side", type: "CYLINDER" });
  assert.equal(view.initial.center, -12);
  assert.equal(readPlacementCheckContext(envelope({ ...curved, placement: { ...stored, centerUMm: 0 } }), binding), null);
});

test("placement results project known feedback and discard the hash and upstream messages", () => {
  assert.deepEqual(readPlacementCheckResult(envelope({ valid: true, placementHash: hash })), { valid: true });
  assert.deepEqual(readPlacementCheckResult(envelope({ violations: [
    { code: "OUTSIDE_BOUNDARY", message: "private internal details" },
    { code: "toString", message: "private internal details" },
  ] })), { valid: false, violations: ["Move the engraving inside the available area.", "These settings could not be validated."] });
  assert.throws(() => readPlacementCheckResult(envelope({ valid: true })), /Unexpected/);
});

test("the artwork binding uses the accepted listed version first and excludes media fields", () => {
  assert.deepEqual(readFingerprintArtworkBinding(envelope(artwork)), { versionId: "v0", createdAt: time, accepted: false });
  const accepted = { ...artwork, currentVersionId: "v1", acceptedVersionId: "v0" };
  assert.deepEqual(readFingerprintArtworkBinding(envelope(accepted)), { versionId: "v0", createdAt: time, accepted: true });
  for (const changes of [{ status: "PROCESSING" }, { versions: [] }, { acceptedVersionId: "v1" },
    { currentVersionId: null }, { versions: [firstArtwork, firstArtwork] }, { currentVersionId: "v12345" }]) {
    assert.equal(readFingerprintArtworkBinding(envelope({ ...artwork, ...changes })), null);
  }
});

test("placement checks bind an owned ring version, consent, spec and artwork before and after each dry run", async (t) => {
  const env = {
    MEMORA_ACCOUNT_FP_PLACEMENT_CHECK: "true", MEMORA_ACCOUNT_API_BASE_URL: base,
    MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_SESSION_SECRET: secret,
  };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const expiry = Date.now() + 60_000;
  const Cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "fixture-access", accessExpiresAt: expiry, expiresAt: expiry,
    cookies: [{ name: "upstream_refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, Buffer.from(secret, "hex"))}`;
  const endpoint = origin + "/api/account/orders/placement-check";
  const query = `?order=${orderId}&ring=${ringId}&version=${versionId}`;
  const get = () => GET(new Request(endpoint + query, { headers: { Cookie } }));
  const post = (body, from = origin) => POST(new Request(endpoint, {
    method: "POST", headers: { Cookie, Origin: from, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  const calls = [];
  let spec = placement;
  let activeArtwork = artwork;
  let changeAfterCheck;
  let eligible = true;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.ok(url.startsWith(base));
    const path = url.slice(base.length);
    calls.push(path);
    const headers = new Headers(init.headers);
    assert.equal(headers.get("Authorization"), "Bearer fixture-access");
    assert.equal(headers.has("Cookie"), false);
    assert.equal(init.method, path === checkPath ? "POST" : "GET");
    if (path === orderPath) return Response.json(envelope(order));
    if (path === contextPaths[1]) return Response.json(envelope([source]));
    if (path === contextPaths[2]) return Response.json(envelope({ items: eligible ? [consent] : [] }));
    if (path === placementPath) return Response.json(envelope(spec));
    if (path === artworkPath) return Response.json(envelope(activeArtwork));
    assert.equal(path, checkPath);
    assert.deepEqual(JSON.parse(init.body), {
      surfaceId: "face", centerUMm: 0, centerVMm: 0.2, sizeMm: 3.1, rotationDeg: -15,
    });
    changeAfterCheck?.();
    return Response.json(envelope({ valid: true, placementHash: hash }));
  });
  assert.equal((await GET(new Request(endpoint + query))).status, 401);
  assert.equal((await GET(new Request(endpoint + query + "&version=" + versionId, { headers: { Cookie } }))).status, 400);
  assert.deepEqual(calls, []);
  const contextResponse = await get();
  assert.equal(contextResponse.status, 200);
  const context = await contextResponse.json();
  assert.doesNotMatch(JSON.stringify(context), /private-|storage\.example|fixture-access|sourceId|consentId|artwork|createdAt/);
  assert.deepEqual(calls.splice(0), contextPaths);
  const input = { orderId, ringId, versionId, surfaceId: "face", revision: context.revision, center: 0, heightMm: 0.2, sizeMm: 3.1, rotationDeg: -15 };
  assert.equal((await post(input, "https://elsewhere.test")).status, 403);
  assert.equal((await post({ ...input, expectedVersionId: versionId })).status, 400);
  assert.deepEqual(calls, []);

  spec = { ...placement, constraints: { ...placement.constraints, constraintsHash: "cd".repeat(32) } };
  assert.equal((await post(input)).status, 409);
  assert.deepEqual(calls.splice(0), contextPaths);
  spec = placement;
  activeArtwork = { ...artwork, acceptedVersionId: "v0" };
  assert.equal((await post(input)).status, 409);
  assert.deepEqual(calls.splice(0), contextPaths);
  activeArtwork = { ...artwork, baseImageUrl: "https://storage.example.test/newly-signed-base" };
  const success = await post(input);
  assert.equal(success.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await success.json(), { valid: true });
  assert.deepEqual(calls.splice(0), [...contextPaths, checkPath, ...contextPaths]);

  changeAfterCheck = () => { activeArtwork = { ...artwork, currentVersionId: "v1", versions: [firstArtwork, secondArtwork] }; };
  const changedArtwork = await post(input);
  assert.equal(changedArtwork.status, 409);
  assert.equal((await changedArtwork.json()).valid, undefined);
  assert.deepEqual(calls.splice(0), [...contextPaths, checkPath, ...contextPaths]);

  activeArtwork = artwork;
  changeAfterCheck = () => { eligible = false; };
  const revoked = await post(input);
  assert.equal(revoked.status, 409);
  assert.equal((await revoked.json()).valid, undefined);
  assert.deepEqual(calls, [...contextPaths, checkPath, ...contextPaths.slice(0, 3)]);
});
