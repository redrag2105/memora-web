import assert from "node:assert/strict";
import test from "node:test";
import { decodeAccountSession, encodeAccountSession } from "../server/account/session.ts";
import { AccountUpstreamError, createAccountUpstream } from "../server/account/upstream.ts";

const baseUrl = "https://fixture.example.test/api/v1";
const secret = Buffer.alloc(32, 117);
const config = { baseUrl, secret };
const now = Date.UTC(2030, 1, 2);
const publicUser = { id: "customer-1", email: "sample@example.test", fullName: "Sample Account",
  emailVerifiedAt: "2030-02-02T00:00:00Z", phone: "0999000000", authProvider: "LOCAL" };
const credentials = { email: publicUser.email, password: "fixture-password" };
const bearer = "fixture-bearer";
const access = { user: { ...publicUser, status: "ACTIVE" }, accessToken: bearer,
  tokenType: "Bearer", expiresInSeconds: 900 };
const refreshCookie = "refresh_fixture=r1; HttpOnly; Secure; Max-Age=86400; Path=/api/v1/auth";
const csrfCookie = "csrf_token=csrf-initial; Secure; Path=/api/v1/auth";
const session = {
  accessToken: bearer, accessExpiresAt: now + 900_000, expiresAt: now + 86_400_000,
  cookies: [{ name: "refresh_fixture", value: "r1", path: "/api/v1/auth", httpOnly: true, expiresAt: now + 86_400_000 }],
};

function reply(data, status = 200, cookies = []) {
  const headers = new Headers({ "Content-Type": "application/json" });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(JSON.stringify({ statusCode: status, data }), { status, headers });
}

function fixture(steps) {
  const seen = [];
  const client = createAccountUpstream(config, async (input, init) => {
    const step = steps[seen.length];
    assert.ok(step, "No unexpected upstream calls");
    const req = { url: String(input), ...init, headers: new Headers(init.headers) };
    seen.push(req);
    assert.equal(req.url, baseUrl + step.path);
    assert.equal(req.method, step.method ?? "POST");
    assert.equal(req.cache, "no-store");
    assert.equal(req.redirect, "manual");
    return step.response;
  }, () => now);
  return { client, seen };
}

test("account session ciphertext is random, authenticated, expiry-bound and not a readable token", () => {
  const encoded = encodeAccountSession(session, secret);
  assert.notEqual(encoded, encodeAccountSession(session, secret));
  assert.ok(!encoded.includes(bearer) && !encoded.includes("refresh_fixture"));
  assert.deepEqual(decodeAccountSession(encoded, secret, now), session);
  const tampered = (encoded[8] === "A" ? "B" : "A");
  assert.equal(decodeAccountSession(encoded.slice(0, 8) + tampered + encoded.slice(9), secret, now), null);
  assert.equal(decodeAccountSession(encoded, Buffer.alloc(32, 27), now), null);
  assert.equal(decodeAccountSession(encoded, secret, session.expiresAt), null);
  assert.equal(decodeAccountSession(encodeAccountSession({ ...session, cookies: [] }, secret), secret, now), null);
  assert.throws(() => encodeAccountSession({ ...session, accessToken: "a".repeat(3500) }, secret));
});

test("credentials send only fields for the documented auth operation and /me projects safe profile data", async () => {
  const { client, seen } = fixture([
    { path: "/auth/register", response: reply({ expiresInSeconds: 300 }, 202) },
    { path: "/auth/resend-verification", response: reply({ alreadyVerified: false }) },
    { path: "/auth/register/confirm", response: reply(access, 200, [refreshCookie, csrfCookie]) },
    { path: "/auth/login", response: reply(access, 200, [refreshCookie]) },
    { path: "/me", method: "GET", response: reply(access.user) },
  ]);
  const registration = { ...credentials, fullName: publicUser.fullName, confirmPassword: credentials.password };
  assert.deepEqual(await client.register(registration), { expiresInSeconds: 300 });
  assert.deepEqual(await client.resendVerification({ email: publicUser.email }), { alreadyVerified: false });
  assert.deepEqual((await client.confirmRegistration({ email: publicUser.email, otp: "012345" })).user, publicUser);
  const signedIn = await client.login(credentials);
  assert.deepEqual(signedIn, { user: publicUser, session });
  assert.deepEqual(await client.getMe(signedIn.session), publicUser);
  assert.deepEqual(JSON.parse(seen[0].body), registration);
  assert.equal(seen[0].headers.get("cookie"), null);
  assert.equal(seen[4].headers.get("cookie"), null);
  assert.equal(seen[4].headers.get("authorization"), "Bearer " + bearer);
});

test("refresh sends only scoped API cookies and rotates or clears each entry in the encrypted jar", async () => {
  const { client, seen } = fixture([
    { path: "/auth/csrf", method: "GET", response: reply({ csrfToken: "csrf-new" }, 200, [
      "csrf_token=csrf-new; Path=/api/v1/auth; Secure",
      "irrelevant=value; Path=/private; Secure",
      "foreign=value; Domain=other.example.test; Path=/api/v1/auth",
    ]) },
    { path: "/auth/refresh", response: reply({ ...access, accessToken: "rotated-bearer" }, 200, [
      "refresh_fixture=r2; Path=/api/v1/auth; HttpOnly; Secure; Max-Age=1000",
      "csrf_token=; Path=/api/v1/auth; Max-Age=0",
    ]) },
  ]);
  const rotated = await client.refresh(session);
  assert.equal(seen[0].headers.get("cookie"), "refresh_fixture=r1");
  assert.equal(seen[0].headers.get("authorization"), null);
  assert.equal(seen[1].headers.get("cookie"), "refresh_fixture=r1; csrf_token=csrf-new");
  assert.equal(seen[1].headers.get("x-csrf-token"), "csrf-new");
  assert.equal(rotated.session.accessToken, "rotated-bearer");
  assert.deepEqual(rotated.session.cookies, [
    { name: "refresh_fixture", value: "r2", path: "/api/v1/auth", httpOnly: true, expiresAt: now + 1_000_000 },
  ]);
  assert.equal(rotated.session.expiresAt, now + 1_000_000);
});

test("logout uses a recognized CSRF header and an inactive session never attempts refresh", async () => {
  const { client, seen } = fixture([
    { path: "/auth/csrf", method: "GET", response: new Response(null, { headers: {
      "X-CSRF-Token": "csrf-header", "Set-Cookie": "csrf_token=csrf-header; Path=/api/v1/auth",
    } }) },
    { path: "/auth/logout", response: new Response(null, { status: 200 }) },
  ]);
  await assert.rejects(client.refresh({ ...session, expiresAt: now }), { status: 401 });
  assert.equal(seen.length, 0);
  await client.logout(session);
  assert.equal(seen[1].headers.get("x-csrf-token"), "csrf-header");
  assert.match(seen[1].headers.get("cookie"), /csrf_token=csrf-header/);
});

test("an unrecognized CSRF body is rejected and errors never echo upstream secrets", async () => {
  const { client, seen } = fixture([
    { path: "/auth/csrf", method: "GET", response: reply({ otherField: "credential-in-error" }) },
    { path: "/auth/login", response: reply({ message: "password=credential-in-error" }, 401) },
  ]);
  await assert.rejects(client.refresh(session), { status: 502 });
  assert.equal(seen.length, 1);
  await assert.rejects(client.login(credentials), (error) =>
    error instanceof AccountUpstreamError && error.status === 401 && !error.message.includes("credential-in-error"));
});
