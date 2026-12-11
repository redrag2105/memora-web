import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST, PUT } from "../app/api/account/orders/placement-check/route.ts";
import { GET as getRecovery, POST as submitRecovery } from "../app/api/account/orders/soundwave-recovery/route.ts";
import { GET as getArtwork, POST as editArtwork } from "../app/api/account/orders/fingerprint-artwork/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { readFingerprintArtworkBinding } from "../server/account/fingerprint-artwork.ts";
import { readPlacementArAdvice, readPlacementCheckContext, readPlacementCheckResult } from "./account-placement-check.ts";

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
test("WebAR advice uses matching weak verdicts and only the saved placement's package guidance", () => {
  const result = (suggestion, verdict = "YEU", checked = verdict) => ({
    data: { placement: { arWarning: { suggestion, verdict }, arCheck: { verdict: checked } } },
  });
  for (const advice of ["ENLARGE", "CHOOSE_ANOTHER_VERSION"]) {
    assert.equal(readPlacementArAdvice(result(advice), "FINGERPRINT"), advice);
    assert.equal(readPlacementArAdvice(result(advice), "SOUNDWAVE"), undefined);
  }
  for (const advice of ["CHANGE_STYLE", "CHOOSE_ANOTHER_SEGMENT"]) {
    assert.equal(readPlacementArAdvice(result(advice, "KHONG_QUET_DUOC"), "SOUNDWAVE"), advice);
    assert.equal(readPlacementArAdvice(result(advice), "FINGERPRINT"), undefined);
  }
  assert.equal(readPlacementArAdvice(result("ENLARGE", "YEU", "DAT"), "FINGERPRINT"), undefined);
  assert.equal(readPlacementArAdvice(result("ENLARGE", "PENDING"), "FINGERPRINT"), undefined);
  assert.equal(readPlacementArAdvice({ data: { valid: true } }, "SOUNDWAVE"), undefined);
});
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

function ownerPlacementSession(t) {
  const env = {
    MEMORA_ACCOUNT_API_BASE_URL: base,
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
  return `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "fixture-access", accessExpiresAt: expiry, expiresAt: expiry,
    cookies: [{ name: "upstream_refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, Buffer.from(secret, "hex"))}`;
}

test("Fingerprint crop and acceptance use the owned source, active consent and exact previewed artwork", async (t) => {
  const Cookie = ownerPlacementSession(t);
  const png = (id) => `https://storage.memora.style/memora-personalization/personalization/${id}.png?X-Amz-Signature=fixture`;
  const initial = { versionId: "v0", createdAt: time, shape: "NATURAL", offsetX: 0, offsetY: 0, zoom: 1, previewPngUrl: png("v0") };
  const crop = { shape: "CIRCLE", offsetX: 0.25, offsetY: -0.5, zoom: 1.5 };
  const rendered = { versionId: "v1", createdAt: "2026-12-04T03:01:00Z", ...crop, previewPngUrl: png("v1") };
  const state = { status: "READY", currentVersionId: "v0", acceptedVersionId: null, baseImageUrl: png("base"), versions: [initial] };
  let consentActive = true;
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = url.slice(base.length);
    const reply = (data) => Response.json(envelope(data));
    if (path === orderPath) return reply({ ...order, status: "DESIGN_IN_PROGRESS" });
    if (path === `${orderPath}/consents`) return reply({ items: consentActive ? [consent] : [] });
    if (path === `${orderPath}/personalization-sources`) return reply([source]);
    if (path === `${orderPath}/items/${ringId}/versions`) return reply({ orderId, ringItemId: ringId, versions: [{
      id: versionId, versionNo: 1, status: "DRAFT", templateName: "Signet", materialName: "Gold",
      targetSize: 12, personalizationPackage: "FINGERPRINT", createdAt: time,
    }] });
    if (path === "/personalization/fingerprint/frames") {
      assert.equal(new Headers(init.headers).get("Authorization"), null);
      return reply({ shapes: [{ code: "NATURAL", name: "Natural" }, { code: "CIRCLE", name: "Circle" }] });
    }
    if (path === artworkPath) return reply(state);
    const body = JSON.parse(init.body);
    writes.push([path, body]);
    if (path === artworkPath + "/crops") {
      state.currentVersionId = "v1";
      state.versions = [initial, rendered];
      return reply(state);
    }
    assert.equal(path, artworkPath + "/accept");
    return reply({ ...state, acceptedVersionId: "v1", baseImageUrl: null, versions: [rendered] });
  });
  const endpoint = origin + "/api/account/orders/fingerprint-artwork";
  const target = { order: orderId, ring: ringId, version: versionId };
  const load = () => getArtwork(new Request(`${endpoint}?${new URLSearchParams(target)}`, { headers: { Cookie } }));
  const edit = (change) => editArtwork(new Request(endpoint, { method: "POST",
    headers: { Origin: origin, Cookie, "Content-Type": "application/json" }, body: JSON.stringify({ ...target, ...change }) }));
  const response = await load();
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  const publicArtwork = await response.json();
  assert.equal(publicArtwork.canCrop, true);
  assert.equal(publicArtwork.baseImageUrl, png("base"));
  assert.deepEqual(await (await edit({ action: "crop", crop })).json().then(({ versions }) => versions.map(({ versionId }) => versionId)), ["v0", "v1"]);
  assert.equal((await edit({ action: "accept", artworkVersionId: "v1", createdAt: time })).status, 409);
  consentActive = false;
  assert.equal((await edit({ action: "accept", artworkVersionId: "v1", createdAt: rendered.createdAt })).status, 409);
  consentActive = true;
  const accepted = await (await edit({ action: "accept", artworkVersionId: "v1", createdAt: rendered.createdAt })).json();
  assert.equal(accepted.canCrop, false);
  assert.equal(accepted.acceptedVersionId, "v1");
  assert.deepEqual(writes, [[artworkPath + "/crops", crop], [artworkPath + "/accept", { versionId: "v1" }]]);
});

test("placement setup distinguishes flat from curved coordinates and accepts documented zero defaults", () => {
  const flat = readPlacementCheckContext(envelope(placement), binding);
  assert.deepEqual(flat.view.initial, { center: 0, heightMm: 0, sizeMm: 3, rotationDeg: 0 });
  assert.deepEqual(flat.view.datum, flat.view.initial);
  assert.equal(readPlacementCheckContext(envelope({ ...placement, editable: false }), binding), null);
  const approved = envelope({ ...placement, editable: false, versionStatus: "MANAGER_APPROVED" });
  assert.equal(readPlacementCheckContext(approved, binding), null);
  assert.equal(readPlacementCheckContext(approved, binding, true).editable, false);
  assert.equal(readPlacementCheckContext(approved, { ...binding, versionId: ringId }, true), null);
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

test("draft placement saves the reviewed fingerprint and SoundWave settings with the exact version", async (t) => {
  const Cookie = ownerPlacementSession(t);
  const endpoint = origin + "/api/account/orders/placement-check";
  const query = `?order=${orderId}&ring=${ringId}&version=${versionId}`;
  let packageType = "FINGERPRINT";
  let spec = placement;
  let writes = 0;
  let disconnect = false;
  let accepted = false;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = url.slice(base.length);
    if (path === orderPath) return Response.json(envelope({ ...order, status: "DESIGN_IN_PROGRESS",
      items: [{ ...ring, personalizationPackage: packageType }] }));
    if (path === contextPaths[1]) return Response.json(envelope([{ ...source, sourceType: packageType }]));
    if (path === contextPaths[2]) return Response.json(envelope({ items: [{ ...consent, consentType: `${packageType}_PROCESSING` }] }));
    if (path === artworkPath) return Response.json(envelope({ ...artwork, acceptedVersionId: accepted ? "v0" : null }));
    if (path === `/personalization-sources/${sourceId}/wavecode`) return Response.json(envelope({
      status: "READY", durationMs: 8000, segmentStartMs: 1000, segmentDurationMs: 3000,
      currentStyle: "CLASSIC", acceptedStyle: null, styles: [{ code: "CLASSIC", generated: true }],
    }));
    assert.equal(path, placementPath);
    if (init.method === "PUT") {
      writes += 1;
      const data = JSON.parse(init.body);
      assert.equal(data.expectedVersionId, versionId);
      assert.equal(new Headers(init.headers).has("Cookie"), false);
      if (packageType === "SOUNDWAVE") {
        assert.deepEqual(data, { segmentStartMs: 2000, waveStyle: "HAIRLINE", expectedVersionId: versionId });
        spec = { ...spec, placement: { segmentStartMs: 2000, segmentEndMs: 5000, waveStyle: "HAIRLINE",
          placementHash: hash, updatedAt: time } };
      } else {
        assert.deepEqual(data, { surfaceId: "face", centerUMm: 0, centerVMm: 1, sizeMm: 3, rotationDeg: 0, expectedVersionId: versionId });
        spec = { ...spec, placement: { ...data, surfaceType: "PLANE", placementHash: hash, updatedAt: time } };
      }
      if (disconnect) throw new Error("Connection closed after save");
    }
    return Response.json(envelope(spec));
  });
  const save = (body) => PUT(new Request(endpoint, {
    method: "PUT", headers: { Cookie, Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  const readPlacement = async () => (await GET(new Request(endpoint + query, { headers: { Cookie } }))).json();
  assert.equal((await readPlacement()).canSave, undefined);
  accepted = true;
  const view = await readPlacement();
  assert.equal(view.canSave, true);
  const fp = { orderId, ringId, versionId, surfaceId: "face", center: 0, heightMm: 1, sizeMm: 3, rotationDeg: 0, revision: view.revision };
  assert.equal((await save(fp)).status, 200);
  assert.equal((await save(fp)).status, 409);
  assert.equal(writes, 1);
  packageType = "SOUNDWAVE";
  spec = { ...placement, personalizationPackage: "SOUNDWAVE" };
  const wave = await (await GET(new Request(endpoint + query + "&package=SOUNDWAVE", { headers: { Cookie } }))).json();
  disconnect = true;
  const previous = { package: "SOUNDWAVE", orderId, ringId, versionId, segmentStartMs: 2000, waveStyle: "HAIRLINE", revision: wave.revision };
  const saved = await save(previous);
  assert.equal(saved.status, 200);
  const body = await saved.json();
  assert.equal(body.segmentStartMs, 2000);
  assert.equal(body.waveStyle, "HAIRLINE");
  assert.equal(writes, 2);
  assert.doesNotMatch(JSON.stringify(body), /placementHash|sourceId|consentId|private-vector/);
  spec = { ...spec, versionStatus: "READY_FOR_REVIEW" };
  assert.equal((await save({ ...previous, revision: body.revision })).status, 409);
  assert.equal(writes, 2);
});

test("SoundWave recovery changes only a failed individual recording and confirms the new processing state", async (t) => {
  const Cookie = ownerPlacementSession(t);
  const endpoint = origin + "/api/account/orders/soundwave-recovery";
  const selection = { order: orderId, ring: ringId, version: versionId };
  const soundRing = { ...ring, personalizationPackage: "SOUNDWAVE" };
  const soundConsent = { ...consent, consentType: "SOUNDWAVE_PROCESSING" };
  const wavecodePath = `/personalization-sources/${sourceId}/wavecode`;
  let recording = { status: "PROCESSING_FAILED", durationMs: 6000, segmentStartMs: 1000, segmentDurationMs: 3000,
    acceptedStyle: null, rawAudioUrl: "https://storage.example.test/private-audio" };
  let bindingMode = "SHARED";
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = url.slice(base.length);
    if (path === orderPath) return Response.json(envelope({ ...order, status: "DESIGN_IN_PROGRESS", items: [soundRing] }));
    if (path === contextPaths[1]) return Response.json(envelope([{
      ...source, sourceType: "SOUNDWAVE", status: recording.status, bindingMode,
    }]));
    if (path === contextPaths[2]) return Response.json(envelope({ items: [soundConsent] }));
    if (path === `${orderPath}/items/${ringId}/versions`) return Response.json(envelope({
      orderId, ringItemId: ringId, versions: [{
        ...soundRing, id: versionId, materialName: "Gold", targetSize: 11, createdAt: time, status: "DRAFT",
      }],
    }));
    if (path === wavecodePath) return Response.json(envelope(recording));
    assert.equal(path, `/personalization-sources/${sourceId}/segment`);
    assert.equal(init.method, "POST");
    assert.deepEqual(JSON.parse(init.body), { segmentStartMs: 0 });
    writes += 1;
    recording = { ...recording, status: "ACCEPTED", segmentStartMs: 0 };
    throw new Error("Response lost after commit");
  });
  const get = () => getRecovery(new Request(endpoint + "?" + new URLSearchParams(selection), { headers: { Cookie } }));
  const act = (body) => submitRecovery(new Request(endpoint, {
    method: "POST", headers: { Cookie, Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  assert.equal((await get()).status, 409);
  bindingMode = "N/A";
  const { revision, ...view } = await (await get()).json();
  assert.deepEqual(view, { durationMs: 6000, segmentStartMs: 1000 });
  assert.equal((await act({ ...selection, revision, segmentStartMs: 1000 })).status, 422);
  assert.equal((await act({ ...selection, revision: "9".repeat(64), segmentStartMs: 0 })).status, 409);
  assert.deepEqual(await (await act({ ...selection, revision, segmentStartMs: 0 })).json(), { status: "ACCEPTED" });
  assert.equal((await act({ ...selection, revision, segmentStartMs: 0 })).status, 409);
  assert.equal(writes, 1);
});

test("placement checks bind an owned ring version, consent, spec and artwork before and after each dry run", async (t) => {
  const env = {
    MEMORA_ACCOUNT_API_BASE_URL: base,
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

test("SoundWave validation checks only a proposed segment and style on an owned current ring", async (t) => {
  const env = {
    MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_SESSION_SECRET: secret,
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
  const get = () => GET(new Request(endpoint + query + "&package=SOUNDWAVE", { headers: { Cookie } }));
  const post = (body, from = origin) => POST(new Request(endpoint, {
    method: "POST", headers: { Cookie, Origin: from, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  const secondRingId = "329ada83-80c4-48d9-a3d5-277acf7f96ef";
  const rings = [{ ...ring, personalizationPackage: "SOUNDWAVE" }, { ...ring, id: secondRingId, itemNo: 2, personalizationPackage: "SOUNDWAVE" }];
  const ringItemIds = [ringId, secondRingId];
  const sound = { ...source, sourceType: "SOUNDWAVE", ringItemIds, bindingMode: "SHARED" };
  const soundConsent = { ...consent, consentType: "SOUNDWAVE_PROCESSING", ringItemIds };
  const wavecodePath = `/personalization-sources/${sourceId}/wavecode`;
  const wavecode = {
    status: "READY", durationMs: 12_000, segmentStartMs: 1000, segmentDurationMs: 3000,
    currentStyle: "CLASSIC", acceptedStyle: null, styles: [{ code: "CLASSIC", generated: true, previewUrl: "private-preview" }],
  };
  let owned = true;
  let orderStatus = "DESIGN_IN_PROGRESS";
  let spec = { ...placement, personalizationPackage: "SOUNDWAVE" };
  let placementFailure;
  let recording = wavecode;
  let accepted = true;
  let upstreamResult = { valid: true, placementHash: hash };
  let changeAfterCheck;
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = url.slice(base.length);
    calls.push(path);
    assert.equal(new Headers(init.headers).get("Authorization"), "Bearer fixture-access");
    assert.equal(new Headers(init.headers).has("Cookie"), false);
    assert.equal(init.cache, "no-store");
    assert.equal(init.method, path === checkPath ? "POST" : "GET");
    if (path === orderPath) return owned ? Response.json(envelope({ ...order, status: orderStatus, items: rings })) : new Response(null, { status: 404 });
    if (path === contextPaths[1]) return Response.json(envelope([sound]));
    if (path === contextPaths[2]) return Response.json(envelope({ items: accepted ? [soundConsent] : [] }));
    if (path === placementPath) return placementFailure
      ? Response.json({ message: placementFailure.reason, internal: "private detail" }, { status: placementFailure.status })
      : Response.json(envelope(spec));
    if (path === wavecodePath) return Response.json(envelope(recording));
    assert.equal(path, checkPath);
    assert.deepEqual(JSON.parse(init.body), { segmentStartMs: 8400, waveStyle: "OSCILLOSCOPE" });
    changeAfterCheck?.();
    return Response.json(envelope(upstreamResult));
  });

  assert.equal((await GET(new Request(endpoint + query, { headers: { Cookie } }))).status, 409);
  assert.deepEqual(calls.splice(0), [orderPath]);
  const response = await get();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  const context = await response.json();
  assert.deepEqual(Object.keys(context).sort(), ["canSave", "durationMs", "revision", "ring", "segmentStartMs", "waveStyle"]);
  assert.equal(context.durationMs, 12_000);
  assert.equal(context.segmentStartMs, 1000);
  assert.equal(context.waveStyle, "CLASSIC");
  assert.equal(context.canSave, true);
  assert.ok(!calls.includes(checkPath));
  assert.doesNotMatch(JSON.stringify(context), /private|sourceId|consentId|previewUrl|fixture-access/);

  placementFailure = { status: 503, reason: "COMMERCE_UNAVAILABLE" };
  const offline = await get();
  assert.equal(offline.status, 503);
  assert.deepEqual(await offline.json(), { code: "COMMERCE_UNAVAILABLE", error: "Memora couldn’t load the engraving settings for this ring. Try again shortly." });
  placementFailure = { status: 409, reason: "ENGRAVING_SPEC_MISSING" };
  const missing = await get();
  assert.equal(missing.status, 409);
  assert.equal((await missing.json()).code, "ENGRAVING_SPEC_MISSING");
  placementFailure = undefined;

  const input = { package: "SOUNDWAVE", orderId, ringId, versionId, revision: context.revision, segmentStartMs: 8400, waveStyle: "OSCILLOSCOPE" };
  calls.length = 0;
  assert.equal((await post(input, "https://elsewhere.test")).status, 403);
  assert.equal((await post({ ...input, rotationDeg: 4 })).status, 400);
  assert.deepEqual(calls, []);
  assert.equal((await post({ ...input, segmentStartMs: 9001 }).then((r) => r.json())).valid, false);
  assert.ok(!calls.includes(checkPath));
  const ready = await post(input);
  assert.deepEqual(await ready.json(), { valid: true });
  assert.equal(calls.filter((path) => path === checkPath).length, 1);
  assert.ok(calls.every((path) => !path.includes(secondRingId)));

  upstreamResult = { valid: false, violations: [{ code: "SEGMENT_OUT_OF_RANGE", message: "private error detail" }] };
  assert.deepEqual(await (await post(input)).json(), { valid: false, violations: ["Choose a three-second segment within the recording."] });
  calls.length = 0;
  recording = { ...wavecode, segmentStartMs: 2000 };
  assert.equal((await post(input)).status, 409);
  spec = { ...spec, ringItemVersionId: secondRingId };
  recording = wavecode;
  assert.equal((await post(input)).status, 409);
  assert.ok(!calls.includes(checkPath));
  owned = false;
  calls.length = 0;
  assert.equal((await post(input)).status, 409);
  assert.deepEqual(calls, [orderPath]);
  owned = true;
  orderStatus = "CANCELLED";
  assert.equal((await post(input)).status, 409);
  orderStatus = "DESIGN_IN_PROGRESS";
  spec = { ...placement, personalizationPackage: "SOUNDWAVE" };
  changeAfterCheck = () => { accepted = false; };
  assert.equal((await post(input)).status, 409);
});
