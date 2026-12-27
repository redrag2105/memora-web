import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { POST } from "../app/api/account/google/start/route.ts";
import { POST as accountAction } from "../app/api/account/[action]/route.ts";
import { ACCOUNT_PROFILE_COOKIE, ACCOUNT_SESSION_COOKIE, readAccountProfileCookie, readAccountSessionCookie } from "../server/account/session.ts";
import { googleCallbackPath, googleStartPath } from "./account-google.ts";
import { accountDestination, accountFlowHref, accountSignInHref } from "./account-destination.ts";

const origin = "https://memora.style";
const base = "https://gateway.example.test/api/v1";
const key = "8a".repeat(32);
const attemptId = "fixture-attempt-000000000001";
const code = "fixture-single-use-code-00000000000001";
const authorizationUrl = base + "/auth/google?attemptId=" + attemptId;
const user = { id: "customer-1", email: "customer@example.test", fullName: "Customer Name", authProvider: "GOOGLE" };
const first = "ce91f6d8-2198-41bb-8ac0-e9b59abbe0e3";
const second = "906f291a-28b4-46ca-ad17-21d822c5f3b2";
const checkout = "/checkout?ring=" + first + "&ring=" + second + "&resume=guest";
const order = "/orders?order=" + first;

function upstreamSession(version) {
  const headers = new Headers();
  headers.append("Set-Cookie", "memora_refresh=fixture-refresh-" + version + "; Secure; HttpOnly; Path=/api/v1/auth; Max-Age=600");
  headers.append("Set-Cookie", "memora_csrf=fixture-csrf-" + version + "; Secure; Path=/api/v1/auth; Max-Age=600");
  return Response.json({ data: { user, accessToken: "fixture-access-" + version, tokenType: "Bearer", expiresInSeconds: 60 } }, { headers });
}

function setup(t, { startStatus = 201, nextAuthorizationUrl = authorizationUrl, exchangeStatus = 200, refreshStatus = 200,
  webOrigin = origin, storedUser = user, linkUrl } = {}) {
  const callback = webOrigin + googleCallbackPath;
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_SESSION_SECRET: key, MEMORA_ACCOUNT_ORIGIN: webOrigin,
    ...(webOrigin !== origin && { NODE_ENV: "development" }) };
  const previous = Object.fromEntries(Object.keys(settings).map(name => [name, process.env[name]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  });

  const calls = [];
  let challenge;
  let exchangeUsed = false;
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const url = new URL(input);
    const headers = new Headers(options.headers);
    assert.ok(url.href.startsWith(base + "/"));
    assert.equal(options.redirect, "manual");
    assert.equal(options.credentials, "omit");
    assert.equal(options.cache, "no-store");
    const path = url.pathname.slice("/api/v1".length);
    calls.push(path);

    if (path === "/auth/google/mobile/start") {
      assert.equal(options.method, "POST");
      const body = JSON.parse(options.body);
      assert.equal(body.redirectUri, callback);
      assert.equal(body.codeChallengeMethod, "S256");
      assert.match(body.codeChallenge, /^[A-Za-z0-9_-]{43}$/);
      assert.deepEqual(Object.keys(body).sort(), ["codeChallenge", "codeChallengeMethod", "redirectUri"]);
      challenge = body.codeChallenge;
      if (startStatus !== 201) return Response.json({ message: "MOBILE_REDIRECT_URI_NOT_ALLOWED" }, { status: startStatus });
      return Response.json({ data: { attemptId, authorizationUrl: nextAuthorizationUrl, expiresIn: 600 } }, { status: 201 });
    }
    if (path === "/auth/google/mobile/exchange") {
      assert.equal(options.method, "POST");
      const body = JSON.parse(options.body);
      assert.equal(body.attemptId, attemptId);
      assert.equal(body.code, code);
      assert.match(body.codeVerifier, /^[A-Za-z0-9_-]{43}$/);
      assert.equal(createHash("sha256").update(body.codeVerifier).digest("base64url"), challenge);
      if (exchangeUsed || exchangeStatus !== 200) return Response.json({}, { status: exchangeUsed ? 401 : exchangeStatus });
      exchangeUsed = true;
      return upstreamSession(1);
    }
    if (path === "/auth/csrf" || path === "/auth/refresh") {
      assert.match(headers.get("Cookie"), /memora_refresh=fixture-refresh-1/);
      assert.match(headers.get("Cookie"), /memora_csrf=fixture-csrf-1/);
      if (path === "/auth/csrf") return Response.json({ data: { csrfToken: "fixture-csrf-1" } });
      assert.equal(options.method, "POST");
      assert.equal(headers.get("X-CSRF-Token"), "fixture-csrf-1");
      if (refreshStatus !== 200) return Response.json({}, { status: refreshStatus });
      return upstreamSession(2);
    }
    if (path === "/me") {
      assert.equal(headers.get("Authorization"), "Bearer fixture-access-1");
      return Response.json({ data: storedUser });
    }
    if (path === "/auth/google/link") {
      assert.equal(headers.get("Authorization"), "Bearer fixture-access-1");
      assert.equal(options.method, "POST");
      assert.deepEqual(JSON.parse(options.body), { password: "Fixture-password1" });
      return Response.json({ data: { state: "fixture-link-state", authorizationUrl: linkUrl } });
    }
    assert.fail("Unexpected Gateway call " + path);
  });

  return {
    calls,
    start: (next, from = webOrigin) => POST(new Request(webOrigin + accountFlowHref(googleStartPath, next), { method: "POST", headers: { Origin: from } })),
    async callback(query, cookie = "", id = attemptId) {
      const { GET } = await import("../app/api/account/google/callback/[attemptId]/route.ts");
      return GET(new Request(callback + "/" + id + "?" + new URLSearchParams(query), { headers: { Cookie: cookie } }),
        { params: Promise.resolve({ attemptId: id }) });
    },
    refresh: (cookie) => accountAction(new Request(webOrigin + "/api/account/refresh", { method: "POST",
      headers: { Origin: webOrigin, Cookie: cookie } }), { params: Promise.resolve({ action: "refresh" }) }),
    connect: (cookie, accountId = user.id, from = webOrigin) => accountAction(new Request(webOrigin + "/api/account/connect-google", { method: "POST",
      headers: { Origin: from, Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ accountId, currentPassword: "Fixture-password1" }) }), { params: Promise.resolve({ action: "connect-google" }) }),
  };
}

function cookieLine(response, name) {
  return response.headers.getSetCookie().find(value => value.startsWith(name + "="))?.split(";", 1)[0];
}

function flowCookie(response) {
  return cookieLine(response, "memora_account_google_pkce");
}

function resultError(response) {
  const error = new URL(response.headers.get("Location"), origin);
  assert.equal(error.pathname, "/auth/error");
  return [error.searchParams.get("error"), error.searchParams.get("next")];
}

test("an email collision preserves Checkout for recovery without creating a session", async (t) => {
  const app = setup(t);
  const start = await app.start(checkout);
  const response = await app.callback({ error: "EMAIL_LINK_REQUIRED" }, flowCookie(start));
  assert.deepEqual(resultError(response), ["email_already_registered", checkout]);
  assert.equal(cookieLine(response, ACCOUNT_SESSION_COOKIE), undefined);
  assert.deepEqual(app.calls, ["/auth/google/mobile/start"]);
});

test("Google connection requires the current password account and validates the Google redirect", async (t) => {
  const linkUrl = "https://accounts.google.com/o/oauth2/v2/auth?state=fixture-link-state";
  const app = setup(t, { storedUser: { ...user, authProvider: "LOCAL" }, linkUrl });
  const start = await app.start();
  const cookie = cookieLine(await app.callback({ code }, flowCookie(start)), ACCOUNT_SESSION_COOKIE);
  assert.equal((await app.connect(cookie, user.id, "https://unrelated.example.test")).status, 403);
  assert.equal((await app.connect("", user.id)).status, 401);
  assert.equal((await app.connect(cookie, "other-account")).status, 409);
  assert.equal(app.calls.filter((path) => path === "/auth/google/link").length, 0);
  const response = await app.connect(cookie);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { authorizationUrl: linkUrl });
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.equal(response.headers.getSetCookie().length, 0);
  assert.equal(app.calls.filter((path) => path === "/auth/google/link").length, 1);
});

test("Google connection omits a Gateway redirect to a different host", async (t) => {
  const app = setup(t, { storedUser: { ...user, authProvider: "LOCAL" },
    linkUrl: "https://outside.example.test/o/oauth2/v2/auth?state=fixture-link-state" });
  const start = await app.start();
  const cookie = cookieLine(await app.callback({ code }, flowCookie(start)), ACCOUNT_SESSION_COOKIE);
  const response = await app.connect(cookie);
  assert.equal(response.status, 502);
  assert.equal(Object.hasOwn(await response.json(), "authorizationUrl"), false);
});

test("sign-in destinations retain known page state and reject foreign, action and ambiguous paths", () => {
  const pages = [
    checkout, "/cart?ring=" + first, "/orders?order=" + first + "&payment=" + second,
    "/orders?order=" + first + "&view=guest", "/account/claims?claim=" + first + "&page=3&status=SUBMITTED",
    "/account/memory?card=" + first + "&page=2", "/consultation?view=account", "/privacy/requests",
    "/design/edit/" + first + "?scope=account", "/orders/" + first + "/personalize?ring=" + first + "&version=" + second,
    `/collection/aurelia/${first}?variant=${second}&size=12.5&package=FINGERPRINT&memory=1&stones=1%3A${second}`,
    `/design/custom/${first}?collection=nocturne&variant=${second}&size=13&package=SOUNDWAVE`,
    `/design/${first}?collection=nocturne&variant=${second}&size=13&package=SOUNDWAVE&memory=1&preset=1&stones=1%3A${second}`,
  ];
  for (const page of pages) assert.equal(new URL(accountSignInHref(page), origin).searchParams.get("next"), page);
  for (const value of [
    "https://outside.example/checkout", "//outside.example", "/\\outside.example", "/%2foutside.example",
    "/cart/../auth/callback", "/auth/callback", "/api/account/logout", "/profile?next=/cart", "/checkout?resume=a&resume=b",
    "/checkout?ring=%0a", ["/checkout", "/cart"], "/checkout#arbitrary",
    `/collection/aurelia/${first}?size=12%2Fauth`, `/design/custom/${first}?collection=%2F%2Foutside.example`,
    `/design/custom/${first}?variant=${second}&variant=${first}`, `/collection/aurelia/${first}?stones=1%3A%2F%2Foutside.example`,
    `/design/${first}?variant=${second}`, `/design/${first}?preset=1&preset=0`, `/design/${first}?preset=1&collection=%2F%2Foutside.example`,
  ]) assert.equal(accountDestination(value), undefined, String(value));
  assert.equal(accountDestination("/orders?order=" + first + "&token=discarded"), "/orders?order=" + first);
  assert.equal(accountDestination("/order-status?order=" + first + "&token=discarded"), "/orders?order=" + first);
});

test("approved Gateway-owned Google login returns to checkout and rotates the private Web session", async (t) => {
  const app = setup(t);
  const start = await app.start(checkout);
  assert.equal(start.headers.get("Location"), authorizationUrl);
  assert.match(start.headers.getSetCookie()[0], /HttpOnly; SameSite=Lax; Secure/);
  assert.match(start.headers.getSetCookie()[0], new RegExp("Path=" + googleCallbackPath + "/" + attemptId + ";"));
  assert.deepEqual(app.calls, ["/auth/google/mobile/start"]);
  const response = await app.callback({ code, next: "/privacy/requests" }, flowCookie(start));
  assert.equal(response.headers.get("Location"), checkout);
  assert.match(response.headers.getSetCookie()[0], /Max-Age=0/);
  const cookie = cookieLine(response, ACCOUNT_SESSION_COOKIE);
  assert.doesNotMatch(cookie, /fixture-refresh|fixture-csrf|fixture-access/);
  const session = readAccountSessionCookie(cookie, Buffer.from(key, "hex"));
  assert.deepEqual(readAccountProfileCookie(cookieLine(response, ACCOUNT_PROFILE_COOKIE), session, Buffer.from(key, "hex"), base), user);
  assert.equal(session.accessToken, "fixture-access-1");
  assert.deepEqual(session.cookies.map(({ value }) => value), ["fixture-refresh-1", "fixture-csrf-1"]);

  const renewed = await app.refresh(cookie);
  assert.equal(renewed.status, 200);
  const rotated = readAccountSessionCookie(cookieLine(renewed, ACCOUNT_SESSION_COOKIE), Buffer.from(key, "hex"));
  assert.equal(rotated.accessToken, "fixture-access-2");
  assert.deepEqual(rotated.cookies.map(({ value }) => value), ["fixture-refresh-2", "fixture-csrf-2"]);
  assert.deepEqual(app.calls, ["/auth/google/mobile/start", "/auth/google/mobile/exchange", "/auth/csrf", "/auth/refresh"]);
});

test("allowed HTTP localhost Google handoff sets a local session and preserves both Checkout rings", async (t) => {
  const app = setup(t, { webOrigin: "http://localhost:5176" });
  const start = await app.start(checkout);
  assert.equal(start.headers.get("Location"), authorizationUrl);
  assert.doesNotMatch(start.headers.getSetCookie()[0], /; Secure/);
  const response = await app.callback({ code }, flowCookie(start));
  assert.equal(response.headers.get("Location"), checkout);
  const session = response.headers.getSetCookie().find((cookie) => cookie.startsWith(ACCOUNT_SESSION_COOKIE + "="));
  assert.match(session, /HttpOnly; SameSite=Lax/);
  assert.doesNotMatch(session, /; Secure/);
});

test("Gateway Google preserves an order destination and rejects reuse of the single-use code", async (t) => {
  const app = setup(t);
  const flow = flowCookie(await app.start(order));
  assert.equal((await app.callback({ code }, flow)).headers.get("Location"), order);
  const repeated = await app.callback({ code }, flow);
  assert.deepEqual(resultError(repeated), ["oauth_state_expired", order]);
  assert.equal(cookieLine(repeated, ACCOUNT_SESSION_COOKIE), undefined);
});

test("foreign origins, forged cookies and a changed attempt cannot exchange a Google code", async (t) => {
  const app = setup(t);
  assert.equal((await app.start(checkout, "https://other.example")).status, 403);
  const flow = flowCookie(await app.start(checkout));
  assert.deepEqual(resultError(await app.callback({ code }, flow, "fixture-wrong-attempt-00001")), ["oauth_state_expired", null]);
  assert.deepEqual(resultError(await app.callback({ code }, flow + "!")), ["oauth_state_expired", null]);
  assert.deepEqual(app.calls, ["/auth/google/mobile/start"]);
});

test("Gateway cancellation, staff rejection, and mixed outcomes preserve the destination without exchanging", async (t) => {
  const app = setup(t);
  const flow = flowCookie(await app.start(checkout));
  for (const [query, message] of [
    [{ error: "ACCESS_DENIED" }, "google_cancelled"],
    [{ error: "STAFF_GOOGLE_LOGIN_FORBIDDEN" }, "staff_google_login_forbidden"],
    [{ error: "OAUTH_STATE_INVALID" }, "oauth_state_expired"],
    [{ error: "ACCESS_DENIED", code }, "sign_in_failed"],
  ]) {
    const response = await app.callback(query, flow);
    assert.deepEqual(resultError(response), [message, checkout]);
    assert.match(response.headers.getSetCookie()[0], /Max-Age=0/);
  }
  assert.deepEqual(app.calls, ["/auth/google/mobile/start"]);
});

test("Gateway allowlist rejection keeps the original checkout and issues no flow cookie", async (t) => {
  const app = setup(t, { startStatus: 400 });
  const failure = await app.start(checkout);
  assert.deepEqual(resultError(failure), ["google_handoff_unavailable", checkout]);
  assert.equal(failure.headers.getSetCookie().length, 0);
  assert.deepEqual(app.calls, ["/auth/google/mobile/start"]);
});

test("Gateway start throttling reports a retry state without issuing a flow cookie", async (t) => {
  const app = setup(t, { startStatus: 429 });
  const failure = await app.start(checkout);
  assert.deepEqual(resultError(failure), ["rate_limited", checkout]);
  assert.equal(failure.headers.getSetCookie().length, 0);
});

test("Google start does not redirect to an untrusted Gateway authorization response", async (t) => {
  const app = setup(t, { nextAuthorizationUrl: "https://other.example/auth/google?attemptId=" + attemptId });
  const failure = await app.start(order);
  assert.deepEqual(resultError(failure), ["google_unavailable", order]);
  assert.equal(failure.headers.getSetCookie().length, 0);
});

test("An exchange denied for staff preserves the original destination", async (t) => {
  const app = setup(t, { exchangeStatus: 403 });
  const response = await app.callback({ code }, flowCookie(await app.start(order)));
  assert.deepEqual(resultError(response), ["staff_google_login_forbidden", order]);
  assert.equal(cookieLine(response, ACCOUNT_SESSION_COOKIE), undefined);
});

test("A Gateway refresh rejected for CSRF clears the Web session", async (t) => {
  const app = setup(t, { refreshStatus: 403 });
  const signedIn = await app.callback({ code }, flowCookie(await app.start(order)));
  const cookie = cookieLine(signedIn, ACCOUNT_SESSION_COOKIE);
  assert.ok(cookie);
  const refresh = await app.refresh(cookie);
  assert.deepEqual(await refresh.json(), { state: "signed-out" });
  assert.match(refresh.headers.getSetCookie()[0], /Max-Age=0/);
});
