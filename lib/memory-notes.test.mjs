import assert from "node:assert/strict";
import test from "node:test";
import * as notesRoute from "../app/api/account/memory/notes/route.ts";
import { readMemoryNotes } from "./memory-notes.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const cardId = "0bbdc53c-b9a2-4dd7-92b6-1ae0bd164b82";
const { GET, POST } = notesRoute;
const differentCard = "988eef11-6b68-44f1-b5bc-9245ca50804a";
const path = `/api/v1/memory/cards/${cardId}`;
const card = {
  id: cardId, ringItemId: "b58b03cb-1bd9-4d94-945e-cc74ff0bec2a", status: "ACTIVE",
  hasPin: false, isLocked: false, isOwner: true, createdAt: "2026-12-01T12:00:00Z",
};
const note = {
  id: "4e76d369-a3c6-45e5-a463-6740f1dd4ea2", memoryCardId: cardId, contentType: "TEXT", status: "ACTIVE",
  title: "Our first walk", textContent: "Đà Lạt\n2019", sortOrder: 2, layoutJson: "private-layout",
};
const image = {
  id: "45af2418-6462-4859-90d3-12098dbc415b", memoryCardId: cardId, contentType: "IMAGE", status: "ACTIVE",
  assetUrl: "https://private.example/memory?token=not-for-browser", assetKey: "private-key", sortOrder: 0,
};
const hidden = { ...note, id: "0d686479-a990-432f-9eda-39c76784b323", status: "HIDDEN", textContent: "A hidden note" };
const laterAdded = { ...note, id: "5d615a3d-dc63-4109-998a-d4a946d13d39", sortOrder: 1, title: undefined, textContent: "Memories" };
const contents = { cardId, items: [note, image, hidden, laterAdded] };
const projected = { cardId, notes: [
  { id: laterAdded.id, title: undefined, text: laterAdded.textContent },
  { id: note.id, title: note.title, text: note.textContent },
] };

test("saved notes project only active text in BE sort order, with exact card and item IDs", () => {
  assert.deepEqual(readMemoryNotes({ data: contents }, cardId), projected);
  assert.throws(() => readMemoryNotes({ data: { ...contents, cardId: differentCard } }, cardId));
  assert.throws(() => readMemoryNotes({ data: { cardId, items: [{ ...note, memoryCardId: differentCard }] } }, cardId));
  assert.throws(() => readMemoryNotes({ data: { cardId, items: [{ ...image, memoryCardId: differentCard }] } }, cardId));
  assert.throws(() => readMemoryNotes({ data: { cardId, items: [note, note] } }, cardId));
  assert.throws(() => readMemoryNotes({ data: { cardId, items: [{ ...note, textContent: "x".repeat(32_001) }] } }, cardId));
  assert.throws(() => readMemoryNotes({ data: { cardId, items: [{ ...note, textContent: "\n " }] } }, cardId));
  assert.throws(() => readMemoryNotes({ data: { cardId, items: [{ ...note, title: "x".repeat(201) }] } }, cardId));
  assert.deepEqual(readMemoryNotes({ data: { cardId } }, cardId), { cardId, notes: [] });
  assert.equal(readMemoryNotes({ data: { cardId, items: [{ ...note, sortOrder: undefined }] } }, cardId).notes[0].id, note.id);
});

test("notes route refuses protected cards and rechecks that the signed-in customer still owns an active unpinned card", async (t) => {
  const key = Buffer.alloc(32, 72);
  const settings = {
    MEMORA_ACCOUNT_API_BASE_URL: "https://fixture.example/api/v1",
    MEMORA_ACCOUNT_SESSION_SECRET: key.toString("hex"),
    MEMORA_ACCOUNT_MEMORY_NOTES: "false",
  };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const calls = [];
  let detail = card;
  let detailAfter;
  let contentsStatus = 200;
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    calls.push(url.pathname);
    assert.equal(url.origin, "https://fixture.example");
    assert.equal(url.search, "");
    assert.equal(init.headers.Authorization, "Bearer fixture-token");
    assert.equal(init.headers.Cookie, undefined);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    if (url.pathname === path) return Response.json({ data: calls.at(-2) === `${path}/contents` ? detailAfter ?? detail : detail });
    assert.equal(url.pathname, `${path}/contents`);
    return Response.json({ data: contents }, { status: contentsStatus });
  });

  const now = Date.now();
  const session = {
    accessToken: "fixture-token", accessExpiresAt: now + 60_000, expiresAt: now + 60_000,
    cookies: [{ name: "upstream_refresh", value: "fixture-refresh", httpOnly: true, path: "/api/v1/auth" }],
  };
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession(session, key)}`;
  const request = (query = `?card=${cardId}`, auth = cookie) => GET(new Request(`https://web.example/api/account/memory/notes${query}`, { headers: auth ? { Cookie: auth } : {} }));

  delete process.env.MEMORA_ACCOUNT_API_BASE_URL;
  assert.equal((await request()).status, 404);
  process.env.MEMORA_ACCOUNT_API_BASE_URL = settings.MEMORA_ACCOUNT_API_BASE_URL;
  assert.equal((await request(undefined, "")).status, 401);
  assert.equal((await request(`?card=${cardId}&pin=1234`)).status, 400);
  assert.equal((await request(`?card=${cardId}&card=${cardId}`)).status, 400);
  assert.deepEqual(calls, []);

  for (const [change, status] of [
    [{ isOwner: false }, 404], [{ id: differentCard }, 404], [{ status: "PENDING" }, 409],
    [{ status: "DISABLED" }, 409], [{ hasPin: true }, 409], [{ isLocked: true }, 409],
  ]) {
    detail = { ...card, ...change };
    assert.equal((await request()).status, status);
  }
  assert.deepEqual(calls.splice(0), Array(6).fill(path));

  detail = card;
  contentsStatus = 400;
  assert.equal((await request()).status, 409);
  assert.deepEqual(calls.splice(0), [path, `${path}/contents`]);
  contentsStatus = 200;

  detailAfter = { ...card, hasPin: true };
  const refused = await request();
  assert.equal(refused.status, 409);
  assert.doesNotMatch(await refused.text(), /Đà Lạt|not-for-browser/);
  assert.deepEqual(calls.splice(0), [path, `${path}/contents`, path]);

  detailAfter = undefined;
  const response = await request();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), JSON.parse(JSON.stringify(projected)));
  assert.deepEqual(calls, [path, `${path}/contents`, path]);
});

test("owner PIN unlock sends a single exact PIN attempt and keeps the resulting token and non-text contents server-side", async (t) => {
  const fixture = setupUnlock(t);
  const response = await fixture.submit();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("set-cookie"), null);
  const { expiresAt, ...notes } = await response.json();
  assert.deepEqual(notes, JSON.parse(JSON.stringify(projected)));
  assert.ok(Number.isSafeInteger(expiresAt) && expiresAt > Date.now() && expiresAt <= Date.now() + 900_000);
  assert.deepEqual(fixture.calls, [
    { path, method: "GET", unlock: null },
    { path: `${path}/contents/unlock`, method: "POST", body: { pin: "0042" }, unlock: null },
    { path: `${path}/contents`, method: "GET", unlock: fixture.token },
    { path, method: "GET", unlock: null },
  ]);
});

test("owner album serves only a supported photo for the exact active card and unlocked session", async (t) => {
  const fixture = setupUnlock(t);
  const assetKey = `memories/${cardId}/ring-photo.jpg`;
  const stamp = new Date().toISOString().replaceAll("-", "").replaceAll(":", "").slice(0, 15) + "Z";
  const assetUrl = `https://storage.memora.style/memora-memory/${assetKey}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=${"b".repeat(64)}&X-Amz-Date=${stamp}&X-Amz-Expires=900`;
  const savedImage = { ...image, title: "At the atelier", assetKey, assetUrl };
  fixture.contents = { cardId, items: [note, savedImage, hidden] };
  const bytes = Buffer.from([0xff, 0xd8, ...Array(14).fill(0), 0xff, 0xd9]);
  fixture.storage = () => new Response(bytes, { headers: { "Content-Type": "image/jpeg" } });

  const response = await fixture.submit();
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(data.photos.items, [{ id: image.id, title: "At the atelier" }]);
  assert.equal(data.notes.length, 1);
  assert.doesNotMatch(JSON.stringify(data), /ring-photo|storage\.memora|aaaaaaaaaaaaaaaa/);
  const view = data.photos.view;
  fixture.calls.length = 0;
  assert.equal((await fixture.photo(view + "a")).status, 404);
  assert.equal((await fixture.photo(view, { token: "other-session" })).status, 404);
  assert.equal((await fixture.photo(view, { card: differentCard })).status, 404);
  assert.equal(fixture.calls.length, 0);

  assert.equal((await fixture.photo(view, { id: hidden.id })).status, 404);
  const raster = await fixture.photo(view);
  assert.equal(raster.status, 200);
  assert.equal(raster.headers.get("cache-control"), "private, no-store");
  assert.equal(raster.headers.get("cross-origin-resource-policy"), "same-origin");
  assert.equal(raster.headers.get("content-type"), "image/jpeg");
  assert.deepEqual(Buffer.from(await raster.arrayBuffer()), bytes);
  assert.deepEqual(fixture.calls.slice(-4).map(({ path, unlock }) => [path, unlock]), [
    [path, null], [`${path}/contents`, fixture.token], [`${path}/contents`, fixture.token], [path, null],
  ]);

  fixture.storage = () => {
    fixture.after = { ...fixture.card, isOwner: false };
    return new Response(bytes, { headers: { "Content-Type": "image/jpeg" } });
  };
  const revoked = await fixture.photo(view);
  assert.equal(revoked.status, 404);
  assert.match(revoked.headers.get("content-type"), /^application\/json/);

  fixture.after = undefined;
  fixture.storage = () => {
    fixture.contents = { cardId, items: [note] };
    return new Response(bytes, { headers: { "Content-Type": "image/jpeg" } });
  };
  assert.equal((await fixture.photo(view)).status, 404);

  fixture.card = { ...fixture.card, hasPin: false };
  fixture.contents = { cardId, items: [savedImage] };
  const unpinned = await (await fixture.read()).json();
  assert.deepEqual(unpinned.photos.items, [{ id: image.id, title: "At the atelier" }]);
  assert.equal((await fixture.photo(view)).status, 409);
  fixture.card = { ...fixture.card, hasPin: true };
  assert.equal((await fixture.photo(unpinned.photos.view)).status, 409);
});

test("owner audio can seek using a private range and cannot be opened by a different account session", async (t) => {
  const fixture = setupUnlock(t);
  const assetKey = `memories/${cardId}/1761955200000-1234abcd/Recording.mp3`;
  const date = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const assetUrl = `https://storage.memora.style/memora-memory/${assetKey}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=${"b".repeat(64)}&X-Amz-Date=${date}&X-Amz-Expires=900`;
  fixture.contents = { cardId, items: [{ ...image, contentType: "AUDIO", assetKey, assetUrl, title: "A recording" }] };
  fixture.storage = (headers) => {
    assert.equal(headers.get("Range"), "bytes=3-6");
    return new Response("2222", { status: 206, headers: {
      "Content-Type": "audio/mpeg", "Content-Length": "4", "Content-Range": "bytes 3-6/20",
    } });
  };
  const unlocked = await fixture.submit();
  const cookie = unlocked.headers.get("set-cookie").split(";")[0];
  assert.match(unlocked.headers.get("set-cookie"), /HttpOnly; SameSite=Strict; Secure/);
  const presentation = await unlocked.json();
  assert.deepEqual(presentation.media, [{ id: image.id, kind: "AUDIO", title: "A recording" }]);
  assert.doesNotMatch(JSON.stringify(presentation), /assetUrl|storage\.memora|1234abcd/);
  assert.equal((await fixture.media(cookie, "other-account")).status, 404);
  assert.equal((await fixture.media("")).status, 404);
  const result = await fixture.media(cookie);
  assert.equal(result.status, 206);
  assert.equal(result.headers.get("content-range"), "bytes 3-6/20");
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.equal(await result.text(), "2222");
  fixture.after = { ...fixture.card, isOwner: false };
  assert.equal((await fixture.media(cookie)).status, 404);
});

test("owner PIN unlock refuses invalid requests and cards before recording a PIN attempt", async (t) => {
  const fixture = setupUnlock(t);
  assert.equal((await fixture.submit({ origin: "https://another.example" })).status, 403);
  assert.equal((await fixture.submit({ cookie: "" })).status, 401);
  assert.equal((await fixture.submit({ body: { cardId, pin: "0042", token: fixture.token } })).status, 400);
  assert.equal((await fixture.submit({ body: { cardId, pin: "abc" } })).status, 400);
  assert.equal((await fixture.submit({ query: "?pin=0042" })).status, 403);
  assert.deepEqual(fixture.calls, []);
  for (const [patch, status] of [
    [{ isOwner: false }, 404], [{ id: differentCard }, 404], [{ status: "PENDING" }, 409],
    [{ hasPin: false }, 409], [{ isLocked: true }, 409],
  ]) {
    fixture.card = { ...card, hasPin: true, ...patch };
    assert.equal((await fixture.submit()).status, status);
  }
  assert.equal(fixture.calls.length, 5);
  assert.ok(fixture.calls.every((call) => call.path === path));
});

test("owner PIN unlock withholds notes on wrong PIN, invalid receipt or lost card access and does not retry", async (t) => {
  const fixture = setupUnlock(t);
  fixture.unlockResponse = () => Response.json({ message: "private upstream PIN detail" }, { status: 400 });
  const wrong = await fixture.submit();
  assert.equal(wrong.status, 422);
  assert.doesNotMatch(await wrong.text(), /private/);
  assert.deepEqual(fixture.calls.splice(0).map(({ path }) => path), [path, `${path}/contents/unlock`]);

  fixture.unlockResponse = () => Response.json({ statusCode: 200, data: { unlockToken: fixture.token, expiresInSeconds: 86400 } });
  assert.equal((await fixture.submit()).status, 502);
  assert.deepEqual(fixture.calls.splice(0).map(({ path }) => path), [path, `${path}/contents/unlock`]);

  fixture.unlockResponse = undefined;
  fixture.after = { ...card, hasPin: true, isOwner: false };
  const failed = await fixture.submit();
  assert.equal(failed.status, 404);
  assert.doesNotMatch(await failed.text(), /Đà Lạt|0042|Memory.*first walk/);
  assert.equal(fixture.calls.filter(({ method }) => method === "POST").length, 1);
});

function setupUnlock(t) {
  const origin = "https://web.example";
  const key = Buffer.alloc(32, 80);
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: "https://fixture.example/api/v1",
    MEMORA_ACCOUNT_SESSION_SECRET: key.toString("hex"), MEMORA_ACCOUNT_ORIGIN: origin };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const newCookie = (accessToken = "fixture-token") => `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken, accessExpiresAt: Date.now() + 60_000, expiresAt: Date.now() + 90_000,
    cookies: [{ name: "refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, key)}`;
  const cookie = newCookie();
  const fixture = { calls: [], token: "a".repeat(64), card: { ...card, isLocked: undefined, hasPin: true },
    submit: (options = {}) => POST(new Request(`${origin}/api/account/memory/notes${options.query ?? ""}`, {
      method: "POST", headers: { Origin: options.origin ?? origin, Cookie: options.cookie ?? cookie, "Content-Type": "application/json" },
      body: JSON.stringify(options.body ?? { cardId, pin: "0042" }),
    })),
    read: () => GET(new Request(`${origin}/api/account/memory/notes?card=${cardId}`, { headers: { Cookie: cookie } })),
    photo: (view, { id = image.id, card = cardId, token } = {}) =>
      GET(new Request(`${origin}/api/account/memory/notes?card=${card}&photo=${id}`, {
        headers: { Cookie: token ? newCookie(token) : cookie, "X-Memory-Photo-View": view },
      })),
    media: (view, token) => GET(new Request(`${origin}/api/account/memory/notes?card=${cardId}&media=${image.id}`, {
      headers: { Cookie: `${token ? newCookie(token) : cookie}; ${view}`, Range: "bytes=3-6" },
    })),
  };
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    const headers = new Headers(init.headers);
    if (url.origin === "https://storage.memora.style" && fixture.storage) {
      assert.equal(headers.get("Authorization"), null);
      assert.equal(headers.get("Cookie"), null);
      assert.equal(init.redirect, "error");
      return fixture.storage(headers);
    }
    assert.equal(url.origin, "https://fixture.example");
    assert.equal(url.search, "");
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    assert.equal(headers.get("Authorization"), "Bearer fixture-token");
    assert.equal(headers.get("Cookie"), null);
    const { pathname } = url;
    const before = fixture.calls.at(-1)?.path !== `${path}/contents`;
    fixture.calls.push({ path: pathname, method: init.method ?? "GET", ...(init.body && { body: JSON.parse(init.body) }), unlock: headers.get("X-Memory-Unlock") });
    if (pathname === path) return Response.json({ data: before ? fixture.card : fixture.after ?? fixture.card });
    if (pathname === `${path}/contents/unlock`) return fixture.unlockResponse?.() ??
      Response.json({ statusCode: 200, data: { unlockToken: fixture.token, expiresInSeconds: 900 } });
    if (pathname === `${path}/contents`) return Response.json({ statusCode: 200, data: fixture.contents ?? contents });
    assert.fail(`Unexpected upstream ${pathname}`);
  });
  return fixture;
}

function editFixture(t) {
  const origin = "https://web.example";
  const key = Buffer.alloc(32, 71);
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: "https://fixture.example/api/v1",
    MEMORA_ACCOUNT_SESSION_SECRET: key.toString("hex"), MEMORA_ACCOUNT_ORIGIN: origin };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const cookie = (accessToken = "fixture-token") => `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken, accessExpiresAt: Date.now() + 60_000, expiresAt: Date.now() + 90_000,
    cookies: [{ name: "refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, key)}`;
  const target = `${origin}/api/account/memory/notes`;
  const fixture = { calls: [], writes: [], state: { revision: "123", items: [] }, card, cookie,
    nextId: note.id, failure: undefined, persistDifferentText: false, persistDifferentAsset: false,
    read: () => GET(new Request(`${target}?card=${cardId}`, { headers: { Cookie: cookie() } })),
    edit: (data, headers = {}) => notesRoute.PUT(new Request(target, { method: "PUT",
      headers: { Origin: origin, Cookie: cookie(), "Content-Type": "application/json", ...headers }, body: JSON.stringify(data) })),
  };
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const { pathname } = new URL(input);
    const headers = new Headers(init.headers);
    const method = init.method ?? "GET";
    assert.match(headers.get("Authorization"), /^Bearer fixture-/);
    assert.equal(headers.get("Cookie"), null);
    assert.equal(init.cache, "no-store");
    fixture.calls.push(`${method} ${pathname}`);
    if (pathname === path) return Response.json({ statusCode: 200, data: fixture.card });
    if (pathname === `${path}/contents` && method === "GET") {
      return Response.json({ statusCode: 200, data: { cardId, ...fixture.state } });
    }
    if (pathname === `${path}/contents` && method === "PUT") {
      const write = JSON.parse(init.body);
      fixture.writes.push(write);
      if (fixture.failure) return fixture.failure();
      const revision = (BigInt(fixture.state.revision) + 1n).toString();
      const saved = write.items.map((item) => ({ id: item.contentType === "IMAGE" ? image.id : item.status === "HIDDEN" ? hidden.id : fixture.nextId,
        memoryCardId: cardId, status: "ACTIVE", ...item }));
      fixture.state = { revision, items: saved.map((item) => ({ ...item,
        ...(fixture.persistDifferentText && item.contentType === "TEXT" && { textContent: "Unexpected persisted text" }),
        ...(fixture.persistDifferentAsset && item.contentType === "IMAGE" && { assetKey: `memories/${cardId}/another.jpg` }),
      })) };
      return Response.json({ statusCode: 200, data: { revision, success: true, items: saved } });
    }
    assert.fail(`Unexpected upstream request ${method} ${pathname}`);
  });
  return fixture;
}

test("first note is created only with the reviewed empty revision and remains editable after refresh", async (t) => {
  const fixture = editFixture(t);
  const empty = await (await fixture.read()).json();
  assert.ok(empty.edit?.snapshot);
  assert.equal(empty.edit.noteId, undefined);
  const initial = { cardId, snapshot: empty.edit.snapshot, title: "A note", text: "Draft one" };
  const response = await fixture.edit(initial);
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.equal(saved.edit.noteId, note.id);
  assert.deepEqual(saved.notes, [{ id: note.id, title: "A note", text: "Draft one" }]);
  assert.deepEqual(fixture.writes, [{ expectedRevision: "123", items: [
    { contentType: "TEXT", status: "ACTIVE", title: "A note", textContent: "Draft one", sortOrder: 0 },
  ] }]);
  assert.deepEqual((await (await fixture.read()).json()).edit, saved.edit);
  fixture.nextId = laterAdded.id;
  const revised = await fixture.edit({ ...initial, ...saved.edit, text: "Second wording" });
  assert.equal(revised.status, 200);
  assert.deepEqual((await revised.json()).notes, [{ id: laterAdded.id, title: "A note", text: "Second wording" }]);
  assert.equal(fixture.writes[1].expectedRevision, "124");
  assert.equal(fixture.writes.length, 2);
});

test("note writes require the exact active unpinned card and do not replace unsupported content", async (t) => {
  const fixture = editFixture(t);
  const { edit } = await (await fixture.read()).json();
  assert.ok(edit?.snapshot);
  const command = { cardId, snapshot: edit.snapshot, text: "New note" };
  assert.equal((await fixture.edit(command, { Origin: "https://other.example" })).status, 403);
  assert.equal((await fixture.edit(command, { Cookie: "" })).status, 401);
  assert.equal((await fixture.edit({ ...command, items: [] })).status, 400);
  assert.equal((await fixture.edit(command, { Cookie: fixture.cookie("fixture-other") })).status, 409);
  for (const patch of [{ status: "PENDING" }, { hasPin: true }, { isLocked: true }]) {
    fixture.card = { ...card, ...patch };
    assert.equal((await fixture.edit(command)).status, 409);
  }
  fixture.card = { ...card, isOwner: false };
  assert.equal((await fixture.edit(command)).status, 404);
  fixture.card = card;
  for (const items of [[note], [hidden], [image], [note, image]]) {
    fixture.state = { revision: "123", items };
    assert.equal((await (await fixture.read()).json()).edit, undefined);
    assert.equal((await fixture.edit(command)).status, 409);
  }
  fixture.state = { revision: "124", items: [] };
  assert.equal((await fixture.edit(command)).status, 409);
  assert.deepEqual(fixture.writes, []);
});

test("an exact note edit preserves photos whose storage URLs are temporarily missing", async (t) => {
  const fixture = editFixture(t);
  const assetKey = `memories/${cardId}/album/photo.webp`;
  const photo = { ...image, assetUrl: undefined, assetKey, title: "A photo", textContent: "Its caption" };
  const plain = { ...note, layoutJson: undefined };
  const privateNote = { ...hidden, sortOrder: 4, layoutJson: undefined };
  fixture.state = { revision: "124", items: [photo, plain, privateNote] };
  const viewed = await (await fixture.read()).json();
  assert.ok(viewed.edit?.snapshot);
  assert.equal(viewed.edit.noteId, plain.id);
  assert.equal(viewed.photos, undefined);
  assert.equal(JSON.stringify(viewed).includes(assetKey), false);
  fixture.nextId = laterAdded.id;
  const command = { ...viewed.edit, cardId, title: plain.title, text: "Changed note" };
  const result = await fixture.edit(command);
  assert.equal(result.status, 200);
  assert.deepEqual((await result.json()).notes, [{ id: laterAdded.id, title: plain.title, text: command.text }]);
  assert.deepEqual(fixture.writes, [{ expectedRevision: "124", items: [
    { contentType: "IMAGE", status: "ACTIVE", title: photo.title, textContent: photo.textContent, assetKey, sortOrder: 0 },
    { contentType: "TEXT", status: "ACTIVE", title: plain.title, textContent: command.text, sortOrder: 2 },
    { contentType: "TEXT", status: "HIDDEN", title: privateNote.title, textContent: privateNote.textContent, sortOrder: 4 },
  ] }]);
  assert.equal((await fixture.edit(command)).status, 409);
  assert.equal(fixture.writes.length, 1);

  fixture.state = { revision: "200", items: [photo] };
  const { edit } = await (await fixture.read()).json();
  assert.equal(edit.noteId, undefined);
  fixture.persistDifferentAsset = true;
  const changedPhoto = await fixture.edit({ ...edit, cardId, text: "My first note" });
  assert.equal(changedPhoto.status, 502);
  assert.equal((await changedPhoto.json()).code, "uncertain");
  assert.equal(fixture.writes[1].items[1].sortOrder, 1);
});

test("note writes report a conflict or uncertain response without replay or success from a mismatched readback", async (t) => {
  const fixture = editFixture(t);
  const { edit } = await (await fixture.read()).json();
  assert.ok(edit?.snapshot);
  const command = { cardId, snapshot: edit.snapshot, text: "New note" };
  fixture.failure = () => new Response(null, { status: 409 });
  assert.equal((await fixture.edit(command)).status, 409);
  fixture.failure = () => { throw new Error("Lost response"); };
  const lost = await fixture.edit(command);
  assert.equal(lost.status, 502);
  assert.equal((await lost.json()).code, "uncertain");
  fixture.failure = undefined;
  fixture.persistDifferentText = true;
  const mismatched = await fixture.edit(command);
  assert.equal(mismatched.status, 502);
  assert.equal((await mismatched.json()).code, "uncertain");
  assert.equal(fixture.writes.length, 3);
});
