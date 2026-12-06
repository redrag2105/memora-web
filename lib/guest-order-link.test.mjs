import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { GET, POST } from "../app/api/account/guest-orders/link/route.ts";
import { POST as verify } from "../app/api/guest/orders/verify/route.ts";
import { DELETE as endAccess } from "../app/api/guest/orders/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const origin = "https://store.example.test";
const base = "https://api.example.test/api/v1";
const accountId = "6176a29d-e063-4791-8079-d48f5a99e107";
const alternativeId = "0c15728e-2756-4dc5-b5ab-2b280e820834";
const identityId = "a6bc1b1d-1883-4418-88d2-dc1ebcd205c0";
const guestProof = randomBytes(32).toString("base64url");
const token = "ga_" + randomBytes(32).toString("base64url");
const challengeId = randomBytes(32).toString("base64url");
const linkedAt = "2026-12-07T03:00:00.000Z";
const accountEmail = "account@example.test";
const guestEmail = "guest@example.test";
const route = origin + "/api/account/guest-orders/link";
const verification = origin + "/api/guest/orders/verify";

function configure(t) {
  const secret = randomBytes(32);
  t.mock.timers.enable({ apis: ["Date"], now: new Date(linkedAt) });
  const env = {
    MEMORA_PRODUCTION: "true", MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_API_BASE_URL: base,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_ORDERS: "true",
  };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const cookie = (accessToken) => ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken, accessExpiresAt: Date.now() + 3_600_000, expiresAt: Date.now() + 3_600_000,
    cookies: [{ name: "refresh", value: "fixture", path: "/api/v1/auth/refresh", httpOnly: true }],
  }, secret);
  const currentSession = cookie("current-account");
  const otherSession = cookie("other-account");
  const calls = [];
  let primary = null, failResponse = false;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = url.slice(base.length);
    const headers = new Headers(init.headers);
    const auth = headers.get("Authorization");
    calls.push([path, auth, init.body && JSON.parse(init.body)]);
    assert.equal(headers.get("X-Guest-Access"), null);
    assert.equal(headers.get("X-Guest-Session"), null);
    assert.equal(headers.get("Cookie"), null);
    assert.equal(init.cache, "no-store");
    if (path.includes("/verify/")) {
      assert.equal(auth, null);
      if (path.endsWith("/request")) return wrap({ challengeId, expiresInSeconds: 300 }, 202);
      return wrap({ customerIdentityId: identityId, guestProof, expiresInSeconds: 900,
        guestAccessToken: token, guestAccessExpiresInSeconds: 86400 });
    }
    assert.ok(auth === "Bearer current-account" || auth === "Bearer other-account");
    const owner = auth === "Bearer current-account" ? accountId : alternativeId;
    if (path === "/me") return wrap({ id: owner, email: accountEmail });
    if (path === "/identities/me") return wrap({ primary: owner === accountId ? primary : null });
    if (path === "/identities/link-account") {
      assert.equal(auth, "Bearer current-account");
      assert.equal(init.method, "POST");
      assert.deepEqual(JSON.parse(init.body), { guestProof });
      primary = { id: identityId, contactEmail: guestEmail, isPrimaryForUser: true, accountLinkedAt: linkedAt };
      if (failResponse) throw new Error("Connection interrupted");
      return wrap({ customerIdentityId: identityId, userId: owner, isPrimaryForUser: true, accountLinkedAt: linkedAt });
    }
    assert.fail("Unexpected BE path " + path);
  });
  return { calls, currentSession, otherSession,
    interruption: () => { failResponse = true; },
    useDifferentIdentity: () => { primary = { id: alternativeId, contactEmail: accountEmail, isPrimaryForUser: true }; } };
}

function wrap(data, code = 200) {
  return Response.json({ statusCode: code, data }, { status: code });
}

function request(url, cookie = "", body, requestOrigin = origin, method = body ? "POST" : "GET") {
  return new Request(url, { method, headers: { Origin: requestOrigin, Cookie: cookie, "Content-Type": "application/json",
    Authorization: "Bearer injected", "X-Guest-Access": "injected", "X-Guest-Session": "injected" },
  ...(body && { body: JSON.stringify(body) }) });
}

async function proofCookie() {
  const started = await verify(request(verification, "", { action: "request", email: guestEmail }));
  const confirmed = await verify(request(verification, started.headers.getSetCookie()[0].split(";")[0], { action: "confirm", otp: "123456" }));
  assert.deepEqual(await confirmed.json(), { ok: true });
  const cookies = confirmed.headers.getSetCookie();
  const proof = cookies.find((value) => value.includes("Path=/api/account/guest-orders/link;"));
  assert.ok(proof);
  assert.match(proof, /Max-Age=900; HttpOnly; Secure; SameSite=Lax/);
  assert.equal(proof.includes(guestProof), false);
  assert.equal(proof.includes(guestEmail), false);
  assert.doesNotMatch(cookies.find((value) => value.includes("Path=/api/guest/orders;")), new RegExp(guestProof));
  return proof.split(";")[0];
}

test("a signed-in customer explicitly reviews and links the fresh OTP identity, with no writes on read or login", async (t) => {
  const state = configure(t);
  const proof = await proofCookie();
  const cookie = [state.currentSession, proof].join("; ");
  const reviewResponse = await GET(request(route, cookie));
  assert.equal(reviewResponse.status, 200);
  const review = await reviewResponse.json();
  assert.equal(review.state, "review");
  assert.equal(review.accountEmail, accountEmail);
  assert.equal(review.guestEmail, guestEmail);
  assert.match(review.review, /^[a-f0-9]{64}$/);
  assert.equal(state.calls.filter(([path]) => path === "/identities/link-account").length, 0);
  const saved = await POST(request(route, cookie, { review: review.review, confirm: true }));
  assert.equal(saved.status, 200);
  assert.deepEqual(await saved.json(), { state: "linked" });
  assert.equal(saved.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(saved.headers.getSetCookie(), []);
  assert.equal((await POST(request(route, cookie, { review: review.review, confirm: true }))).status, 200);
  assert.equal(state.calls.filter(([path]) => path === "/identities/link-account").length, 1);
});

test("same-origin, fresh OTP and reviewed destination account are required, and another primary identity blocks the write", async (t) => {
  const state = configure(t);
  const proof = await proofCookie();
  const cookie = state.currentSession + "; " + proof;
  const { review } = await (await GET(request(route, cookie))).json();
  assert.equal((await POST(request(route, state.otherSession + "; " + proof, { review, confirm: true }))).status, 409);
  assert.equal((await POST(request(route, cookie, { review, confirm: true }, "https://elsewhere.example.test"))).status, 403);
  assert.equal((await POST(request(route, cookie, { review, confirm: false }))).status, 400);
  assert.equal((await POST(request(route, state.currentSession, { review, confirm: true }))).status, 404);
  assert.equal((await POST(request(route, proof, { review, confirm: true }))).status, 401);
  state.useDifferentIdentity();
  assert.equal((await POST(request(route, cookie, { review, confirm: true }))).status, 409);
  const response = await endAccess(request(origin + "/api/guest/orders", "", undefined, origin, "DELETE"));
  assert.ok(response.headers.getSetCookie().some((entry) => /Path=\/api\/account\/guest-orders\/link; Max-Age=0/.test(entry)));
  t.mock.timers.tick(900_001);
  assert.equal((await POST(request(route, cookie, { review, confirm: true }))).status, 404);
  assert.equal(state.calls.filter(([path]) => path === "/identities/link-account").length, 0);
});

test("an interrupted link uses the matching linked primary identity as readback without replaying the mutation", async (t) => {
  const state = configure(t);
  const cookie = state.currentSession + "; " + await proofCookie();
  const { review } = await (await GET(request(route, cookie))).json();
  state.interruption();
  const result = await POST(request(route, cookie, { review, confirm: true }));
  assert.deepEqual(await result.json(), { state: "linked" });
  assert.deepEqual(await (await GET(request(route, cookie))).json(), { state: "linked" });
  assert.equal(state.calls.filter(([path]) => path === "/identities/link-account").length, 1);
});
