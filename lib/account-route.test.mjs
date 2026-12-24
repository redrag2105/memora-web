import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST } from "../app/api/account/[action]/route.ts";
import { getAccountConfig } from "../server/account/config.ts";
import { ACCOUNT_PROFILE_COOKIE, ACCOUNT_SESSION_COOKIE, readAccountProfileCookie, readAccountSessionCookie } from "../server/account/session.ts";

const appOrigin = "https://shop.example";
const baseUrl = "http://127.0.0.1:4010/api/v1";
const secret = "ab".repeat(32);
const email = "customer@example.test";
const password = "Fixture-password-42";
const account = { id: "fixture", email, fullName: "Memora Customer", emailVerifiedAt: "2026-12-03T00:00:00Z", authProvider: "LOCAL" };
const accountResponse = {
  ...account, status: "ACTIVE", createdAt: "2026-12-03", updatedAt: "2026-12-03",
};

function envelope(data, status = 200, headers) {
  return Response.json({ statusCode: status, message: "SUCCESS", data }, { status, headers });
}

function cookiePair(response) {
  return response.headers.get("set-cookie")?.split(";")[0];
}

function profilePair(response) {
  return response.headers.getSetCookie().find((cookie) => cookie.startsWith(ACCOUNT_PROFILE_COOKIE + "="))?.split(";", 1)[0];
}

function context(action) {
  return { params: Promise.resolve({ action }) };
}

function request(action, body, cookie, origin = appOrigin) {
  return new Request(`http://internal.example/api/account/${action}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(body !== undefined && { Origin: origin, "Content-Type": "application/json" }),
      ...(cookie && { Cookie: cookie }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

test("account configuration stays off with missing credentials or an insecure remote upstream", () => {
  assert.equal(getAccountConfig({}), null);
  assert.equal(getAccountConfig({ MEMORA_ACCOUNT_API_BASE_URL: baseUrl, MEMORA_ACCOUNT_SESSION_SECRET: "short" }), null);
  assert.equal(getAccountConfig({ MEMORA_ACCOUNT_API_BASE_URL: "http://auth.example/api/v1", MEMORA_ACCOUNT_SESSION_SECRET: secret }), null);
  assert.equal(getAccountConfig({ MEMORA_ACCOUNT_API_BASE_URL: baseUrl, MEMORA_ACCOUNT_SESSION_SECRET: secret })?.baseUrl, baseUrl);
});

test("login exposes email verification only for IAM’s recognized credential-checked response", async (t) => {
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: baseUrl, MEMORA_ACCOUNT_SESSION_SECRET: secret, MEMORA_ACCOUNT_ORIGIN: appOrigin };
  for (const [key, value] of Object.entries(settings)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => { if (previous === undefined) delete process.env[key]; else process.env[key] = previous; });
  }
  for (const [message, expected] of [
    ["Email is not verified", { error: "Verify your email to finish setting up your account.", code: "email_verification_required" }],
    ["Invalid email or password", { error: "Your email or password is incorrect. Please try again." }],
    ["An unrelated upstream diagnostic", { error: "Your email or password is incorrect. Please try again." }],
  ]) {
    const fetch = t.mock.method(globalThis, "fetch", () => Response.json({ message }, { status: 401 }));
    try {
      const response = await POST(request("login", { email, password }), context("login"));
      assert.equal(response.status, 401);
      assert.equal(response.headers.get("set-cookie"), null);
      assert.deepEqual(await response.json(), expected);
    } finally {
      fetch.mock.restore();
    }
  }
});

test("checkout recognizes anonymous requests independently of account configuration", async (t) => {
  for (const name of ["MEMORA_ACCOUNT_API_BASE_URL", "MEMORA_ACCOUNT_SESSION_SECRET"]) {
    const saved = process.env[name];
    delete process.env[name];
    t.after(() => { if (saved !== undefined) process.env[name] = saved; });
  }
  const calls = t.mock.method(globalThis, "fetch", () => { throw new Error("Unexpected upstream request"); });
  const read = (cookie) => GET(request("session?verify=1", undefined, cookie), context("session"));
  const anonymous = await read(`other_${ACCOUNT_SESSION_COOKIE}=unrelated`);
  assert.equal(anonymous.status, 200);
  assert.deepEqual(await anonymous.json(), { state: "signed-out" });
  for (const marker of [ACCOUNT_SESSION_COOKIE, ACCOUNT_PROFILE_COOKIE]) {
    const unknown = await read(`${marker}=`);
    assert.equal(unknown.status, 503);
    assert.equal(unknown.headers.get("set-cookie"), null);
  }
  assert.equal(calls.mock.callCount(), 0);
});

test("account routes use an encrypted browser cookie, rotate it, and hide upstream credentials", async (t) => {
  const settings = {
    MEMORA_ACCOUNT_API_BASE_URL: baseUrl,
    MEMORA_ACCOUNT_SESSION_SECRET: secret,
    MEMORA_ACCOUNT_ORIGIN: appOrigin,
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
  let csrfReads = 0;
  let csrfAvailable = true;
  let meUnauthorized = false;
  let refreshAuthorized = true;
  let logoutAvailable = true;
  let logoutAllAvailable = true;
  let passwordStatus = 200;
  let phone;
  let authProvider = "LOCAL";
  let disconnectResponse;
  let expectedProfile = { fullName: "Updated Customer" };
  const newPassword = "Fixture-change-42";
  function credentials(refreshId) {
    const headers = new Headers();
    headers.append("Set-Cookie", `upstream_refresh=${refreshId}; Path=/api/v1/auth; HttpOnly; Max-Age=180`);
    headers.append("Set-Cookie", "upstream_csrf=csrf-fixture; Path=/api/v1/auth; Max-Age=180");
    return envelope({ user: accountResponse, accessToken: `bearer-${refreshId}`, tokenType: "Bearer", expiresInSeconds: 60 }, 200, headers);
  }
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    const path = new URL(url).pathname;
    const headers = new Headers(init.headers);
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push(path);
    if (path.endsWith("/auth/register")) {
      assert.deepEqual(body, { email, fullName: account.fullName, password, confirmPassword: password });
      return envelope({ expiresInSeconds: 300 }, 202);
    }
    if (path.endsWith("/auth/resend-verification")) {
      assert.deepEqual(body, { email });
      return envelope({ alreadyVerified: false });
    }
    if (path.endsWith("/auth/register/confirm") || path.endsWith("/auth/login")) {
      assert.equal(headers.get("cookie"), null);
      return credentials("refresh-one");
    }
    if (path.endsWith("/auth/csrf")) {
      assert.match(headers.get("cookie"), /upstream_refresh=refresh-(one|two)/);
      csrfReads++;
      return csrfAvailable ? envelope({ csrfToken: "csrf-fixture" }) : new Response(null, { status: 503 });
    }
    if (path.endsWith("/auth/refresh") || path.endsWith("/auth/logout")) {
      assert.equal(headers.get("x-csrf-token"), "csrf-fixture");
      assert.match(headers.get("cookie"), /upstream_refresh=refresh-(one|two)/);
      if (path.endsWith("/auth/refresh")) {
        return refreshAuthorized ? credentials("refresh-two") : new Response(null, { status: 401 });
      }
      return logoutAvailable ? new Response(null, { status: 200 }) : new Response(null, { status: 503 });
    }
    if (path.endsWith("/auth/logout-all")) {
      assert.equal(init.method, "POST");
      assert.equal(headers.get("authorization"), "Bearer bearer-refresh-one");
      assert.equal(headers.get("x-csrf-token"), null);
      assert.equal(headers.get("cookie"), null);
      return new Response(password, { status: logoutAllAvailable ? 200 : 503 });
    }
    if (path.endsWith("/auth/password/change")) {
      assert.equal(init.method, "POST");
      assert.equal(headers.get("authorization"), "Bearer bearer-refresh-one");
      assert.equal(headers.get("cookie"), null);
      assert.deepEqual(body, { currentPassword: password, password: newPassword, confirmPassword: newPassword });
      return new Response(password, { status: passwordStatus });
    }
    if (path.endsWith("/auth/google/link")) {
      assert.equal(init.method, "DELETE");
      assert.equal(init.redirect, "manual");
      assert.equal(headers.get("authorization"), "Bearer bearer-refresh-one");
      assert.equal(headers.get("cookie"), null);
      assert.equal(headers.get("x-csrf-token"), null);
      assert.deepEqual(body, { password });
      return disconnectResponse();
    }
    if (path.endsWith("/me")) {
      assert.equal(headers.get("cookie"), null);
      assert.match(headers.get("authorization"), /^Bearer bearer-refresh-(one|two)$/);
      if (init.method === "PATCH") {
        assert.deepEqual(body, expectedProfile);
        if (Object.hasOwn(body, "phone")) phone = body.phone ?? undefined;
        return envelope({ ...accountResponse, fullName: body.fullName ?? account.fullName, phone });
      }
      return meUnauthorized ? new Response(null, { status: 401 }) : envelope({ ...accountResponse, phone, authProvider });
    }
    throw new Error(`Unexpected fixture request ${path}`);
  });

  const post = (action, body, cookie, origin) => POST(request(action, body, cookie, origin), context(action));
  const readSession = (cookie) => GET(request("session", undefined, cookie), context("session"));

  assert.equal((await readSession()).headers.get("cache-control"), "private, no-store");
  assert.equal((await post("login", { email, password }, undefined, "https://other.example")).status, 403);
  const registration = { email, password, confirmPassword: password, fullName: account.fullName };
  for (const [input, message] of [
    [{ ...registration, email: "a@b.c" }, /valid email address/],
    [{ ...registration, password: "lowercase42!", confirmPassword: "lowercase42!" }, /uppercase letter/],
    [{ ...registration, confirmPassword: "different" }, /passwords do not match/],
  ]) {
    const rejected = await post("register", input);
    assert.equal(rejected.status, 400);
    assert.match((await rejected.json()).error, message);
  }
  assert.deepEqual(calls, []);

  assert.deepEqual(await (await post("register", registration)).json(), { expiresInSeconds: 300 });
  assert.deepEqual(await (await post("resend", { email })).json(), { alreadyVerified: false });
  const confirmed = await post("confirm", { email, otp: "123456" }, "guestCart=old");
  assert.equal(confirmed.status, 200);
  assert.deepEqual(await confirmed.json(), { state: "signed-in", account });
  const sessionCookie = cookiePair(confirmed);
  const initialProfile = profilePair(confirmed);
  assert.match(initialProfile, /^memora_account_profile=v1\./);
  assert.match(confirmed.headers.get("set-cookie"), /HttpOnly; Secure/i);
  assert.doesNotMatch(sessionCookie, /upstream|refresh-one|customer/);
  const initialCalls = calls.length;
  assert.deepEqual(await (await readSession(sessionCookie + "; " + initialProfile)).json(), { state: "signed-in", account });
  assert.deepEqual(await (await readSession(initialProfile)).json(), { state: "signed-out" });
  assert.equal(calls.length, initialCalls);
  assert.match(profilePair(await readSession(sessionCookie)), /^memora_account_profile=v1\./);
  assert.deepEqual(await (await readSession(sessionCookie)).json(), { state: "signed-in", account });
  assert.deepEqual(await (await readSession(sessionCookie + "tampered")).json(), { state: "signed-out" });

  meUnauthorized = true;
  assert.deepEqual(await (await readSession(sessionCookie)).json(), { state: "refresh-required" });
  const refreshed = await post("refresh", { recover: true }, sessionCookie + "; " + initialProfile);
  assert.deepEqual(await refreshed.json(), { state: "signed-in", account });
  assert.notEqual(cookiePair(refreshed), sessionCookie);
  assert.equal(csrfReads, 1);
  const key = Buffer.from(secret, "hex");
  const renewedSession = readAccountSessionCookie(cookiePair(refreshed), key);
  assert.equal(readAccountProfileCookie(initialProfile, renewedSession, key, baseUrl), undefined);
  assert.equal(readAccountProfileCookie(profilePair(refreshed), renewedSession, key, "https://other.example/api/v1"), undefined);
  assert.deepEqual(readAccountProfileCookie(profilePair(refreshed), renewedSession, key, baseUrl), account);
  meUnauthorized = false;
  const concurrent = await post("refresh", { recover: true }, cookiePair(refreshed));
  assert.deepEqual(await concurrent.json(), { state: "signed-in", account });
  assert.ok(concurrent.headers.getSetCookie().every((value) => value.startsWith(ACCOUNT_PROFILE_COOKIE + "=")));
  assert.equal(csrfReads, 1);

  logoutAvailable = false;
  const failedLogout = await post("logout", {}, cookiePair(refreshed));
  assert.equal(failedLogout.status, 502);
  assert.equal(failedLogout.headers.get("set-cookie"), null);
  logoutAvailable = true;
  const logout = await post("logout", {}, cookiePair(refreshed));
  assert.deepEqual(await logout.json(), { state: "signed-out" });
  assert.match(logout.headers.get("set-cookie"), /Max-Age=0/i);

  const signedIn = await post("login", { email, password });
  assert.deepEqual(await signedIn.json(), { state: "signed-in", account });
  refreshAuthorized = false;
  const rejectedCheckout = await POST(request("refresh", { checkout: true }, sessionCookie), context("refresh"));
  assert.equal(rejectedCheckout.status, 401);
  assert.equal(rejectedCheckout.headers.get("set-cookie"), null);
  const invalidCheckout = await GET(request("session?verify=1", undefined, sessionCookie + "tampered"), context("session"));
  assert.equal(invalidCheckout.status, 401);
  assert.equal(invalidCheckout.headers.get("set-cookie"), null);
  const expired = await post("refresh", {}, cookiePair(signedIn));
  assert.deepEqual(await expired.json(), { state: "signed-out" });
  assert.match(expired.headers.get("set-cookie"), /Max-Age=0/i);

  const accountId = account.id;
  const profile = { accountId, fullName: " Updated Customer " };
  const change = { accountId, currentPassword: password, password: newPassword, confirmPassword: newPassword };

  await t.test("Google disconnect requires a verified hybrid account and confirms the result without replacing the session", async () => {
    const input = { accountId, currentPassword: password };
    const action = "disconnect-google";
    const count = calls.length;
    meUnauthorized = false;
    assert.equal((await post(action, input, sessionCookie, "https://elsewhere.example")).status, 403);
    assert.equal((await post(action, { ...input, currentPassword: "short" }, sessionCookie)).status, 400);
    assert.equal(calls.length, count);
    assert.deepEqual(await (await post(action, input)).json(), { state: "signed-out" });

    for (const provider of ["GOOGLE", "LOCAL", "UNRECOGNIZED"]) {
      authProvider = provider;
      assert.equal((await post(action, input, sessionCookie)).status, 409);
      assert.equal(calls.at(-1), "/api/v1/me");
    }

    authProvider = "HYBRID";
    const current = await (await readSession(sessionCookie)).json();
    assert.equal(current.account.authProvider, "HYBRID");
    assert.equal((await post(action, { ...input, accountId: "former-customer" }, sessionCookie)).status, 409);
    meUnauthorized = true;
    assert.deepEqual(await (await post(action, input, sessionCookie)).json(), { state: "refresh-required" });
    assert.ok(calls.slice(count).every((path) => path === "/api/v1/me"));
    meUnauthorized = false;

    disconnectResponse = () => new Response(null, { status: 401 });
    const badPassword = await post(action, input, sessionCookie);
    assert.equal(badPassword.status, 400);
    assert.match((await badPassword.json()).error, /current Memora password/);
    assert.equal(badPassword.headers.get("set-cookie"), null);

    disconnectResponse = () => {
      meUnauthorized = true;
      return new Response(null, { status: 401 });
    };
    const expiredDuringDisconnect = await post(action, input, sessionCookie);
    assert.equal(expiredDuringDisconnect.status, 401);
    assert.match((await expiredDuringDisconnect.json()).error, /Sign in again/);
    assert.deepEqual(calls.slice(-3), ["/api/v1/me", "/api/v1/auth/google/link", "/api/v1/me"]);
    meUnauthorized = false;

    for (const invalid of [{ ...accountResponse, id: "wrong-user" }, { ...accountResponse, authProvider: "HYBRID" }]) {
      disconnectResponse = () => envelope(invalid);
      const changed = await post(action, input, sessionCookie);
      assert.equal(changed.status, 502);
      assert.match((await changed.json()).error, /Refresh the account page/);
      assert.equal(changed.headers.get("set-cookie"), null);
    }

    disconnectResponse = () => {
      authProvider = "LOCAL";
      return new Response(null, { status: 503 });
    };
    const recovered = await post(action, input, sessionCookie);
    assert.deepEqual(await recovered.json(), { state: "signed-in", account });
    assert.match(profilePair(recovered), /^memora_account_profile=v1\./);
    assert.deepEqual(calls.slice(-3), ["/api/v1/me", "/api/v1/auth/google/link", "/api/v1/me"]);

    authProvider = "HYBRID";
    disconnectResponse = () => {
      authProvider = "LOCAL";
      return envelope(accountResponse);
    };
    const beforeDisconnect = calls.length;
    const result = await post(action, input, sessionCookie);
    assert.deepEqual(await result.json(), { state: "signed-in", account });
    assert.match(profilePair(result), /^memora_account_profile=v1\./);
    assert.equal((await post(action, input, sessionCookie)).status, 409);
    assert.deepEqual(calls.slice(beforeDisconnect), ["/api/v1/me", "/api/v1/auth/google/link", "/api/v1/me"]);
  });

  await t.test("profile edits forward only the current customer's full name", async () => {
    const previousCalls = calls.length;
    assert.equal((await post("profile", profile, sessionCookie, "https://elsewhere.example")).status, 403);
    assert.equal((await post("profile", { ...profile, phone: "some number" }, sessionCookie)).status, 400);
    assert.equal((await post("profile", { ...profile, fullName: " " }, sessionCookie)).status, 400);
    assert.equal(calls.length, previousCalls);
    assert.deepEqual(await (await post("profile", profile)).json(), { state: "signed-out" });
    meUnauthorized = true;
    assert.deepEqual(await (await post("profile", profile, sessionCookie)).json(), { state: "refresh-required" });
    meUnauthorized = false;
    assert.equal((await post("profile", { ...profile, accountId: "former-customer" }, sessionCookie)).status, 409);
    const updated = await post("profile", profile, sessionCookie);
    assert.ok(updated.headers.getSetCookie().every((value) => value.startsWith(ACCOUNT_PROFILE_COOKIE + "=")));
    const beforeDisplay = calls.length;
    assert.equal((await (await readSession(sessionCookie + "; " + profilePair(updated))).json()).account.fullName, "Updated Customer");
    assert.equal(calls.length, beforeDisplay);
    assert.deepEqual(await updated.json(), { state: "signed-in", account: { ...account, fullName: "Updated Customer" } });
  });

  await t.test("profile phone set, omit and clear apply only to the current account", async () => {
    const number = "+84912345678";
    expectedProfile = { phone: number };
    const set = await post("profile", { accountId, phone: number }, sessionCookie);
    assert.equal(set.status, 200);
    assert.deepEqual(await set.json(), { state: "signed-in", account: { ...account, phone: number } });
    expectedProfile = { fullName: "Updated Customer" };
    const named = await post("profile", profile, sessionCookie);
    assert.equal((await named.json()).account.phone, number);

    const beforeClear = calls.length;
    assert.equal((await post("profile", { accountId }, sessionCookie)).status, 400);
    assert.equal((await post("profile", { accountId, phone: 912345678 }, sessionCookie)).status, 400);
    assert.equal((await post("profile", { accountId, phone: "x".repeat(31) }, sessionCookie)).status, 400);
    assert.equal(calls.length, beforeClear);

    expectedProfile = { phone: null };
    const cleared = await post("profile", { accountId, phone: null }, sessionCookie);
    assert.deepEqual(await cleared.json(), { state: "signed-in", account });
    assert.match(profilePair(cleared), /^memora_account_profile=v1\./);
  });

  await t.test("password change verifies matching inputs and clears the local cookie only after success", async () => {
    const previousCalls = calls.length;
    assert.equal((await post("password", { ...change, confirmPassword: "different-password" }, sessionCookie)).status, 400);
    assert.equal(calls.length, previousCalls);
    passwordStatus = 401;
    const denied = await post("password", change, sessionCookie);
    assert.equal(denied.status, 400);
    assert.equal(denied.headers.get("set-cookie"), null);
    assert.doesNotMatch(await denied.text(), /Fixture-password/);
    passwordStatus = 503;
    const unavailable = await post("password", change, sessionCookie);
    assert.equal(unavailable.status, 502);
    assert.equal(unavailable.headers.get("set-cookie"), null);
    passwordStatus = 200;
    const changed = await post("password", change, sessionCookie);
    assert.deepEqual(await changed.json(), { state: "signed-out", completed: true });
    assert.match(changed.headers.get("set-cookie"), /Max-Age=0/i);
  });

  await t.test("sign-out on all devices verifies origin and account before bearer-only revocation", async () => {
    csrfAvailable = false;
    const before = calls.length;
    const previousCsrfReads = csrfReads;
    assert.equal((await post("logout-all", { accountId }, sessionCookie, "https://other.example")).status, 403);
    assert.equal((await post("logout-all", { accountId: "different-account" }, sessionCookie)).status, 409);
    assert.deepEqual(calls.slice(before), ["/api/v1/me"]);

    logoutAllAvailable = false;
    const failed = await post("logout-all", { accountId }, sessionCookie);
    assert.equal(failed.status, 502);
    assert.equal(failed.headers.get("set-cookie"), null);
    logoutAllAvailable = true;
    const done = await post("logout-all", { accountId }, sessionCookie);
    assert.deepEqual(await done.json(), { state: "signed-out", completed: true });
    assert.match(done.headers.get("set-cookie"), /Max-Age=0/i);
    assert.equal(csrfReads, previousCsrfReads);
    assert.deepEqual(calls.slice(before + 1), [
      "/api/v1/me", "/api/v1/auth/logout-all", "/api/v1/me", "/api/v1/auth/logout-all",
    ]);
  });
});

test("password recovery forwards strict anonymous requests, hides account existence and clears session only after reset", async (t) => {
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: baseUrl, MEMORA_ACCOUNT_SESSION_SECRET: secret, MEMORA_ACCOUNT_ORIGIN: appOrigin };
  const before = Object.fromEntries(Object.keys(settings).map((name) => [name, process.env[name]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [name, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  const token = "FixtureRecoveryToken1234567890123456789012A";
  const calls = [];
  let upstreamStatus = 200;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = new URL(url).pathname;
    const headers = new Headers(init.headers);
    assert.equal(headers.get("Cookie"), null);
    assert.equal(headers.get("Authorization"), null);
    assert.equal(init.cache, "no-store");
    assert.equal(init.method, "POST");
    calls.push(path);
    if (path.endsWith("/auth/password/forgot")) {
      assert.deepEqual(JSON.parse(init.body), { email });
      return envelope({ accepted: true, ignored: "private" }, upstreamStatus);
    }
    assert.ok(path.endsWith("/auth/password/reset"));
    assert.deepEqual(JSON.parse(init.body), { recoveryCredential: token, password, confirmPassword: password });
    return envelope(null, upstreamStatus);
  });
  const post = (action, body, cookie, origin) => POST(request(action, body, cookie, origin), context(action));
  const forgot = { email };
  assert.equal((await post("forgot-password", forgot, undefined, "https://other.example")).status, 403);
  assert.equal((await post("forgot-password", { ...forgot, returnUrl: "https://other.example" })).status, 400);
  const accepted = await post("forgot-password", forgot, "memora_account_session=fixture");
  assert.deepEqual(await accepted.json(), { accepted: true });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.headers.get("set-cookie"), null);
  upstreamStatus = 429;
  assert.equal((await post("forgot-password", forgot)).status, 429);

  const { GET: enterRecovery } = await import("../app/(marketing)/reset-password/route.ts");
  const link = (credential) => new Request(`${appOrigin}/reset-password?token=${credential}`);
  for (const malformed of ["broken", `${token}&token=${token}`]) {
    const rejected = await enterRecovery(link(malformed));
    assert.equal(rejected.headers.get("location"), "/account/reset-password");
    assert.equal(rejected.headers.get("set-cookie"), null);
  }
  const entered = await enterRecovery(link(token));
  const location = entered.headers.get("location");
  assert.equal(entered.status, 303);
  assert.match(location, /^\/account\/reset-password#request=[a-zA-Z0-9_-]+$/);
  assert.equal(entered.headers.get("referrer-policy"), "no-referrer");
  assert.equal(entered.headers.get("cache-control"), "private, no-store");
  assert.doesNotMatch(`${location} ${entered.headers.get("set-cookie")} ${await entered.text()}`, new RegExp(token));
  assert.match(entered.headers.get("set-cookie"), /Path=\/api\/account\/reset-password; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax/);
  const recoveryCookie = cookiePair(entered);
  const requestId = location.split("#request=")[1];
  const reset = { requestId, password, confirmPassword: password };
  const session = `memora_account_session=fixture; ${recoveryCookie}`;
  const secondLink = await enterRecovery(link("B".repeat(42) + "A"));
  const count = calls.length;
  assert.equal((await post("reset-password", reset, session, "https://other.example")).status, 403);
  assert.equal((await post("reset-password", reset, recoveryCookie + "tampered")).status, 410);
  assert.equal((await post("reset-password", reset, cookiePair(secondLink))).status, 410);
  assert.equal((await post("reset-password", { ...reset, password: "password1", confirmPassword: "password1" }, session)).status, 400);
  assert.equal((await post("reset-password", { ...reset, recoveryCredential: token }, session)).status, 400);
  assert.equal(calls.length, count);

  upstreamStatus = 503;
  const unavailable = await post("reset-password", reset, session);
  assert.equal(unavailable.status, 502);
  assert.equal(unavailable.headers.get("set-cookie"), null);
  upstreamStatus = 429;
  const limited = await post("reset-password", reset, session);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("set-cookie"), null);
  upstreamStatus = 401;
  const expired = await post("reset-password", reset, session);
  assert.equal(expired.status, 410);
  assert.doesNotMatch(expired.headers.get("set-cookie"), /memora_account_session/);
  assert.doesNotMatch(await expired.text(), new RegExp(token));

  upstreamStatus = 200;
  const completed = await post("reset-password", reset, session);
  assert.equal(completed.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await completed.json(), { state: "signed-out", completed: true });
  assert.equal(completed.headers.getSetCookie().length, 3);
  assert.ok(completed.headers.getSetCookie().every((cookie) => /Max-Age=0/.test(cookie)));
});
