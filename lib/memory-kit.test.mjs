import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { createHash } from "node:crypto";
import { defaultMemoryCrop, memoryLayout, photoTransform } from "./memory-kit.ts";
import { projectMemoryPoster, updateMemoryPosterRows, validatePosterChanges } from "./memory-kit-contents.ts";
import { restorePosterDraft, transferPosterDraft } from "./memory-poster-draft.ts";
import { readMemoryContents } from "./memory-notes.ts";
import { encodeAccountSession, ACCOUNT_SESSION_COOKIE } from "../server/account/session.ts";
import { memorySignatureAsset } from "../server/account/memory-signature-storage.ts";
import { memoryPosterViewScope, sealMemoryView } from "../server/account/memory-view-token.ts";

const uuid = (number) => `0a000000-0000-4000-a000-${String(number).padStart(12, "0")}`;
const origin = "https://web.example";
const cardId = uuid(1);
const template = { id: uuid(2), name: "Letters of a Lifetime", kitTemplateId: "letters-of-a-lifetime", templateVersion: 1,
  theme: { primaryColor: "#68513B", backgroundColor: "#DED0B4", textColor: "#312317" }, signatureVisible: true };
const memoryItem = (index, input) => ({ id: uuid(index + 10), memoryCardId: cardId, status: "ACTIVE", sortOrder: index, ...input });
const initial = [
  memoryItem(0, { contentType: "TEXT", textContent: "Original", layoutJson: '{"field":"title"}' }),
  memoryItem(1, { contentType: "TEXT", textContent: "Legacy note" }),
  memoryItem(2, { contentType: "TEXT", textContent: "For another template", layoutJson: '{"field":"recipientName"}' }),
  memoryItem(3, { contentType: "AUDIO", assetKey: `memories/${cardId}/existing.mp3`, status: "HIDDEN" }),
];
const contents = (items = initial, revision = "100") => readMemoryContents({ data: { cardId, template, items, revision } }, cardId);

test("the owner editor includes a verified engraving while an existing shared poster honors its stored choice", () => {
  const timestamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
  const expiresAt = Date.now() + 60_000;
  const artwork = { kind: "SOUNDWAVE", expiresAt: new Date(expiresAt).toISOString(),
    svgUrl: `https://storage.memora.style/memora-personalization/personalization/soundwave/${uuid(4)}/rings/${uuid(5)}/wavecode.svg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=${"a".repeat(64)}&X-Amz-Date=${timestamp}&X-Amz-Expires=300` };
  const legacy = { ...template, signatureVisible: false };
  assert.equal(memorySignatureAsset(legacy, artwork, expiresAt), undefined);
  assert.equal(memorySignatureAsset(legacy, artwork, expiresAt, "owner")?.view.kind, "SOUNDWAVE");
  assert.equal(memorySignatureAsset(template, artwork, expiresAt)?.view.kind, "SOUNDWAVE");
});

test("owner Memory plays the entire authorized SoundWave source, with PIN and current consent checked on each read", async (t) => {
  const secret = Buffer.alloc(32, 9);
  const storage = "https://storage.memora.style";
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: "https://fixture.example/api/v1", MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"),
    MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN: storage };
  const before = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => Object.entries(before).forEach(([key, value]) => value === undefined ? delete process.env[key] : process.env[key] = value));
  const route = await import("../app/api/account/memory/experience/route.ts");
  const until = Date.now() + 90_000;
  const session = encodeAccountSession({ accessToken: "memory-test", accessExpiresAt: until, expiresAt: until,
    cookies: [{ name: "refresh", value: "fixture", httpOnly: true, path: "/api/v1/auth" }] }, secret);
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${session}`;
  const ringId = uuid(3), orderId = uuid(4), sourceId = uuid(7), pinProof = "a".repeat(64);
  const date = "2026-01-01T00:00:00Z";
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
  const raw = `${storage}/memora-personalization/personalization/soundwave/${orderId}/uploads/${sourceId}/raw.wav?X-Amz-Signature=${pinProof}&X-Amz-Date=${stamp}&X-Amz-Expires=300`;
  const fullRecording = Buffer.from("verified original recording bytes");
  let consentActive = true;
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    const reply = (data) => Response.json({ statusCode: 200, data });
    if (url.origin === storage) {
      assert.equal(url.href, raw);
      assert.equal(init.credentials, "omit");
      return new Response(fullRecording, { headers: { "Content-Type": "audio/wav", "Content-Length": String(fullRecording.length) } });
    }
    assert.equal(init.headers.Authorization, "Bearer memory-test");
    if (url.pathname.endsWith(`/memory/cards/${cardId}`)) return reply({ id: cardId, ringItemId: ringId, status: "ACTIVE",
      isOwner: true, isLocked: false, hasPin: true, template, createdAt: date });
    if (url.pathname.endsWith("/contents/unlock")) return reply({ unlockToken: pinProof, expiresInSeconds: 60 });
    if (url.pathname.endsWith("/contents")) return new Response(null, { status: init.headers["X-Memory-Unlock"] === pinProof ? 200 : 403 });
    if (url.pathname.endsWith(`/orders/${orderId}`)) return reply({ id: orderId, orderNo: "MEMORA-1", status: "COMPLETED",
      createdAt: date, updatedAt: date, items: [{ id: ringId, itemNo: 1, templateName: "Bar", currentVersionId: uuid(5), versionNo: 1,
        memoryEnabled: true, personalizationPackage: "SOUNDWAVE" }] });
    if (url.pathname.endsWith("/personalization-sources")) return reply([{ sourceId, sourceType: "SOUNDWAVE", status: "READY",
      acceptedAt: date, ringItemIds: [ringId], bindingMode: "SEPARATE" }]);
    if (url.pathname.endsWith("/consents")) return reply({ items: [{ consentId: uuid(6), orderId, consentType: "SOUNDWAVE_PROCESSING",
      status: consentActive ? "ACCEPTED" : "REVOKED", acceptedAt: date, revokedAt: consentActive ? null : date, ringItemIds: [ringId] }] });
    if (url.pathname.endsWith(`/personalization-sources/${sourceId}/wavecode`)) return reply({ rawAudioUrl: raw,
      segmentAudioUrl: raw.replace("/raw.wav", "/segment.wav") });
    assert.fail(`Unexpected Gateway path ${url.pathname}`);
  });
  const endpoint = `${origin}/api/account/memory/experience?card=${cardId}&order=${orderId}`;
  assert.deepEqual(await (await route.GET(new Request(endpoint, { headers: { Cookie: cookie } }))).json(), { state: "locked" });
  const track = `${endpoint}&view=audio`;
  assert.equal((await route.GET(new Request(track, { headers: { Cookie: cookie } }))).status, 403);
  const posterProof = (id, expiresAt = until, hash = createHash("sha256").update("memory-test").digest("hex")) =>
    sealMemoryView({ cardId: id, sessionHash: hash, expiresAt, unlockToken: pinProof }, secret, memoryPosterViewScope);
  const fromPoster = (target, proof) => route.GET(new Request(target, { headers: { Cookie: cookie, "X-Memory-Poster-View": proof } }));
  const authorized = await (await fromPoster(endpoint, posterProof(cardId))).json();
  assert.equal(authorized.audio, true);
  assert.equal(authorized.view.expiresAt, until);
  for (const invalid of [posterProof(uuid(8)), posterProof(cardId, Date.now() - 10), posterProof(cardId, until, "another-account")]) {
    assert.deepEqual(await (await fromPoster(endpoint, invalid)).json(), { state: "locked" });
  }
  assert.equal((await fromPoster(track, posterProof(cardId))).status, 403);
  const unlocked = await route.POST(new Request(endpoint, { method: "POST", headers: { Cookie: cookie, Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ pin: "123456" }) }));
  const data = await unlocked.json();
  assert.equal(data.audio, true);
  assert.doesNotMatch(JSON.stringify(data), /storage\.memora\.style/);
  const getAudio = () => route.GET(new Request(track, { headers: { Cookie: cookie, "X-Memory-AR-View": data.view.view } }));
  const audio = await getAudio();
  assert.equal(audio.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(Buffer.from(await audio.arrayBuffer()), fullRecording);
  consentActive = false;
  assert.equal((await getAudio()).status, 404);
});

test("a template switch carries matching unsaved text, photos and crops without repurposing extra fields", () => {
  const file = new File(["photo"], "memory.webp", { type: "image/webp" });
  const crop = { x: 15, y: -30, scale: 1.5 };
  const source = {
    text: { title: { value: "Gửi em", baseline: "Old title" }, recipientName: { value: "Linh", baseline: "" },
      message: { value: "", baseline: "Previous message" } },
    photos: { photo_main: { value: { file, crop }, baseline: uuid(19) },
      photo_2: { value: { crop }, baseline: uuid(20) } },
  };
  const layout = memoryLayout({ kitTemplateId: "sobre-mi", templateVersion: 1 });
  const { draft, omitted } = transferPosterDraft(source, layout);
  assert.equal(omitted, 2);
  const next = restorePosterDraft({ text: { title: "Old title", message: "Previous message" }, photos: {
    photo_main: { id: uuid(19), crop: defaultMemoryCrop },
  } }, draft);
  assert.deepEqual(next.text, { title: "Gửi em", message: "" });
  assert.deepEqual(next.photos, { photo_main: { file, crop } });
  assert.equal(next.skippedPhotos, 0);
  assert.equal(transferPosterDraft(source, undefined).omitted, 5);
});

test("a carried crop or removal cannot affect a different saved photo", () => {
  const draft = { text: { title: { value: "Draft", baseline: "Old" } }, photos: {
    photo_main: { value: null, baseline: uuid(19) },
    photo_2: { value: { crop: { x: 0, y: 20, scale: 1.4 } }, baseline: uuid(20) },
  } };
  const next = restorePosterDraft({ text: { title: "Other tab" }, photos: {
    photo_main: { id: uuid(21), crop: defaultMemoryCrop }, photo_2: { id: uuid(20), crop: defaultMemoryCrop },
  } }, draft);
  assert.equal(next.skippedPhotos, 1);
  assert.equal(next.textChangedElsewhere, true);
  assert.deepEqual(next.photos, { photo_2: draft.photos.photo_2.value });
  const matching = restorePosterDraft({ text: { title: "Old" }, photos: {
    photo_main: { id: uuid(19), crop: defaultMemoryCrop }, photo_2: { id: uuid(20), crop: defaultMemoryCrop },
  } }, draft);
  assert.equal(matching.photos.photo_main, null);
});

test("Memory v1 uses versioned kit layers and omits the poster awaiting original assets", () => {
  const ids = ["sobre-mi", "pocket-sunshine", "letters-of-a-lifetime", "somewhere-with-you", "unsent-letters", "silent-moments"];
  for (const id of ids) {
    const layout = memoryLayout({ kitTemplateId: id, templateVersion: 1 });
    const path = new URL(`../public/memory-kit/v1/${id}/`, import.meta.url);
    assert.equal(layout.canvas.width / layout.canvas.height, 3 / 4);
    for (const asset of [layout.signature.asset, ...layout.layers.map((layer) => layer.asset ?? layer.maskPng)]) {
      assert.ok(existsSync(new URL(asset, path)));
      assert.doesNotMatch(asset, /demo/);
    }
    assert.equal(memoryLayout({ kitTemplateId: id, templateVersion: 2 }), undefined);
  }
  assert.equal(memoryLayout({ kitTemplateId: "always-with-me", templateVersion: 1 }), undefined);
  const layout = memoryLayout(template);
  assert.deepEqual(layout.layers.map(({ type }) => type), ["static", "photo", "static", "photo", "static"]);
  assert.ok(photoTransform(695, 567, -5.1, { x: 100, y: -100, scale: 2 }).zoom > 2);
});

test("Updating poster fields and a photo preserves other templates, legacy contents and hidden media", () => {
  const picked = memoryItem(4, { contentType: "IMAGE", assetKey: `memories/${cardId}/old.webp`, layoutJson: '{"slot":"photo_main"}' });
  const source = contents([...initial, picked]);
  const data = projectMemoryPoster(source, new Set([picked.id]));
  assert.deepEqual(data, { text: { title: "Original" }, photos: { photo_main: { id: picked.id, crop: defaultMemoryCrop } } });
  const layout = memoryLayout(template);
  const update = { templateId: template.id, templateVersion: 1, revision: "100", text: { title: "A\u0301nh", message: "e\u0301".repeat(200) },
    photos: { photo_main: { crop: { x: 10, y: 0, scale: 2 }, replace: false }, photo_2: { crop: defaultMemoryCrop, replace: true } } };
  assert.equal(validatePosterChanges(update, layout), undefined);
  assert.deepEqual(validatePosterChanges({ ...update, text: { message: "e\u0301".repeat(201) } }, layout), { field: "message" });
  const rows = updateMemoryPosterRows(source, update, new Map([["photo_2", `memories/${cardId}/new.webp`]]));
  assert.equal(rows[0].textContent, "Ánh");
  assert.equal(rows[1].textContent, "Legacy note");
  assert.equal(rows[2].layoutJson, '{"field":"recipientName"}');
  assert.equal(rows[3].status, "HIDDEN");
  assert.equal(rows[4].assetKey, picked.assetKey);
  assert.equal(JSON.parse(rows[4].layoutJson).crop.scale, 2);
  assert.equal(rows.at(-1).assetKey, `memories/${cardId}/new.webp`);
  const removed = updateMemoryPosterRows(source, { ...update, text: { title: "" }, photos: { photo_main: null } }, new Map());
  assert.deepEqual(removed.map(({ id }) => id), initial.slice(1).map(({ id }) => id));
});

test("Pending Memory poster can save through an owner-bound revision and refuses stale or cross-origin changes", async (t) => {
  const secret = Buffer.alloc(32, 9);
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: "https://fixture.example/api/v1", MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex") };
  const before = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => Object.entries(before).forEach(([key, value]) => value === undefined ? delete process.env[key] : process.env[key] = value));
  const route = await import("../app/api/account/memory/poster/route.ts");
  const until = Date.now() + 90_000;
  const token = encodeAccountSession({ accessToken: "poster-test", accessExpiresAt: until, expiresAt: until,
    cookies: [{ name: "refresh", value: "fixture", httpOnly: true, path: "/api/v1/auth" }] }, secret);
  const Cookie = `${ACCOUNT_SESSION_COOKIE}=${token}`;
  const orderId = uuid(4);
  const ringId = uuid(3);
  const endpoint = `${origin}/api/account/memory/poster?card=${cardId}&order=${orderId}`;
  let items = initial, revision = "100", writes = 0, owner = true, hasPin = false;
  let orderStatus = "AWAITING_P1", paymentStatus = "PENDING", orderRingId = ringId;
  const unlockToken = "a".repeat(64);
  const file = new File([readFileSync(new URL("../public/image/memory-card-01.jpg", import.meta.url))], "ring.jpg", { type: "image/jpeg" });
  const selectedFile = new File([file, Buffer.from("camera metadata footer")], file.name, { type: file.type });
  const key = `memories/${cardId}/1764518400000-a1b2c3d4/photo.jpg`;
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
  const signed = `https://storage.memora.style/memora-memory/${key}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=${"a".repeat(64)}&X-Amz-Date=${stamp}&X-Amz-Expires=300`;
  const svgUrl = `https://storage.memora.style/memora-personalization/personalization/soundwave/${orderId}/rings/${uuid(9)}/wavecode.svg?${new URL(signed).searchParams}`;
  const draftUrl = `https://storage.memora.style/memora-personalization/personalization/fingerprint/${orderId}/selected/${uuid(10)}/fingerprint.svg?${new URL(signed).searchParams}`;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect x="1" y="1" width="2" height="4"/></svg>';
  let signatureMarkup = svg;
  const signatureArtwork = { kind: "SOUNDWAVE", svgUrl, expiresAt: new Date(Date.now() + 300_000).toISOString() };
  let official = true, draftPlacement = true, placementHash = "b".repeat(64);
  let invalidatePlacementOnRead = false;
  let uploads = 0;
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    const path = url.pathname;
    if (url.origin === "https://storage.memora.style") {
      if (url.href === draftUrl) {
        if (invalidatePlacementOnRead) placementHash = "c".repeat(64);
        return new Response(signatureMarkup, { headers: { "Content-Type": "image/svg+xml" } });
      }
      if (url.href === svgUrl) return new Response(signatureMarkup, { headers: { "Content-Type": "image/svg+xml" } });
      assert.equal(url.href, signed);
      assert.equal(init.method, "PUT");
      assert.equal(init.body.byteLength, file.size);
      uploads++;
      return new Response(null, { status: 200 });
    }
    assert.equal(init.headers.Authorization, "Bearer poster-test");
    if (path.endsWith("/orders")) return Response.json({ statusCode: 200, data: [{ id: orderId, orderNo: "MEMORA-1", status: orderStatus, itemsCount: 1,
      totalAmount: 100, currency: "VND", createdAt: "2026-01-01T00:00:00Z" }], meta: { page: 1, totalPages: 1 } });
    if (path.endsWith(`/orders/${orderId}`)) return Response.json({ statusCode: 200, data: { id: orderId, orderNo: "MEMORA-1", status: orderStatus,
      createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", items: [
        { id: orderRingId, itemNo: 1, templateName: "Signet", currentVersionId: uuid(5), versionNo: 1,
          memoryEnabled: true, personalizationPackage: "FINGERPRINT" },
      ] } });
    if (path.endsWith(`/orders/${orderId}/payments`)) return paymentStatus === "SESSION_EXPIRED" ? new Response(null, { status: 401 }) : Response.json({ statusCode: 200, data: [
      { id: uuid(6), orderId, transactionType: "PAYMENT", paymentStage: "DEPOSIT_P1", amount: 100, currency: "VND",
        status: paymentStatus, requestedAt: "2026-01-01T00:00:00Z" },
    ] });
    if (path.endsWith(`/orders/${orderId}/items/${ringId}/placement`)) return Response.json({ statusCode: 200, data: {
      ringItemId: ringId, ringItemVersionId: uuid(5), versionStatus: "DRAFT", sourceId: uuid(10),
      placement: draftPlacement ? { placementHash } : null,
      preview: draftPlacement ? { svgUrl: draftUrl, expiresInSeconds: 300, ringItemVersionId: uuid(5), placementHash } : undefined,
    } });
    if (path.endsWith("/media/initiate")) {
      assert.deepEqual(JSON.parse(init.body), { fileName: "photo.jpg", fileSize: file.size, contentType: "image/jpeg" });
      return Response.json({ statusCode: 200, data: { assetKey: key, uploadUrl: signed, expiresAt: new Date(Date.now() + 300_000).toISOString() } });
    }
    if (path.endsWith("/unlock")) return Response.json({ data: { unlockToken, expiresInSeconds: 60 } });
    if (!path.endsWith("/contents")) return Response.json({ data: { id: cardId, ringItemId: uuid(3), isOwner: owner,
      isLocked: false, hasPin, status: "PENDING", template, createdAt: "2026-01-01T00:00:00Z" } });
    if (hasPin) assert.equal(init.headers["X-Memory-Unlock"], unlockToken);
    if (init.method === "GET") return Response.json({ data: { cardId, items, revision, template: { ...template, signatureArtwork: official ? signatureArtwork : undefined } } });
    const body = JSON.parse(init.body);
    assert.equal(body.expectedRevision, revision);
    assert.equal(body.items.find(({ contentType }) => contentType === "AUDIO").status, "HIDDEN");
    assert.equal(body.items.find(({ contentType }) => contentType === "IMAGE").assetKey, key);
    writes++;
    items = body.items.map((item, index) => ({ ...item, id: uuid(index + 100), memoryCardId: cardId, ...(item.contentType === "IMAGE" && { assetUrl: signed }) }));
    revision = "101";
    throw new TypeError("Connection lost after Gateway committed the save");
  });
  const card = async () => (await route.GET(new Request(endpoint, { headers: { Cookie } }))).json();
  const put = async (view, requestOrigin = origin) => {
    const body = new FormData();
    body.set("changes", JSON.stringify({ templateId: template.id, templateVersion: 1, revision: "100", text: { title: "Our memory" },
      photos: { photo_main: { crop: defaultMemoryCrop, replace: true } } }));
    body.set("photo_main", selectedFile);
    return route.PUT(new Request(endpoint, { method: "PUT", headers: { Cookie, Origin: requestOrigin, "X-Memory-Poster-View": view }, body }));
  };
  const templates = await import("../app/api/account/memory/templates/route.ts");
  const choose = () => templates.PUT(new Request(`${origin}/api/account/memory/templates`, { method: "PUT",
    headers: { Cookie, Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ cardId, orderId, templateId: template.id, templateVersion: 1 }) }));
  const entrance = await import("../app/api/account/memory/route.ts");
  const entry = async (order = `&order=${orderId}`) => (await entrance.GET(new Request(`${origin}/api/account/memory?card=${cardId}${order}`, { headers: { Cookie } }))).json();
  assert.equal((await entry("")).editAccess, "awaiting-payment");
  assert.equal((await entry()).editAccess, "awaiting-payment");
  assert.equal((await route.GET(new Request(endpoint, { headers: { Cookie } }))).status, 409);
  assert.equal((await choose()).status, 409);
  orderStatus = "DESIGN_IN_PROGRESS";
  assert.equal((await entry()).editAccess, "awaiting-payment");
  paymentStatus = "SESSION_EXPIRED";
  assert.equal((await entrance.GET(new Request(`${origin}/api/account/memory?card=${cardId}&order=${orderId}`, { headers: { Cookie } }))).status, 401);
  assert.equal((await route.GET(new Request(endpoint, { headers: { Cookie } }))).status, 401);
  assert.equal((await choose()).status, 401);
  paymentStatus = "SUCCEEDED";
  orderRingId = uuid(7);
  assert.equal((await entry()).editAccess, "restricted");
  assert.equal((await entry("")).editAccess, "open-order");
  orderRingId = ringId;
  assert.equal((await entry()).editAccess, "ready");
  const fromCards = await entry("");
  assert.equal(fromCards.editAccess, "ready");
  assert.equal(fromCards.orderId, orderId);
  const signature = (view) => route.GET(new Request(endpoint + "&signature=1", { headers: { Cookie, "X-Memory-Poster-View": view } }));
  official = false;
  const draft = await card();
  assert.equal(draft.signature.kind, "FINGERPRINT");
  assert.equal(draft.signature.draft, true);
  assert.doesNotMatch(JSON.stringify(draft), /storage\.memora|fingerprint\.svg/);
  assert.equal(await (await signature(draft.view)).text(), svg);
  invalidatePlacementOnRead = true;
  assert.equal((await signature(draft.view)).status, 409);
  invalidatePlacementOnRead = false;
  draftPlacement = false;
  assert.equal((await card()).signature, undefined);
  official = true;
  orderStatus = "IN_PRODUCTION";
  const ready = await card();
  assert.equal(ready.poster.text.title, "Original");
  assert.equal(ready.signature.kind, "SOUNDWAVE");
  assert.doesNotMatch(JSON.stringify(ready), /storage\.memora|wavecode\.svg/);
  assert.equal((await signature("wrong-view")).status, 403);
  const image = await signature(ready.view);
  assert.equal(await image.text(), svg);
  assert.equal(image.headers.get("Content-Security-Policy"), "default-src 'none'; sandbox");
  signatureMarkup = `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Rendered artwork -->\n${svg}`;
  assert.equal(await (await signature(ready.view)).text(), svg);
  signatureMarkup = svg.replace("<rect ", '<rect onload="alert(1)" ');
  assert.equal((await signature(ready.view)).status, 404);
  signatureMarkup = svg;
  const freshClock = t.mock.method(Date, "now", () => ready.signature.expiresAt + 1);
  assert.equal((await signature(ready.view)).status, 401);
  freshClock.mock.restore();
  assert.equal((await put(ready.view, "https://other.example")).status, 403);
  assert.equal((await put("wrong-view")).status, 403);
  const saved = await put(ready.view);
  assert.equal(saved.status, 200);
  const savedData = await saved.json();
  assert.equal(savedData.poster.text.title, "Our memory");
  assert.deepEqual(savedData.poster.photos.photo_main.crop, defaultMemoryCrop);
  assert.equal(JSON.stringify(savedData).includes(key), false);
  assert.equal((await put(ready.view)).status, 409);
  assert.equal(writes, 1);
  assert.equal(uploads, 1);
  hasPin = true;
  assert.deepEqual(await card(), { state: "locked" });
  const unlocked = await route.POST(new Request(endpoint, { method: "POST", headers: { Cookie, Origin: origin, "Content-Type": "application/json" }, body: '{"pin":"1234"}' }));
  assert.equal((await unlocked.json()).state, "ready");
  owner = false;
  assert.equal((await route.GET(new Request(endpoint, { headers: { Cookie } }))).status, 404);
});
