import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "../app/api/account/memory/notes/route.ts";
import { readMemoryNotes } from "./memory-notes.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const cardId = "0bbdc53c-b9a2-4dd7-92b6-1ae0bd164b82";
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

  assert.equal((await request()).status, 404);
  process.env.MEMORA_ACCOUNT_MEMORY_NOTES = "true";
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
