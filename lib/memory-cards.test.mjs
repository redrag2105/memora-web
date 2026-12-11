import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST } from "../app/api/account/memory/route.ts";
import { readOwnedMemoryCard } from "./memory-cards.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const cardId = "0bbdc53c-b9a2-4dd7-92b6-1ae0bd164b82";
const ringItemId = "b58b03cb-1bd9-4d94-945e-cc74ff0bec2a";
const card = {
  id: cardId, ringItemId, status: "ACTIVE", hasPin: true, isLocked: false,
  createdAt: "2026-12-01T12:00:00Z", activatedAt: "2026-12-02T12:00:00Z", lockedUntil: null,
  ownerEmail: "fixture@example.test", arTargetAssetKey: "private-example", pinFailedAttempts: 0, isOwner: true,
};
const key = Buffer.alloc(32, 231);

test("only consistent owner activation states are exposed by card detail", () => {
  const project = (status, activationState) => readOwnedMemoryCard({ data: { ...card, status, activationState } }, cardId)?.activationState;
  assert.equal(project("PENDING", "WAITING_HANDOVER"), "WAITING_HANDOVER");
  assert.equal(project("PENDING", "FAILED"), "FAILED");
  assert.equal(project("ACTIVE", "ACTIVE"), "ACTIVE");
  assert.equal(project("PENDING", "ACTIVE"), undefined);
  assert.equal(project("DISABLED", "FAILED"), undefined);
  assert.equal(project("PENDING", "FUTURE_STATE"), undefined);
});

test("Memory card detail uses BE pinLockedUntil and requires explicit owner proof", () => {
  const detail = { ...card, isLocked: true, pinLockedUntil: "2026-12-01T13:00:00Z" };
  const projection = readOwnedMemoryCard({ data: detail }, cardId);
  assert.equal(projection.lockedUntil, detail.pinLockedUntil);
  assert.equal(projection.pinLockedUntil, undefined);
  assert.equal(readOwnedMemoryCard({ data: { ...detail, isOwner: undefined } }, cardId), null);
});

test("Memory API uses the account session and projects only safe, owner-scoped card metadata", async (t) => {
  const settings = {
    MEMORA_ACCOUNT_API_BASE_URL: "https://fixture.example/api/v1",
    MEMORA_ACCOUNT_SESSION_SECRET: key.toString("hex"),
  };
  const previous = Object.fromEntries(Object.keys(settings).map((name) => [name, process.env[name]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  const calls = [];
  let owner = true;
  let invalid = false;
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    calls.push(url.pathname + url.search);
    assert.equal(url.origin, "https://fixture.example");
    assert.equal(init.headers.Authorization, "Bearer fixture-token");
    assert.equal(init.headers.Cookie, undefined);
    assert.equal(init.cache, "no-store");
    if (url.pathname.endsWith(cardId)) {
      return Response.json({ statusCode: 200, message: "SUCCESS", data: { ...card, isOwner: owner } });
    }
    if (url.searchParams.get("limit") === "100") {
      const page = Number(url.searchParams.get("page"));
      const shelfCard = (status, index) => ({ ...card, status, id: `0a000000-0000-4000-a000-${String(index).padStart(12, "0")}` });
      return Response.json({ data: page === 1
        ? Array.from({ length: 100 }, (_, index) => shelfCard("PENDING", index))
        : Array.from({ length: 13 }, (_, index) => shelfCard("ACTIVE", index + 100)), meta: { page, totalPages: 2, total: 113 } });
    }
    return Response.json({
      statusCode: 200, message: "SUCCESS",
      data: invalid ? [{ ...card, hasPin: null }] : [card],
      meta: { page: 2, limit: 12, total: 19, totalPages: 2 },
    });
  });
  const now = Date.now();
  const session = {
    accessToken: "fixture-token", accessExpiresAt: now + 60_000, expiresAt: now + 60_000,
    cookies: [{ name: "upstream_refresh", value: "private-refresh", httpOnly: true, path: "/api/v1/auth" }],
  };
  const cookie = (data) => `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession(data, key)}`;
  const request = (search, value) => GET(new Request(`https://web.example/api/account/memory${search}`, {
    headers: value ? { Cookie: `memora_cart=local; ${value}` } : {},
  }));

  assert.equal((await request("?page=2")).status, 401);
  assert.equal((await request("?page=2", cookie({ ...session, accessExpiresAt: now - 10 }))).status, 401);
  assert.equal((await request("?page=-1", cookie(session))).status, 400);
  assert.equal((await request("?card=not-a-card", cookie(session))).status, 400);
  assert.equal((await request("?page=1&pin=1234", cookie(session))).status, 400);
  assert.deepEqual(calls, []);

  const listResponse = await request("?page=2", cookie(session));
  assert.equal(listResponse.status, 200);
  assert.equal(listResponse.headers.get("cache-control"), "private, no-store");
  const list = await listResponse.json();
  const metadata = {
    id: cardId, ringItemId, status: "ACTIVE", hasPin: true, isLocked: false,
    createdAt: card.createdAt, activatedAt: card.activatedAt, lockedUntil: null,
  };
  assert.deepEqual(list, { cards: [metadata], page: 2, totalPages: 2 });
  assert.deepEqual(calls, ["/api/v1/memory/cards?page=2&limit=12"]);

  const activeShelf = await (await request("?tab=active&page=2", cookie(session))).json();
  assert.equal(activeShelf.cards.length, 1);
  assert.equal(activeShelf.cards[0].status, "ACTIVE");
  assert.equal(activeShelf.totalPages, 2);
  const pendingShelf = await (await request("?tab=pending", cookie(session))).json();
  assert.ok(pendingShelf.cards.every(({ status }) => status === "PENDING"));
  assert.equal(pendingShelf.totalPages, 9);

  const detail = await request(`?card=${cardId}`, cookie(session));
  assert.deepEqual(await detail.json(), { card: metadata, editAccess: "ready" });
  owner = false;
  assert.equal((await request(`?card=${cardId}`, cookie(session))).status, 404);
  invalid = true;
  assert.equal((await request("?page=2", cookie(session))).status, 502);
});

test("Memory activation is restricted to the exact failed owner card and checks the persisted status once after writing", async (t) => {
  const baseUrl = "https://fixture.example/api/v1";
  const origin = "https://web.example";
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: baseUrl, MEMORA_ACCOUNT_SESSION_SECRET: key.toString("hex") };
  const previous = Object.fromEntries(Object.keys(settings).map((name) => [name, process.env[name]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  const expiration = Date.now() + 60_000;
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "fixture-token", accessExpiresAt: expiration, expiresAt: expiration,
    cookies: [{ name: "upstream_refresh", value: "fixture-refresh", httpOnly: true, path: "/api/v1/auth" }],
  }, key)}`;
  const calls = [];
  const pending = { ...card, status: "PENDING", activationState: "FAILED", activatedAt: null };
  let current = pending;
  let after;
  let outcome;
  const path = `${baseUrl}/memory/cards/${cardId}`;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push(init.method);
    assert.equal(init.headers.Authorization, "Bearer fixture-token");
    assert.equal(init.credentials, "omit");
    assert.equal(init.cache, "no-store");
    if (init.method === "GET") {
      assert.equal(url, path);
      return Response.json({ data: current });
    }
    assert.equal(url, `${path}/activate`);
    assert.equal(init.body, "{}");
    current = after ?? current;
    if (!outcome) throw Error("Interrupted response");
    return new Response(null, { status: outcome });
  });
  const request = (options = {}) => POST(new Request(`${origin}/api/account/memory`, {
    method: "POST", headers: { Origin: options.origin ?? origin, Cookie: options.cookie ?? cookie, "Content-Type": "application/json" },
    body: JSON.stringify(options.input ?? { cardId, ringItemId }),
  }));

  assert.equal((await request({ origin: "https://other.example" })).status, 403);
  assert.equal((await request({ cookie: "" })).status, 401);
  assert.equal((await request({ input: { cardId, ringItemId, initialPin: "1234" } })).status, 400);
  assert.deepEqual(calls, []);
  for (const [candidate, status] of [[{ ...pending, isOwner: false }, 404], [{ ...pending, ringItemId: cardId }, 404],
    [{ ...pending, activationState: "WAITING_HANDOVER" }, 409], [{ ...pending, activationState: undefined }, 409],
    [{ ...pending, status: "DISABLED" }, 409], [card, 200]]) {
    current = candidate;
    assert.equal((await request()).status, status);
    assert.deepEqual(calls.splice(0), ["GET"]);
  }
  for (const status of [200, 409, undefined]) {
    current = pending;
    after = card;
    outcome = status;
    const response = await request();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const result = await response.json();
    assert.equal(result.card.status, "ACTIVE");
    assert.equal(result.card.ownerEmail, undefined);
    assert.deepEqual(calls.splice(0), ["GET", "POST", "GET"]);
  }
  current = pending;
  after = { ...card, ringItemId: cardId };
  outcome = 200;
  assert.equal((await request()).status, 404);
  assert.deepEqual(calls.splice(0), ["GET", "POST", "GET"]);
  current = pending;
  after = undefined;
  assert.equal((await request()).status, 502);
  assert.deepEqual(calls, ["GET", "POST", "GET"]);
});

test("Memory templates use the authenticated owner scope and send only the reviewed card choice", async (t) => {
  const origin = "https://web.example";
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: "https://fixture.example/api/v1", MEMORA_ACCOUNT_SESSION_SECRET: key.toString("hex") };
  const before = Object.fromEntries(Object.keys(settings).map((name) => [name, process.env[name]]));
  Object.assign(process.env, settings);
  t.after(() => Object.entries(before).forEach(([name, value]) => value === undefined ? delete process.env[name] : process.env[name] = value));

  const endpoints = await import("../app/api/account/memory/templates/route.ts");
  const templateId = "2967ba6f-2db4-473a-b662-6b6caa1e7bb7";
  const template = { id: templateId, name: "Rose", theme: { primaryColor: "#772211", backgroundColor: "#FFFFFF", textColor: "#112211", frameStyle: "ROUNDED" } };
  const calls = [];
  let owned = true;
  let released = true;
  let current = null;
  let latestVersion = 1;
  const kit = { ...template, code: "SOBRE_MI", kitTemplateId: "sobre-mi", backgroundUrl: null };
  const sampleSections = [
    { contentType: "TEXT", title: "Lời nhắn", layoutJson: '{"field":"message","maxLength":200}' },
    { contentType: "IMAGE", title: "Ảnh", layoutJson: '{"slot":"photo_main"}' },
  ];
  const previewUrl = "https://storage.memora.style/memora-memory/preview.webp?signature=fixture";
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const path = new URL(input).pathname;
    assert.equal(init.headers.Authorization, "Bearer fixture-token");
    calls.push([init.method, path]);
    if (path.endsWith("/memory/templates")) return released
      ? Response.json({ data: [{ ...template, previewUrl: "invalid-relative-url" },
        { ...kit, previewUrl, sampleSections, templateVersion: latestVersion }] })
      : new Response(null, { status: 404 });
    if (init.method === "GET") return Response.json({ data: { ...card, isOwner: owned, template: current } });
    const selected = JSON.parse(init.body);
    assert.equal(selected.cardId, undefined);
    if (selected.templateVersion !== undefined && selected.templateVersion !== latestVersion) {
      return Response.json({ code: "CONFLICT", message: `MEMORY_TEMPLATE_VERSION_CHANGED:${latestVersion}` }, { status: 409 });
    }
    if (!selected.templateId) current = null;
    else if (selected.templateVersion !== undefined) {
      assert.equal(selected.signatureVisible, true);
      current = { ...kit, templateVersion: selected.templateVersion, signatureVisible: true };
    } else if (selected.signatureVisible !== undefined) {
      current = { ...current, signatureVisible: selected.signatureVisible };
    } else current = template;
    return Response.json({ data: { cardId, template: current, signatureVisible: current?.signatureVisible } });
  });
  const time = Date.now() + 60_000;
  const token = encodeAccountSession({ accessToken: "fixture-token", accessExpiresAt: time, expiresAt: time,
    cookies: [{ name: "refresh", value: "fixture", httpOnly: true, path: "/api/v1/auth" }] }, key);
  const Cookie = `${ACCOUNT_SESSION_COOKIE}=${token}`;
  const endpoint = origin + "/api/account/memory/templates";
  const list = () => endpoints.GET(new Request(endpoint, { headers: { Cookie } }));
  const choose = (templateId, from = origin, changes = {}) => endpoints.PUT(new Request(endpoint, {
    method: "PUT", headers: { Origin: from, Cookie, "Content-Type": "application/json" }, body: JSON.stringify({ cardId, templateId, ...changes }),
  }));

  assert.equal((await choose(templateId, "https://example.invalid")).status, 403);
  assert.deepEqual(calls, []);
  assert.deepEqual(await (await list()).json(), { available: true, options: [template, { ...kit, previewUrl, sampleSections, templateVersion: 1 }] });
  assert.deepEqual(await (await choose(templateId)).json(), { template });
  assert.deepEqual(await (await choose(null)).json(), { template: null });
  assert.equal((await choose(templateId, origin, { signatureVisible: true })).status, 409);
  assert.equal((await choose(null, origin, { templateVersion: 1 })).status, 400);
  assert.deepEqual(await (await choose(templateId, origin, { templateVersion: 1 })).json(),
    { template: { ...kit, templateVersion: 1, signatureVisible: true }, signatureVisible: true });
  latestVersion = 2;
  const conflict = await choose(templateId, origin, { templateVersion: 1 });
  assert.equal(conflict.status, 409);
  assert.equal((await conflict.json()).code, "MEMORY_TEMPLATE_VERSION_CHANGED");
  assert.equal((await (await list()).json()).options[1].templateVersion, 2);
  assert.deepEqual(await (await choose(templateId, origin, { signatureVisible: true })).json(),
    { template: { ...kit, templateVersion: 1, signatureVisible: true }, signatureVisible: true });
  owned = false;
  assert.equal((await choose(templateId)).status, 409);
  assert.equal(calls.filter(([method]) => method === "PUT").length, 5);
  released = false;
  assert.deepEqual(await (await list()).json(), { available: false });
});
