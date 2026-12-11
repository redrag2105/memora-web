import assert from "node:assert/strict";
import test from "node:test";
import { verifySoundwaveUpload, readSoundwaveUploadScopes, decodeUploadOffer, getSoundwaveStorageOrigin, uploadRequestSchema } from "../server/account/soundwave.ts";
import { GET, POST } from "../app/api/account/orders/soundwave/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const id = "986f32a9-9fd5-46e3-aa4d-9a83119f7127";
const accountId = "de273701-a790-4507-9da0-99e5f654e495";
const ringId = "4b7f41e6-1960-4abb-abea-8e8fe3d46425";
const consentId = "21820709-5e83-4063-b303-ae14ad519e6e";
const uploadId = "d47ed71a-4244-45bd-8098-4474604b3247";
const versionId = "406f16a9-cc99-4ac8-864e-5cdefa5808c8";
const time = "2026-12-03T03:00:00.000Z";
const success = (data) => ({ statusCode: 200, data });
const ring = { id: ringId, itemNo: 1, currentVersionId: versionId, versionNo: 1, personalizationPackage: "SOUNDWAVE", templateName: "Aurelia" };
const order = { id, orderNo: "FIXTURE", status: "DESIGN_IN_PROGRESS", createdAt: time, updatedAt: time, items: [ring] };
const deposit = { id: consentId, orderId: id, transactionType: "PAYMENT", paymentStage: "DEPOSIT_P1", status: "SUCCEEDED", amount: 300, currency: "VND", requestedAt: time };
const consent = { consentId, orderId: id, consentType: "SOUNDWAVE_PROCESSING", status: "ACCEPTED", revokedAt: null, ringItemIds: [ringId] };
const source = { sourceId: uploadId, sourceType: "SOUNDWAVE", status: "ACCEPTED", ringItemIds: [ringId] };
const proof = { accountId, consentId, rings: [{ ringId, versionId }], confirmed: undefined, scope: { rings: [{ id: ringId, itemNo: 1, versionId }] } };

function fixture(overrides = {}) {
  const entries = {
    "/me": success({ id: accountId }),
    [`/orders/${id}`]: success(order),
    [`/orders/${id}/consents`]: success({ items: [consent] }),
    [`/orders/${id}/payments`]: success({ orderId: id, totalPaidAmount: 300, currency: "VND", payments: [deposit] }),
    [`/orders/${id}/personalization-sources`]: success([]),
    [`/orders/${id}/items/${ringId}`]: success({ ...ring, orderId: id }),
    ...overrides,
  };
  return async (path) => {
    if (!(path in entries)) assert.fail(`Unexpected call ${path}`);
    return entries[path];
  };
}

test("SoundWave proves the bearer-owned single-ring order, P1, and exact active consent", async () => {
  assert.deepEqual(await verifySoundwaveUpload(fixture(), id), proof);
  for (const override of [
    { "/me": success({ id: null }) },
    { [`/orders/${id}`]: success({ ...order, id: accountId }) },
    { [`/orders/${id}`]: success({ ...order, status: "IN_PRODUCTION" }) },
    { [`/orders/${id}`]: success({ ...order, items: [ring, { ...ring, id: accountId, itemNo: 2 }] }) },
    { [`/orders/${id}/consents`]: success({ items: [{ ...consent, status: "REVOKED", revokedAt: time }] }) },
    { [`/orders/${id}/consents`]: success({ items: [{ ...consent, ringItemIds: [accountId] }] }) },
    { [`/orders/${id}/consents`]: success({ items: [consent, { ...consent, consentId: accountId }] }) },
    { [`/orders/${id}/payments`]: success([]) },
    { [`/orders/${id}/payments`]: success([deposit, { ...deposit, id: accountId, transactionType: "REFUND" }]) },
    { [`/orders/${id}/items/${ringId}`]: success({ ...ring, orderId: id, personalizationPackage: "NONE" }) },
    { [`/orders/${id}/items/${ringId}`]: success({ ...ring, orderId: id, currentVersionId: accountId, versionNo: 2 }) },
  ]) {
    await assert.rejects(verifySoundwaveUpload(fixture(override), id));
  }
});

test("completion can resume an already bound upload only for the same ring and source", async () => {
  const path = `/orders/${id}/personalization-sources`;
  for (const status of ["ACCEPTED", "PROCESSING", "READY"]) {
    const read = fixture({ [path]: success([{ ...source, status }]) });
    await assert.rejects(verifySoundwaveUpload(read, id));
    await assert.rejects(verifySoundwaveUpload(read, id, ringId, consentId));
    assert.deepEqual(await verifySoundwaveUpload(read, id, ringId, uploadId), { ...proof, confirmed: { ...source, status } });
  }
  for (const conflicting of [
    { ...source, ringItemIds: [accountId] },
    { ...source, sourceType: "FINGERPRINT" },
    { ...source, status: "PROCESSING_FAILED" },
    { ...source, status: "PENDING" },
  ]) {
    await assert.rejects(verifySoundwaveUpload(fixture({ [path]: success([conflicting]) }), id, ringId, uploadId));
  }
  await assert.rejects(verifySoundwaveUpload(fixture({ [path]: success([source, source]) }), id, ringId, uploadId));
  const failed = { ...source, status: "PROCESSING_FAILED" };
  assert.deepEqual(await verifySoundwaveUpload(fixture({ [path]: success([failed]) }), id, ringId, undefined, true),
    { ...proof, confirmed: failed });
  await assert.rejects(verifySoundwaveUpload(fixture({ [path]: success([{ ...failed, sourceType: "FINGERPRINT" }]) }),
    id, ringId, undefined, true));
});

const secondId = "92804809-cad1-462a-9e3d-2f61eb7160cd";
const secondVersionId = "9ef793ee-ec83-4ced-8181-ee3f46c017c8";
const secondConsentId = "3512a601-7ba3-4bbd-8354-a4ed63cb84cd";
const second = { ...ring, id: secondId, itemNo: 2, currentVersionId: secondVersionId };
const separateConsent = { ...consent, consentId: secondConsentId, ringItemIds: [secondId] };
const sharedConsent = { ...consent, ringItemIds: [ringId, secondId] };
const uploadOrder = (mode, sibling = second) => ({ ...order, sourcePlanMode: mode, items: [sibling, ring] });

test("SoundWave replacement follows the shared source and all ring draft states", async () => {
  const sourcePath = `/orders/${id}/personalization-sources`;
  const versionPath = (ring) => `/orders/${id}/items/${ring.id}/versions`;
  const versions = (ring, status) => success({ orderId: id, ringItemId: ring.id, versions: [{
    id: ring.currentVersionId, versionNo: 1, status, templateName: ring.templateName, materialName: "Gold",
    targetSize: 12, personalizationPackage: ring.personalizationPackage, createdAt: time,
  }] });
  const sharedSource = { ...source, ringItemIds: [ringId, secondId], status: "READY" };
  const wavePath = `/personalization-sources/${uploadId}/wavecode`;
  function replacement(overrides = {}) {
    return fixture({
      [`/orders/${id}`]: success(uploadOrder("SHARED")),
      [`/orders/${id}/consents`]: success({ items: [sharedConsent] }),
      [`/orders/${id}/items/${secondId}`]: success({ ...second, orderId: id }),
      [sourcePath]: success([sharedSource]), [versionPath(ring)]: versions(ring, "DRAFT"),
      [versionPath(second)]: versions(second, "CHANGES_REQUESTED"), [wavePath]: success({ status: "READY", acceptedStyle: null }),
      ...overrides,
    });
  }
  const allowed = await verifySoundwaveUpload(replacement(), id, secondId, undefined, false, true);
  assert.equal(allowed.previousSourceId, uploadId);
  assert.equal(allowed.confirmed, undefined);
  const resume = await verifySoundwaveUpload(replacement(), id, ringId, secondConsentId, false, uploadId);
  assert.equal(resume.confirmed, undefined);
  const committed = { ...sharedSource, sourceId: secondConsentId, status: "ACCEPTED" };
  const confirmed = await verifySoundwaveUpload(replacement({ [sourcePath]: success([committed]) }), id, ringId, secondConsentId, false, uploadId);
  assert.deepEqual(confirmed.confirmed, committed);
  assert.equal((await verifySoundwaveUpload(replacement({ [sourcePath]: success([{ ...sharedSource, status: "PROCESSING_FAILED" }]) }),
    id, ringId, undefined, false, true)).previousSourceId, uploadId);
  for (const overrides of [
    { [sourcePath]: success([{ ...sharedSource, status: "PROCESSING" }]) },
    { [sourcePath]: success([{ ...sharedSource, sourceId: consentId }]), [`/personalization-sources/${consentId}/wavecode`]: success({ status: "READY", acceptedStyle: null }) },
    { [versionPath(second)]: versions(second, "SUBMITTED") },
    { [wavePath]: success({ status: "READY", acceptedStyle: "CLASSIC" }) },
  ]) {
    await assert.rejects(verifySoundwaveUpload(replacement(overrides), id, ringId, secondConsentId, false, uploadId));
  }
});

test("shared, separate and mixed orders expose only their verified SoundWave upload scopes", async () => {
  const scopes = (mode, consents, sources = [], sibling) => readSoundwaveUploadScopes(
    success(uploadOrder(mode, sibling)), id, success({ items: consents }), success(sources),
  ).map(({ rings }) => rings.map((item) => item.id));
  assert.deepEqual(scopes("SHARED", [sharedConsent]), [[ringId, secondId]]);
  assert.deepEqual(scopes("SEPARATE", [consent, separateConsent]).flat().sort(), [ringId, secondId].sort());
  assert.deepEqual(scopes("SEPARATE", [consent, separateConsent], [source]), [[secondId]]);
  const fingerprint = { ...second, personalizationPackage: "FINGERPRINT" };
  const fingerprintConsent = { ...separateConsent, consentType: "FINGERPRINT_PROCESSING" };
  assert.deepEqual(scopes("N/A", [consent, fingerprintConsent],
    [{ ...source, sourceType: "FINGERPRINT", ringItemIds: [secondId] }], fingerprint), [[ringId]]);
  assert.deepEqual(scopes(undefined, [sharedConsent]), []);
  assert.deepEqual(scopes("SHARED", [consent, separateConsent]), []);
  assert.deepEqual(scopes("SHARED", [sharedConsent, separateConsent]), []);
  assert.deepEqual(scopes("SEPARATE", [consent, separateConsent], [{ ...source, ringItemIds: [ringId, secondId] }]), []);

  const proof = await verifySoundwaveUpload(fixture({
    [`/orders/${id}`]: success(uploadOrder("SHARED")),
    [`/orders/${id}/consents`]: success({ items: [sharedConsent] }),
    [`/orders/${id}/items/${secondId}`]: success({ ...second, orderId: id }),
  }), id, secondId);
  assert.deepEqual(proof, { accountId, consentId, confirmed: undefined,
    rings: [{ ringId, versionId }, { ringId: secondId, versionId: secondVersionId }],
    scope: { rings: [{ id: ringId, itemNo: 1, versionId }, { id: secondId, itemNo: 2, versionId: secondVersionId }] } });
  const separateWorkspace = await verifySoundwaveUpload(fixture({
    [`/orders/${id}`]: success(uploadOrder("SEPARATE")),
    [`/orders/${id}/consents`]: success({ items: [consent, separateConsent] }),
    [`/orders/${id}/items/${secondId}`]: success({ ...second, orderId: id }),
  }), id, secondId, undefined, true);
  assert.deepEqual(separateWorkspace.orderRings, [{ id: ringId, itemNo: 1 }, { id: secondId, itemNo: 2 }]);
  assert.deepEqual(separateWorkspace.scope.rings, [{ id: secondId, itemNo: 2, versionId: secondVersionId }]);
});

test("upload offers constrain storage origins, headers, expiry and inputs", () => {
  const now = Date.parse(time);
  const offer = { statusCode: 201, data: { uploadId, uploadUrl: "https://uploads.example.test/object?signature=demo", uploadHeaders: { "Content-Type": "audio/wav", "Content-Length": "10" }, expiresAt: new Date(now + 30_000).toISOString() } };
  const request = { action: "initiate", orderId: id, durationMs: 4000, segmentStartMs: 1000, contentType: "audio/wav", sizeBytes: 10, sha256: "e9".repeat(32) };
  assert.equal(uploadRequestSchema.safeParse({ ...request, segmentStartMs: 1001 }).success, false);
  const input = uploadRequestSchema.parse(request);
  const { segmentStartMs, ...fullRecording } = request;
  assert.equal(input.segmentStartMs, segmentStartMs);
  assert.equal(uploadRequestSchema.parse(fullRecording).segmentStartMs, 0);
  assert.deepEqual(decodeUploadOffer(offer, "https://uploads.example.test", input, now).headers, { "content-type": "audio/wav" });
  assert.throws(() => decodeUploadOffer(offer, "https://another.example.test", input, now));
  assert.throws(() => decodeUploadOffer({ ...offer, data: { ...offer.data, uploadHeaders: { Cookie: "secret" } } }, "https://uploads.example.test", input, now));
  assert.throws(() => decodeUploadOffer(offer, "https://uploads.example.test", input, now + 31_000));
  const storageSettings = {
    MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN: "https://uploads.example.test",
  };
  assert.equal(getSoundwaveStorageOrigin({ ...storageSettings, NODE_ENV: "production" }), "https://uploads.example.test");
  assert.equal(getSoundwaveStorageOrigin({
    ...storageSettings, NODE_ENV: "production", MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN: "http://127.0.0.1:4011",
  }), null);
});

test("the upload route issues an opaque ticket and safely recovers only from verified missing audio", async (t) => {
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
  const request = (body, origin = app) => POST(new Request(`${app}/api/account/orders/soundwave`, {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify(body),
  }));
  const input = { action: "initiate", orderId: id, durationMs: 4000, segmentStartMs: 500, contentType: "audio/wav", sizeBytes: 100, sha256: "e9".repeat(32) };
  let reads = fixture();
  let completeStatus = 200;
  let completeReason = "";
  let initiateLocked = false;
  let retireOnComplete = false;
  let expectedOrigin = "UPLOAD";
  const writes = [];
  const processingReads = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = new URL(url).pathname.replace("/api/v1", "");
    const headers = new Headers(init.headers);
    assert.equal(headers.get("authorization"), path === "/catalog/templates" ? null : "Bearer pilot-access");
    assert.equal(headers.get("cookie"), null);
    assert.equal(init.cache, "no-store");
    if (path.endsWith("/initiate")) {
      writes.push(path);
      assert.deepEqual(JSON.parse(init.body), {
        consentId, contentType: "audio/wav", durationMs: 4000, sizeBytes: 100, sha256: input.sha256, origin: expectedOrigin,
      });
      if (initiateLocked) {
        return Response.json({ statusCode: 409, code: "CONFLICT", message: "SOURCE_LOCKED_BY_RING" }, { status: 409 });
      }
      return Response.json({ statusCode: 201, data: {
        uploadId, uploadUrl: "https://storage.example.test/fixture?signature=opaque", uploadHeaders: { "Content-Type": "audio/wav" },
        expiresAt: new Date(expiresAt).toISOString(),
      } }, { status: 201 });
    }
    if (path.endsWith("/complete")) {
      writes.push(path);
      assert.deepEqual(JSON.parse(init.body), { uploadId, segmentStartMs: 500 });
      if (completeStatus !== 200) return Response.json({
        statusCode: completeStatus, code: "UPSTREAM_ERROR", message: completeReason, internalObjectKey: "private-path",
      }, { status: completeStatus });
      return Response.json(success({ sourceId: uploadId, sourceType: "SOUNDWAVE", status: "ACCEPTED" }), { status: completeStatus });
    }
    if (path === `/personalization-sources/${uploadId}/processing`) {
      processingReads.push(path);
      if (retireOnComplete) return new Response(null, { status: 404 });
      return Response.json(success({ sourceId: uploadId, sourceType: "SOUNDWAVE", status: "PENDING" }));
    }
    assert.equal(init.method, "GET");
    return Response.json(await reads(path + new URL(url).search));
  });

  delete process.env.MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN;
  assert.equal((await request(input)).status, 404);
  process.env.MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN = settings.MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN;
  assert.deepEqual(await (await GET(new Request(`${app}/api/account/orders/soundwave?order=${id}&ring=${ringId}`, { headers: { Cookie: cookie } }))).json(), proof.scope);
  const studioUrl = `${app}/api/account/orders/soundwave?order=${id}&ring=${ringId}&part=ring`;
  const templateCode = "BAR_001_SW";
  const templateId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
  const version = { id: versionId, versionNo: 1, templateName: ring.templateName, templateCode,
    templateVariantId: accountId, materialName: "White Gold 14K", targetSize: 12, createdAt: time,
    status: "READY_FOR_REVIEW", personalizationPackage: "SOUNDWAVE",
    gemstones: [{ slotNumber: 1, gemstoneOptionId: secondId, optionName: "Sapphire" }] };
  const studioFixture = {
    [`/orders/${id}/items/${ringId}/versions`]: success({ orderId: id, ringItemId: ringId, versions: [version] }),
    "/catalog/templates?page=1&limit=100": success([{ id: templateId, templateCode, name: ring.templateName, description: "", status: "ACTIVE" }]),
  };
  reads = fixture(studioFixture);
  assert.equal((await GET(new Request(studioUrl))).status, 401);
  assert.equal((await GET(new Request(`${studioUrl}&version=${secondVersionId}`, { headers: { Cookie: cookie } }))).status, 409);
  const studio = await GET(new Request(`${studioUrl}&version=${versionId}`, { headers: { Cookie: cookie } }));
  assert.equal(studio.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await studio.json(), { itemNo: 1, versionId, templateId, templateCode, variantId: accountId,
    name: ring.templateName, material: "White Gold 14K",
    gemstones: [{ slotNumber: 1, name: "Sapphire", optionId: secondId, certified: false }] });
  reads = fixture();
  assert.equal((await request(input, "https://other.example.test")).status, 403);
  assert.deepEqual(writes, []);
  const started = await request(input);
  assert.equal(started.headers.get("Cache-Control"), "private, no-store");
  const offer = await started.json();
  assert.equal(offer.url, "https://storage.example.test/fixture?signature=opaque");
  assert.equal(offer.uploadId, undefined);
  assert.equal(offer.consentId, undefined);
  assert.doesNotMatch(Buffer.from(offer.ticket, "base64url").toString(), new RegExp(uploadId));
  assert.equal((await request({ action: "complete", orderId: id, ticket: offer.ticket + "a" })).status, 409);
  reads = fixture({ [`/orders/${id}/consents`]: success({ items: [] }) });
  assert.equal((await request({ action: "complete", orderId: id, ticket: offer.ticket })).status, 409);
  assert.equal(writes.length, 1);
  const complete = { action: "complete", orderId: id, ticket: offer.ticket };
  reads = fixture({ "/me": success({ id: consentId }) });
  assert.equal((await request(complete)).status, 409);
  const nextRingVersion = { ...ring, currentVersionId: accountId, versionNo: 2 };
  reads = fixture({
    [`/orders/${id}`]: success({ ...order, items: [nextRingVersion] }),
    [`/orders/${id}/items/${ringId}`]: success({ ...nextRingVersion, orderId: id }),
  });
  assert.equal((await request(complete)).status, 409);
  assert.equal(writes.length, 1);
  reads = fixture({ [`/orders/${id}/personalization-sources`]: success([source]) });
  assert.equal((await request(input)).status, 409);
  assert.deepEqual(await (await request(complete)).json(), { status: "ACCEPTED" });
  assert.equal(writes.length, 1);
  // BE's order-level list excludes uploads that have not been bound to the ring yet.
  reads = fixture();
  completeStatus = 422;
  completeReason = "UPLOAD_FILE_MISSING";
  const missing = await request(complete);
  assert.equal(missing.status, 422);
  assert.equal((await missing.json()).code, "UPLOAD_FILE_MISSING");
  completeStatus = 200;
  assert.deepEqual(await (await request(complete)).json(), { status: "ACCEPTED" });
  retireOnComplete = true;
  completeStatus = 422;
  const retired = await request(complete);
  assert.equal(retired.status, 409);
  assert.match((await retired.json()).error, /Refresh the order/);
  assert.deepEqual(writes.map((path) => path.split("/").at(-1)), ["initiate", "complete", "complete", "complete"]);
  assert.equal(processingReads.length, 2);
  for (const [status, reason, expectedStatus, expectedCode] of [
    [422, "UPLOAD_INVALID", 422, "UPLOAD_INVALID"],
    [422, "private-path", 502],
    [409, "SOURCE_LOCKED_BY_RING", 409, "SOURCE_LOCKED_BY_RING"],
    [422, "SOURCE_LOCKED_BY_RING", 502],
  ]) {
    completeStatus = status;
    completeReason = reason;
    const response = await request(complete);
    assert.equal(response.status, expectedStatus);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    const body = await response.json();
    assert.equal(body.code, expectedCode);
    assert.doesNotMatch(JSON.stringify(body), /pilot-access|private-path|UPSTREAM_ERROR/);
    assert.equal(processingReads.length, 2);
  }
  initiateLocked = true;
  const locked = await request(input);
  assert.equal(locked.status, 409);
  assert.equal((await locked.json()).code, "SOURCE_LOCKED_BY_RING");

  initiateLocked = false;
  completeStatus = 200;
  const shared = {
    [`/orders/${id}`]: success(uploadOrder("SHARED")),
    [`/orders/${id}/consents`]: success({ items: [sharedConsent] }),
    [`/orders/${id}/items/${secondId}`]: success({ ...second, orderId: id }),
  };
  reads = fixture(shared);
  expectedOrigin = "IN_APP_RECORDING";
  const sharedStart = await request({ ...input, ringId: secondId, origin: expectedOrigin });
  assert.equal(sharedStart.status, 200);
  const sharedTicket = { ...complete, ticket: (await sharedStart.json()).ticket };
  const beforeComplete = writes.length;
  const revisedSibling = { ...second, currentVersionId: accountId, versionNo: 2 };
  reads = fixture({
    ...shared,
    [`/orders/${id}`]: success(uploadOrder("SHARED", revisedSibling)),
    [`/orders/${id}/items/${secondId}`]: success({ ...revisedSibling, orderId: id }),
  });
  assert.equal((await request(sharedTicket)).status, 409);
  assert.equal(writes.length, beforeComplete);
  reads = fixture(shared);
  assert.deepEqual(await (await request(sharedTicket)).json(), { status: "ACCEPTED" });
  assert.equal(writes.length, beforeComplete + 1);
});
