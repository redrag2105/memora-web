import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { GET, POST } from "../app/api/account/memory/photo/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const cardId = "280cf5ac-55cb-42f6-b2e5-cc50231e3721";
const photoId = "869285a5-d3fc-4678-bd79-dcb74e032ce0";
const differentId = "02fac54a-bd75-4ec5-b460-132c538d03c0";
const time = "2026-12-07T03:00:00.000Z";
const path = "/memory/cards/" + cardId;
const origin = "https://store.example.test";
const api = "https://api.example.test/api/v1";
const route = origin + "/api/account/memory/photo?card=" + cardId;
const storage = "https://storage.memora.style";
const key = "memories/" + cardId + "/1796612400000-aaaaaaaa/photo.jpg";
const previousKey = "memories/" + cardId + "/1796612300000-abcdabcd/photo.jpg";
const signed = "?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=" + "a".repeat(64) +
  "&X-Amz-Date=20261207T030000Z&X-Amz-Expires=900";
const url = storage + "/memora-memory/" + key + signed;
const photo = Buffer.from([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 255, 217]);

function configure(t) {
  const secret = randomBytes(32);
  t.mock.timers.enable({ apis: ["Date"], now: new Date(time) });
  const env = {
    MEMORA_PRODUCTION: "true", MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_API_BASE_URL: api,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"),
  };
  for (const [name, value] of Object.entries(env)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => previous === undefined ? delete process.env[name] : process.env[name] = previous);
  }
  const cookie = (accessToken) => ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken, accessExpiresAt: Date.now() + 3_600_000, expiresAt: Date.now() + 3_600_000,
    cookies: [{ name: "refresh", value: "fixture", path: "/api/v1/auth/refresh", httpOnly: true }],
  }, secret);
  const state = { owner: true, hasPin: false, revision: "50", items: [], writes: [], offerUrl: url, assetKey: key };
  const envelope = (data) => Response.json({ data, statusCode: 200 });
  t.mock.method(globalThis, "fetch", async (requestUrl, init) => {
    const headers = new Headers(init.headers);
    const method = init.method ?? "GET";
    assert.equal(init.redirect, "error");
    assert.equal(init.credentials, "omit");
    assert.equal(headers.get("Cookie"), null);
    if (requestUrl.startsWith(storage)) {
      assert.equal(requestUrl, url);
      assert.equal(headers.get("Authorization"), null);
      if (method === "PUT") {
        state.writes.push("storage PUT");
        assert.equal(headers.get("Content-Type"), "image/jpeg");
        assert.deepEqual(Buffer.from(init.body), photo);
        if (state.concurrent) state.revision = "51";
        return new Response(null, { status: 200 });
      }
      return new Response(photo, { headers: { "Content-Type": "image/jpeg" } });
    }
    const upstream = requestUrl.slice(api.length);
    assert.match(headers.get("Authorization") ?? "", /^Bearer (owner|different)$/);
    if (upstream === path) return envelope({
      id: cardId, ringItemId: differentId, status: "ACTIVE", hasPin: state.hasPin, isOwner: state.owner, createdAt: time,
    });
    if (upstream === path + "/media/initiate") {
      assert.equal(method, "POST");
      assert.deepEqual(JSON.parse(init.body), { fileName: "photo.jpg", contentType: "image/jpeg", fileSize: photo.length });
      state.writes.push("offer");
      return envelope({ assetKey: state.assetKey, uploadUrl: state.offerUrl, expiresAt: "2026-12-07T03:15:00.000Z" });
    }
    if (upstream === path + "/contents") {
      if (method === "GET") return envelope({ cardId, items: state.items, revision: state.revision });
      assert.equal(method, "PUT");
      assert.deepEqual(JSON.parse(init.body), state.expectedWrite ??
        { expectedRevision: "50", items: [{ contentType: "IMAGE", status: "ACTIVE", assetKey: key, sortOrder: 0 }] });
      state.writes.push("contents PUT");
      const items = state.expectedWrite?.items ?? [{ contentType: "IMAGE", status: "ACTIVE", assetKey: key, sortOrder: 0 }];
      const saved = items.map((item, index) => ({ ...item, id: item.assetKey === key ? photoId : state.items[index].id,
        memoryCardId: cardId }));
      state.revision = "51";
      state.items = (state.dropPriorItem ? saved.slice(1) : saved).map((item) => item.assetKey === key ? { ...item, assetUrl: url } : item);
      if (state.dropReceipt) throw new Error("Interrupted response");
      return envelope({ success: true, items: saved, revision: state.revision });
    }
    assert.fail("Unexpected upstream " + requestUrl);
  });
  return { state, owner: cookie("owner"), different: cookie("different") };
}

function request(cookie, options = {}) {
  const { image, snapshot, bytes = photo, type = "image/jpeg", from = origin } = options;
  return new Request(route + (image ? "&image=" + image : ""), { method: snapshot ? "POST" : "GET",
    headers: { Origin: from, Cookie: cookie, Authorization: "Bearer spoofed",
      ...(snapshot && { "Content-Type": type, "X-Memory-Photo-Review": snapshot }) },
    ...(snapshot && { body: bytes }),
  });
}

test("the owned empty card attaches one photo with exact revision and privately serves the matching raster", async (t) => {
  const { state, owner } = configure(t);
  const ready = await GET(request(owner));
  const { snapshot } = await ready.json();
  assert.match(snapshot, /^[a-f0-9]{64}$/);
  const response = await POST(request(owner, { snapshot }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { state: "photo", cardId, photoId });
  assert.deepEqual(state.writes, ["offer", "storage PUT", "contents PUT"]);
  const read = await GET(request(owner, { image: photoId }));
  assert.equal(read.headers.get("Cache-Control"), "private, no-store");
  assert.equal(read.headers.get("Content-Type"), "image/jpeg");
  assert.equal(read.headers.get("X-Content-Type-Options"), "nosniff");
  assert.deepEqual(Buffer.from(await read.arrayBuffer()), photo);
  assert.equal((await GET(request(owner, { image: differentId }))).status, 404);
  state.hasPin = true;
  assert.equal((await GET(request(owner, { image: photoId }))).status, 409);
});

test("rejects review from another session, foreign origin, wrong format, or stale contents before reserving storage", async (t) => {
  const { state, owner, different } = configure(t);
  const { snapshot } = await (await GET(request(owner))).json();
  assert.equal((await POST(request(different, { snapshot }))).status, 409);
  assert.equal((await POST(request(owner, { snapshot, from: "https://cross-origin.test" }))).status, 403);
  assert.equal((await POST(request(owner, { snapshot, type: "image/png" }))).status, 422);
  state.items = [{ id: photoId, memoryCardId: cardId, contentType: "TEXT", status: "ACTIVE", textContent: "Other device", sortOrder: 0 }];
  state.revision = "51";
  assert.equal((await POST(request(owner, { snapshot }))).status, 409);
  assert.equal((await (await GET(request(owner))).json()).state, "ready");
  state.items[0].contentType = "VIDEO";
  assert.equal((await (await GET(request(owner))).json()).state, "unavailable");
  assert.deepEqual(state.writes, []);
});

test("a different storage key is rejected and concurrent content blocks attachment after upload", async (t) => {
  const { state, owner } = configure(t);
  const { snapshot } = await (await GET(request(owner))).json();
  state.offerUrl = url.replace(cardId, differentId);
  assert.equal((await POST(request(owner, { snapshot }))).status, 502);
  assert.deepEqual(state.writes, ["offer"]);
  state.offerUrl = url;
  state.concurrent = true;
  assert.equal((await POST(request(owner, { snapshot }))).status, 409);
  assert.deepEqual(state.writes, ["offer", "offer", "storage PUT"]);
});

test("a dropped commit receipt is recovered only by the exact new asset and revision", async (t) => {
  const { state, owner } = configure(t);
  const { snapshot } = await (await GET(request(owner))).json();
  state.dropReceipt = true;
  assert.deepEqual(await (await POST(request(owner, { snapshot }))).json(), { state: "photo", cardId, photoId });
  assert.deepEqual(state.writes, ["offer", "storage PUT", "contents PUT"]);
});

test("appends after existing notes and captioned photos only if all prior contents survive", async (t) => {
  for (const dropPriorItem of [false, true]) await t.test(`prior items ${dropPriorItem ? "missing" : "intact"}`, async (t) => {
    const { state, owner } = configure(t);
    const prior = [
      { contentType: "TEXT", status: "HIDDEN", sortOrder: 2, title: "A note", textContent: "Our first trip" },
      { contentType: "IMAGE", status: "ACTIVE", sortOrder: 7, title: "Together", textContent: "At the beach", assetKey: previousKey },
    ];
    state.items = prior.map((item, index) => ({ ...item, id: index ? differentId : cardId, memoryCardId: cardId }));
    state.expectedWrite = { expectedRevision: "50", items: [...prior, { contentType: "IMAGE", status: "ACTIVE", sortOrder: 8, assetKey: key }] };
    state.dropPriorItem = dropPriorItem;
    const review = await (await GET(request(owner))).json();
    assert.equal(review.state, "ready");
    assert.equal(review.existingPhotos, 1);
    const saved = await POST(request(owner, { snapshot: review.snapshot }));
    assert.equal(saved.status, dropPriorItem ? 502 : 200);
    assert.deepEqual(state.writes, ["offer", "storage PUT", "contents PUT"]);
    if (!dropPriorItem) {
      assert.deepEqual(await saved.json(), { state: "photo", cardId, photoId });
      assert.equal((await GET(request(owner, { image: photoId }))).status, 200);
    }
  });
});
