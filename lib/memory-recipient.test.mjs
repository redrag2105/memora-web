import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import * as route from "../app/api/memory/invitation/route.ts";
import { enterMemoryInvitation } from "../server/guest/memory-recipient.ts";

const origin = "https://web.example";
const upstream = "https://commerce.example/api/v1";
const token = "a".repeat(64);
const secondToken = "b".repeat(64);
const unlockToken = "c".repeat(64);
const id = (n) => `ac000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const cardId = id(1), accessSessionId = id(2), challengeId = id(3), noteId = id(4);
const maskedEmail = "f***@example.test";
const note = { id: noteId, memoryCardId: cardId, contentType: "TEXT", status: "ACTIVE", title: "Together", textContent: "A private note" };
const notes = { cardId, status: "ACTIVE", items: [note, { ...note, id: id(5), status: "HIDDEN", textContent: "hidden-text" },
  { ...note, id: id(6), contentType: "IMAGE", assetUrl: "https://private.example/asset-secret", layoutJson: "private-layout" }] };
const envelope = (data, statusCode = 200) => Response.json({ statusCode, data, debug: "private" }, { status: statusCode });
const getCookie = (response) => response.headers.get("set-cookie")?.split(";")[0];
const accessPath = `/memory/access/${accessSessionId}`;
const photoId = id(7);
const photoKey = `memories/${cardId}/1761955200000-1234abcd/Family.jpeg`;
const jpeg = Buffer.from([255, 216, ...Array(14).fill(0), 255, 217]);

function photo(assetKey = photoKey, host = "storage.memora.style") {
  const date = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  return {
    id: photoId, memoryCardId: cardId, contentType: "IMAGE", status: "ACTIVE", title: "Family",
    assetKey, assetUrl: `https://${host}/memora-memory/${assetKey}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Date=${date}&X-Amz-Expires=900&X-Amz-Signature=${token}`,
  };
}

function fixtures(t) {
  const env = { MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_API_BASE_URL: upstream, MEMORA_ACCOUNT_SESSION_SECRET: "bd".repeat(32) };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => Object.entries(previous).forEach(([key, value]) => value === undefined ? delete process.env[key] : process.env[key] = value));
  const f = { calls: [], hasPin: true, view: notes, reject: false, loseRedeem: false, spent: false, storage: undefined };
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.startsWith("https://storage.memora.style/") && f.storage) return f.storage(url, init);
    assert.ok(url.startsWith(upstream + "/memory/"));
    const path = url.slice(upstream.length), headers = new Headers(init.headers);
    assert.equal(headers.get("Cookie"), null);
    assert.equal(headers.get("Authorization"), null);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    const body = init.body && JSON.parse(init.body);
    const unlock = headers.get("X-Memory-Unlock");
    f.calls.push({ path, body, unlock });
    if (path === "/memory/invitations/challenge") {
      if (f.spent) return Response.json({ message: "Used" }, { status: 403 });
      return envelope({ challengeId, maskedEmail, expiresInSeconds: 300, retryAfterSeconds: 60 }, 202);
    }
    if (path === "/memory/invitations/redeem") {
      if (f.loseRedeem) throw new Error("response lost");
      if (body.otp === "000000") return Response.json({ message: "private upstream wrong code" }, { status: 401 });
      return envelope({ accessSessionId, memoryCardId: cardId, ...(f.hasPin && { requiresPin: true }) });
    }
    if (f.reject) return Response.json({ message: "private revocation message" }, { status: 403 });
    if (path === `${accessPath}/unlock`) return body.pin === "9999"
      ? Response.json({ message: "Invalid PIN" }, { status: 400 }) : envelope({ unlockToken, expiresInSeconds: 900 });
    if (path === accessPath) return f.hasPin && !unlock
      ? Response.json({ message: "MEMORY_UNLOCK_REQUIRED" }, { status: 403 }) : envelope(f.view);
    assert.fail(`Unexpected ${path}`);
  });
  const enter = (value = token) => enterMemoryInvitation(new Request(`${origin}/memory/redeem?token=${value}`));
  const address = `${origin}/api/memory/invitation`;
  const call = (cookie, body, from = origin, notesView = false) => route[body ? "POST" : "GET"](new Request(address + (notesView ? "?view=notes" : ""), {
    headers: { ...(cookie && { Cookie: cookie }), Origin: from, "Content-Type": "application/json", Authorization: "Bearer unused" },
    ...(body && { method: "POST", body: JSON.stringify(body) }),
  }));
  const image = (cookie, view, imageId = photoId) => route.GET(new Request(`${address}?photo=${imageId}`, {
    headers: { ...(cookie && { Cookie: cookie }), ...(view && { "X-Memory-Photo-View": view }) },
  }));
  return { f, enter, call, image, end: (cookie, from = origin) => route.DELETE(new Request(address, { method: "DELETE", headers: { Cookie: cookie, Origin: from } })) };
}

async function challenge(fixture) {
  return fixture.call(getCookie(fixture.enter()), { action: "challenge" });
}

async function redeem(fixture) {
  return fixture.call(getCookie(await challenge(fixture)), { action: "redeem", otp: "001234" });
}

test("WebAR serves authorized Fingerprint and SoundWave targets and rejects changed grants or mismatched assets", async (t) => {
  const fixture = fixtures(t);
  const date = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const key = `personalization/ar/${id(82)}/${id(83)}/target`;
  const signed = (extension) => `https://storage.memora.style/memora-personalization/${key}.${extension}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Date=${date}&X-Amz-Expires=900&X-Amz-Signature=${token}`;
  const target = { imageUrl: signed("png"), manifestUrl: signed("json"), expiresAt: new Date(Date.now() + 900_000).toISOString() };
  const png = Buffer.alloc(48);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(png);
  png.write("IHDR", 12); png.writeUInt32BE(72, 16); png.writeUInt32BE(40, 20); png.write("IEND", 40);
  const manifest = { scheme: "MEMORA_AR_TARGET_v1", orderId: id(82), ringItemId: id(83), kind: "SOUNDWAVE",
    reference: { key: `${key}.png`, sha256: createHash("sha256").update(png).digest("hex"), widthPx: 72, heightPx: 40 },
    arCheck: { verdict: "DAT" } };
  let revokeWhileReading = false;
  let manifestStatus = 200;
  fixture.f.view = { ...notes, arTarget: target };
  fixture.f.storage = (url, init) => {
    assert.equal(init.credentials, "omit");
    if (url === target.manifestUrl) return Response.json(manifest, { status: manifestStatus });
    assert.equal(url, target.imageUrl);
    if (revokeWhileReading) fixture.f.reject = true;
    return new Response(png, { headers: { "Content-Type": "image/png" } });
  };
  const cookie = getCookie(await redeem(fixture));
  assert.equal((await fixture.call(cookie, { action: "unlock", pin: "9999" })).status, 422);
  assert.deepEqual(await (await fixture.call(cookie, undefined, origin, true)).json(), { state: "locked" });
  const unlocked = await fixture.call(cookie, { action: "unlock", pin: "1234" });
  const ready = await unlocked.json();
  assert.equal(ready.state, "ready");
  assert.ok(ready.arScan?.view);
  assert.doesNotMatch(JSON.stringify(ready), /storage\.memora\.style|unlockToken|target\.png/);
  const request = (view = ready.arScan.view, auth = cookie, resource = "ar-target") => route.GET(new Request(`${origin}/api/memory/invitation?view=${resource}`, {
    headers: { Cookie: auth, "X-Memory-AR-View": view },
  }));
  assert.equal((await request("invalid")).status, 404);
  assert.equal((await request(undefined, "")).status, 404);
  fixture.f.view = { ...fixture.f.view, items: [{ ...note, textContent: "Fresh authorized content" }] };
  const revealed = await request(undefined, undefined, "notes");
  assert.equal(revealed.headers.get("cache-control"), "private, no-store");
  assert.equal((await revealed.json()).notes[0].text, "Fresh authorized content");
  assert.deepEqual(await (await request("invalid", cookie, "notes")).json(), { state: "locked" });
  assert.deepEqual(await (await request(undefined, "", "notes")).json(), { state: "unavailable" });
  const advancedClock = t.mock.method(Date, "now", () => ready.arScan.expiresAt + 1);
  assert.deepEqual(await (await request(undefined, undefined, "notes")).json(), { state: "locked" });
  advancedClock.mock.restore();
  const readStatus = async () => (await request(undefined, undefined, "ar-status")).json();
  const storage = fixture.f.storage;
  fixture.f.storage = () => assert.fail("Scanner access heartbeat must not read storage");
  assert.deepEqual(await (await request(undefined, undefined, "ar-access")).json(), { status: "ready" });
  fixture.f.storage = storage;
  for (const kind of ["SOUNDWAVE", "FINGERPRINT"]) {
    manifest.kind = kind;
    assert.deepEqual(await readStatus(), { status: "ready" });
    const image = await request();
    assert.equal(image.status, 200);
    assert.equal(image.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(Buffer.from(await image.arrayBuffer()), png);
    manifest.arCheck.verdict = "YEU";
    assert.deepEqual(await readStatus(), { status: "quality" });
    assert.equal((await request()).status, 404);
    manifest.arCheck.verdict = "DAT";
  }
  manifest.ringItemId = id(84);
  assert.deepEqual(await readStatus(), { status: "invalid" });
  assert.equal((await request()).status, 404);
  manifest.ringItemId = id(83);
  manifest.orderId = id(81);
  assert.deepEqual(await readStatus(), { status: "invalid" });
  assert.equal((await request()).status, 404);
  manifest.orderId = id(82);
  manifestStatus = 404;
  assert.deepEqual(await readStatus(), { status: "missing" });
  assert.equal((await request()).status, 404);
  manifestStatus = 503;
  assert.deepEqual(await readStatus(), { status: "pending" });
  manifestStatus = 200;
  fixture.f.view = { ...notes, arTarget: {
    ...target, imageUrl: target.imageUrl.replace(id(83), id(84)), manifestUrl: target.manifestUrl.replace(id(83), id(84)),
  } };
  assert.equal((await request()).status, 404);
  const expired = { ...target, expiresAt: new Date(Date.now() - 1).toISOString() };
  fixture.f.view = { ...notes, arTarget: expired };
  assert.equal((await request()).status, 404);
  const fallback = await (await fixture.call(cookie, { action: "unlock", pin: "1234" })).json();
  assert.equal(fallback.arScan, undefined);
  assert.equal(fallback.notes[0].text, "A private note");
  fixture.f.view = { ...notes, arTarget: target };
  png[30] = 1;
  assert.equal((await request()).status, 404);
  png[30] = 0;
  revokeWhileReading = true;
  assert.equal((await request()).status, 404);
  assert.equal((await request(undefined, undefined, "ar-access")).status, 404);
  assert.deepEqual(await (await request(undefined, undefined, "notes")).json(), { state: "unavailable" });
});

test("recipient uses the processed signature only for a fresh PIN-bound view and identifies poster content by item ID", async (t) => {
  const fixture = fixtures(t);
  const now = Date.now();
  const stamp = new Date(now).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const svgUrl = `https://storage.memora.style/memora-personalization/personalization/fingerprint/${id(41)}/selected/${id(42)}/versions/v0/fingerprint.svg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=${token}&X-Amz-Date=${stamp}&X-Amz-Expires=300`;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M1 1L5 5"/></svg>';
  const template = { id: id(43), name: "Letters", templateVersion: 1, kitTemplateId: "letters-of-a-lifetime",
    theme: { primaryColor: "#112233", backgroundColor: "#ffeecc", textColor: "#121212" }, signatureVisible: true,
    signatureArtwork: { svgUrl, kind: "FINGERPRINT", expiresAt: new Date(now + 300_000).toISOString() } };
  fixture.f.view = { ...notes, template, items: [
    { ...note, layoutJson: '{"field":"title"}' },
    { ...note, id: id(44), layoutJson: '{"field":"title"}', sortOrder: 2, textContent: note.textContent },
  ] };
  let revoke = false;
  fixture.f.storage = (url) => {
    assert.equal(url, svgUrl);
    if (revoke) fixture.f.reject = true;
    return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
  };
  const auth = getCookie(await redeem(fixture));
  const open = async () => (await fixture.call(auth, { action: "unlock", pin: "1234" })).json();
  const ready = await open();
  assert.deepEqual(ready.posterTextIds, [noteId]);
  assert.equal(ready.notes.length, 2);
  assert.equal(ready.template.templateVersion, 1);
  assert.equal(ready.signature.kind, "FINGERPRINT");
  assert.doesNotMatch(JSON.stringify(ready), /storage\.memora|fingerprint\.svg/);
  const read = (proof = ready.signature.view, Cookie = auth) => route.GET(new Request(`${origin}/api/memory/invitation?signature=1`,
    { headers: { Cookie, "X-Memory-Photo-View": proof } }));
  assert.equal((await read(undefined, "")).status, 404);
  assert.equal((await read("invalid")).status, 404);
  const image = await read();
  assert.equal(await image.text(), svg);
  assert.equal(image.headers.get("cache-control"), "private, no-store");
  template.signatureVisible = false;
  assert.equal((await open()).signature, undefined);
  assert.equal((await read()).status, 404);
  template.signatureVisible = true;
  revoke = true;
  assert.equal((await read()).status, 404);
});

test("email arrival strips the raw invitation token before rendering and does not send email until an explicit same-origin command", async (t) => {
  const fixture = fixtures(t);
  const entry = fixture.enter();
  assert.equal(entry.status, 303);
  assert.equal(entry.headers.get("location"), "/memory/invitation");
  assert.equal(entry.headers.get("referrer-policy"), "no-referrer");
  assert.match(entry.headers.get("set-cookie"), /Path=\/api\/memory\/invitation; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax/);
  assert.doesNotMatch(entry.headers.get("set-cookie"), new RegExp(token));
  assert.deepEqual(await (await fixture.call(getCookie(entry))).json(), { state: "invitation" });
  assert.equal((await fixture.call(getCookie(entry), { action: "challenge" }, "https://other.example")).status, 403);
  const invalid = fixture.enter(`${token}&token=${secondToken}`);
  assert.match(invalid.headers.get("set-cookie"), /Max-Age=0/);
  assert.deepEqual(fixture.f.calls, []);
  const sent = await challenge(fixture);
  assert.equal(sent.status, 202);
  const code = await sent.json();
  assert.equal(code.state, "code");
  assert.equal(code.maskedEmail, maskedEmail);
  assert.doesNotMatch(JSON.stringify(code), new RegExp(challengeId));
  assert.deepEqual(fixture.f.calls, [{ path: "/memory/invitations/challenge", body: { invitationToken: token }, unlock: null }]);
});

test("opening the Memora app uses the current sealed invitation without consuming it", async (t) => {
  const fixture = fixtures(t);
  const cookie = getCookie(fixture.enter());
  const open = (cookie) => route.GET(new Request(`${origin}/api/memory/invitation?open=app`, {
    headers: cookie ? { Cookie: cookie } : {},
  }));
  const handoff = await open(cookie);
  assert.equal(handoff.status, 303);
  assert.equal(handoff.headers.get("location"), `memora://memory/invitations/${token}`);
  assert.equal(handoff.headers.get("referrer-policy"), "no-referrer");
  assert.match(handoff.headers.get("cache-control"), /no-store/);
  assert.equal(handoff.headers.get("set-cookie"), null);
  assert.equal((await open(cookie + ".invalid")).headers.get("location"), "/memory/invitation");
  assert.equal((await open()).headers.get("location"), "/memory/invitation");
  assert.deepEqual(fixture.f.calls, []);
});

test("a verified recipient can reopen the exact card using only encrypted cookies, with the PIN and unlock token isolated", async (t) => {
  const fixture = fixtures(t);
  const accepted = await redeem(fixture);
  assert.deepEqual(await accepted.json(), { state: "verified" });
  const cookie = getCookie(accepted);
  assert.doesNotMatch(cookie, new RegExp(`${accessSessionId}|${cardId}`));
  assert.match(accepted.headers.get("set-cookie"), /Max-Age=\d{7}/);
  assert.deepEqual(await (await fixture.call(cookie)).json(), { state: "verified" });
  assert.deepEqual(await (await fixture.call(cookie, undefined, origin, true)).json(), { state: "locked" });
  const response = await fixture.call(cookie, { action: "unlock", pin: "0042" });
  const { expiresAt, ...view } = await response.json();
  assert.ok(expiresAt > Date.now() && expiresAt <= Date.now() + 900_000);
  assert.deepEqual(view, { state: "ready", notes: [{ id: noteId, title: "Together", text: "A private note" }] });
  assert.deepEqual(fixture.f.calls.slice(-3), [
    { path: accessPath, body: undefined, unlock: null }, { path: `${accessPath}/unlock`, body: { pin: "0042" }, unlock: null },
    { path: accessPath, body: undefined, unlock: unlockToken },
  ]);
  assert.equal(response.headers.get("set-cookie"), null);
  assert.deepEqual(await (await fixture.call(cookie, undefined, origin, true)).json(), { state: "locked" });
  assert.equal((await fixture.end(cookie, "https://other.example")).status, 403);
  assert.match((await fixture.end(cookie)).headers.get("set-cookie"), /Max-Age=0/);
});

test("wrong OTP permits correction, but a lost one-time redeem response clears the invitation context", async (t) => {
  const fixture = fixtures(t);
  const code = getCookie(await challenge(fixture));
  assert.equal((await fixture.call(code, { action: "redeem", otp: "000000" })).status, 422);
  fixture.f.loseRedeem = true;
  const lost = await fixture.call(code, { action: "redeem", otp: "000123" });
  assert.equal(lost.status, 502);
  assert.equal((await lost.json()).code, "uncertain");
  assert.match(lost.headers.get("set-cookie"), /Max-Age=0/);
  const cleared = getCookie(lost);
  assert.equal((await fixture.call(cleared, { action: "redeem", otp: "000123" })).status, 409);
  assert.equal(fixture.f.calls.filter((entry) => entry.path.endsWith("/redeem")).length, 2);
});

test("revoked or mismatched session data and expired or tampered cookies cannot disclose notes", async (t) => {
  const fixture = fixtures(t);
  fixture.f.hasPin = false;
  const cookie = getCookie(await redeem(fixture));
  fixture.f.view = { ...notes, cardId: id(8) };
  const mismatch = await fixture.call(cookie, undefined, origin, true);
  assert.equal(mismatch.status, 502);
  assert.doesNotMatch(await mismatch.text(), /private note|asset-secret/);
  fixture.f.reject = true;
  const revoked = await fixture.call(cookie, undefined, origin, true);
  assert.deepEqual(await revoked.json(), { state: "unavailable" });
  assert.equal(revoked.headers.get("set-cookie"), null);
  const before = fixture.f.calls.length;
  assert.deepEqual(await (await fixture.call(cookie + "a", undefined, origin, true)).json(), { state: "unavailable" });
  t.mock.method(Date, "now", () => 31 * 24 * 60 * 60 * 1000 + new Date().getTime());
  assert.deepEqual(await (await fixture.call(cookie, undefined, origin, true)).json(), { state: "unavailable" });
  assert.equal(fixture.f.calls.length, before);
});

test("abandoning or reopening an unusable invitation preserves previously verified access", async (t) => {
  const fixture = fixtures(t);
  const accepted = await redeem(fixture);
  const access = getCookie(accepted);
  assert.equal(accepted.headers.getSetCookie().length, 2);
  assert.match(accepted.headers.getSetCookie()[1], /^memora_memory_invitation=;.*Max-Age=0/);
  const newer = fixture.enter(secondToken);
  assert.match(newer.headers.get("set-cookie"), /^memora_memory_invitation=/);
  const combined = `${access}; ${getCookie(newer)}`;
  assert.deepEqual(await (await fixture.call(combined, undefined, origin, true)).json(), { state: "invitation" });
  assert.equal((await fixture.call(combined, { action: "unlock", pin: "0042" })).status, 409);
  const dismissed = await fixture.call(combined, { action: "dismiss-invitation" });
  assert.deepEqual(await dismissed.json(), { state: "verified" });
  assert.match(dismissed.headers.get("set-cookie"), /^memora_memory_invitation=;.*Max-Age=0/);

  fixture.f.spent = true;
  const previousLink = `${access}; ${getCookie(fixture.enter())}`;
  const spent = await fixture.call(previousLink, { action: "challenge" });
  assert.deepEqual(await spent.json(), { state: "verified" });
  assert.match(spent.headers.get("set-cookie"), /^memora_memory_invitation=;.*Max-Age=0/);
  const invalidLink = `${access}; ${getCookie(fixture.enter("not-a-token"))}`;
  assert.deepEqual(await (await fixture.call(invalidLink)).json(), { state: "verified" });
  assert.deepEqual(await (await fixture.call(access, undefined, origin, true)).json(), { state: "locked" });
});

test("recipient photo display checks the unlocked card again and sends only the exact private raster", async (t) => {
  const fixture = fixtures(t);
  const cookie = getCookie(await redeem(fixture));
  const savedPhoto = photo();
  fixture.f.view = { ...notes, items: [...notes.items, savedPhoto,
    { ...savedPhoto, id: id(18), status: "HIDDEN" },
    { ...photo(photoKey, "other.example"), id: id(19) },
  ] };
  fixture.f.storage = (url, init) => {
    assert.equal(url, savedPhoto.assetUrl);
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "error");
    assert.equal(init.cache, "no-store");
    assert.equal(init.headers, undefined);
    return new Response(jpeg, { headers: { "Content-Type": "image/jpeg" } });
  };

  const unlocked = await fixture.call(cookie, { action: "unlock", pin: "0042" });
  const view = await unlocked.json();
  assert.deepEqual(view.photos.items, [{ id: photoId, title: "Family" }]);
  assert.doesNotMatch(JSON.stringify(view), /memora-memory|private-layout|1761955200000|c{64}|ac000000-0000-4000-8000-000000000002/);
  const secret = view.photos.view;
  const before = fixture.f.calls.length;
  assert.equal((await fixture.image(undefined, secret)).status, 404);
  assert.equal((await fixture.image(cookie, undefined)).status, 404);
  assert.equal((await fixture.image(cookie, secret + "a")).status, 404);
  assert.equal((await fixture.image(`${cookie}; ${getCookie(fixture.enter(secondToken))}`, secret)).status, 404);
  assert.equal(fixture.f.calls.length, before);
  assert.equal((await fixture.image(cookie, secret, id(18))).status, 404);
  const result = await fixture.image(cookie, secret);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.equal(result.headers.get("cross-origin-resource-policy"), "same-origin");
  assert.deepEqual(Buffer.from(await result.arrayBuffer()), jpeg);
  assert.deepEqual(fixture.f.calls.slice(-2), Array.from({ length: 2 }, () => ({ path: accessPath, body: undefined, unlock: unlockToken })));

  fixture.f.storage = () => {
    fixture.f.reject = true;
    return new Response(jpeg, { headers: { "Content-Type": "image/jpeg" } });
  };
  const revoked = await fixture.image(cookie, secret);
  assert.equal(revoked.status, 404);
  assert.deepEqual(await revoked.json(), { state: "unavailable" });
});

test("unpinned photo views expire and reject mismatched content and origin", async (t) => {
  const fixture = fixtures(t);
  fixture.f.hasPin = false;
  const cookie = getCookie(await redeem(fixture));
  fixture.f.view = { ...notes, items: [photo()] };
  const { photos, expiresAt } = await (await fixture.call(cookie, undefined, origin, true)).json();
  fixture.f.storage = () => new Response("not an image", { headers: { "Content-Type": "image/jpeg" } });
  assert.equal((await fixture.image(cookie, photos.view)).status, 502);
  fixture.f.view = { ...notes, items: [photo(photoKey, "other.example")] };
  assert.equal((await fixture.image(cookie, photos.view)).status, 404);
  t.mock.method(Date, "now", () => expiresAt + 1);
  const before = fixture.f.calls.length;
  assert.equal((await fixture.image(cookie, photos.view)).status, 404);
  assert.equal(fixture.f.calls.length, before);
});

test("recipient video streams only while the current invitation and unlock authorize that exact asset", async (t) => {
  const fixture = fixtures(t);
  const access = getCookie(await redeem(fixture));
  const asset = { ...photo(`memories/${cardId}/1761955200000-1234abcd/Family.mp4`), contentType: "VIDEO" };
  fixture.f.view = { ...notes, items: [...notes.items, asset] };
  const reply = await fixture.call(access, { action: "unlock", pin: "0042" });
  const cookie = getCookie(reply);
  const view = await reply.json();
  assert.deepEqual(view.media, [{ id: asset.id, kind: "VIDEO", title: "Family" }]);
  assert.doesNotMatch(JSON.stringify(view), /Family\.mp4|storage\.memora/);
  fixture.f.storage = (url, init) => {
    assert.equal(url, asset.assetUrl);
    assert.equal(new Headers(init.headers).get("Range"), "bytes=0-1");
    return new Response("ok", { status: 206, headers: {
      "Content-Type": "video/mp4", "Content-Length": "2", "Content-Range": "bytes 0-1/100",
    } });
  };
  const getMedia = (value) => route.GET(new Request(`${origin}/api/memory/invitation?media=${asset.id}`, {
    headers: { Cookie: value, Range: "bytes=0-1" },
  }));
  assert.equal((await getMedia(cookie)).status, 404);
  assert.equal((await getMedia(access)).status, 404);
  const media = await getMedia(`${access}; ${cookie}`);
  assert.equal(media.status, 206);
  assert.equal(media.headers.get("content-type"), "video/mp4");
  assert.equal(await media.text(), "ok");
  fixture.f.reject = true;
  assert.equal((await getMedia(`${access}; ${cookie}`)).status, 404);
});
