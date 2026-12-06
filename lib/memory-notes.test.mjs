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
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "fixture-token", accessExpiresAt: Date.now() + 60_000, expiresAt: Date.now() + 90_000,
    cookies: [{ name: "refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, key)}`;
  const fixture = { calls: [], token: "a".repeat(64), card: { ...card, isLocked: undefined, hasPin: true },
    submit: (options = {}) => POST(new Request(`${origin}/api/account/memory/notes${options.query ?? ""}`, {
      method: "POST", headers: { Origin: options.origin ?? origin, Cookie: options.cookie ?? cookie, "Content-Type": "application/json" },
      body: JSON.stringify(options.body ?? { cardId, pin: "0042" }),
    })),
  };
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    const headers = new Headers(init.headers);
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
    if (pathname === `${path}/contents`) return Response.json({ statusCode: 200, data: contents });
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
    nextId: note.id, failure: undefined, persistDifferentText: false,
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
      const { title, textContent, sortOrder, contentType } = write.items[0];
      const revision = (BigInt(fixture.state.revision) + 1n).toString();
      const saved = { id: fixture.nextId, memoryCardId: cardId, status: "ACTIVE", contentType, title, textContent, sortOrder };
      fixture.state = { revision, items: [{ ...saved, ...(fixture.persistDifferentText && { textContent: "Unexpected persisted text" }) }] };
      return Response.json({ statusCode: 200, data: { revision, success: true, items: [saved] } });
    }
    assert.fail(`Unexpected upstream request ${method} ${pathname}`);
  });
  return fixture;
}

test("first note is created only with the reviewed empty revision and can be edited in the same view", async (t) => {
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
    { contentType: "TEXT", title: "A note", textContent: "Draft one", sortOrder: 0 },
  ] }]);
  assert.equal((await (await fixture.read()).json()).edit, undefined);
  fixture.nextId = laterAdded.id;
  const revised = await fixture.edit({ ...initial, ...saved.edit, text: "Second wording" });
  assert.equal(revised.status, 200);
  assert.deepEqual((await revised.json()).notes, [{ id: laterAdded.id, title: "A note", text: "Second wording" }]);
  assert.equal(fixture.writes[1].expectedRevision, "124");
  assert.equal(fixture.writes.length, 2);
});

test("note writes require the exact account, active empty card and revision, and never replace mixed or existing notes", async (t) => {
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
