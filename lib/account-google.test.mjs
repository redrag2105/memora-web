import assert from "node:assert/strict";
import test from "node:test";
import { POST } from "../app/api/account/google/start/route.ts";
import { GET } from "../app/api/account/google/callback/route.ts";
import { GET as completeSignIn } from "../app/auth/callback/route.ts";
import { ACCOUNT_SESSION_COOKIE, readAccountSessionCookie } from "../server/account/session.ts";
import { googleCallbackPath, googleStartPath } from "./account-google.ts";
import { accountDestination, accountFlowHref, accountSignInHref } from "./account-destination.ts";

const origin = "https://customer.example.test";
const base = "https://gateway.example.test/api/v1";
const key = "8a".repeat(32);
const state = "gateway-state";
const callback = origin + googleCallbackPath;
const sessionCookie = "fixture_refresh=fixture-session; Secure; HttpOnly; Path=/api/v1/auth; Max-Age=600";
const csrfCookie = "memora_csrf=fixture-csrf; Secure; Path=/api/v1/auth; Max-Age=600";
const user = { id: "customer-1", email: "customer@example.test", fullName: "Customer Name", authProvider: "GOOGLE" };

function setup(t, { configuredCallback = callback, outcome = origin + "/auth/callback" } = {}) {
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_SESSION_SECRET: key, MEMORA_ACCOUNT_ORIGIN: origin };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const target = new URL(input);
    const headers = new Headers(options.headers);
    assert.ok(input.startsWith(base + "/auth/"));
    assert.equal(options.redirect, "manual");
    assert.equal(options.credentials, "omit");
    assert.equal(options.cache, "no-store");
    const path = target.pathname.slice("/api/v1".length);
    calls.push(path);
    if (path === "/auth/google") {
      const location = "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ redirect_uri: configuredCallback, state });
      const responseHeaders = new Headers({ Location: location });
      responseHeaders.append("Set-Cookie", "memora_oauth=fixture-oauth; Secure; HttpOnly; Path=/api/v1/auth/google; Max-Age=300");
      responseHeaders.append("Set-Cookie", "scoped_elsewhere=unrelated; Secure; HttpOnly; Path=/elsewhere; Max-Age=300");
      return new Response(null, { status: 302, headers: responseHeaders });
    }
    if (path === "/auth/google/callback") {
      assert.deepEqual([...target.searchParams], [["state", state], ["code", "sample-code"]]);
      assert.equal(headers.get("Cookie"), "memora_oauth=fixture-oauth");
      const responseHeaders = new Headers({ Location: outcome });
      responseHeaders.append("Set-Cookie", sessionCookie);
      responseHeaders.append("Set-Cookie", csrfCookie);
      return new Response(null, { status: 302, headers: responseHeaders });
    }
    assert.match(headers.get("Cookie"), /fixture_refresh=fixture-session/);
    assert.doesNotMatch(headers.get("Cookie"), /oauth|unrelated/);
    if (path === "/auth/csrf") return Response.json({ data: { csrfToken: "fixture-csrf" } });
    if (path === "/auth/refresh") {
      assert.equal(options.method, "POST");
      assert.equal(headers.get("X-CSRF-Token"), "fixture-csrf");
      return Response.json({ data: { user, accessToken: "fixture-access", tokenType: "Bearer", expiresInSeconds: 60 } },
        { headers: { "Set-Cookie": sessionCookie } });
    }
    assert.fail(path);
  });
  return {
    calls,
    start: (from = origin, next) => POST(new Request(origin + accountFlowHref(googleStartPath, next), { method: "POST", headers: { Origin: from } })),
    callback: (query, cookie = "") => GET(new Request(callback + "?" + new URLSearchParams(query), { headers: { Cookie: cookie } })),
  };
}

function cookieLine(response) {
  return response.headers.getSetCookie()[0].split(";", 1)[0];
}

test("Google sign-in uses the configured Customer callback and issues the existing account session", async (t) => {
  const app = setup(t);
  const start = await app.start();
  assert.equal(start.status, 303);
  assert.equal(new URL(start.headers.get("Location")).searchParams.get("redirect_uri"), callback);
  assert.match(start.headers.getSetCookie()[0], /HttpOnly; SameSite=Lax; Secure/);
  const cookie = cookieLine(start);
  assert.doesNotMatch(cookie, /fixture-oauth|gateway-state/);
  const result = await app.callback({ state, code: "sample-code" }, cookie);
  assert.equal(result.headers.get("Location"), "/auth/callback");
  const headers = result.headers.getSetCookie();
  assert.match(headers[0], /Max-Age=0/);
  const account = headers.find((value) => value.startsWith(ACCOUNT_SESSION_COOKIE + "="));
  assert.match(account, /Path=\/api\/account;.*HttpOnly; Secure; SameSite=Lax/);
  const session = readAccountSessionCookie(account.split(";", 1)[0], Buffer.from(key, "hex"));
  assert.equal(session?.accessToken, "fixture-access");
  assert.equal(completeSignIn().headers.get("Location"), "/profile");
  assert.deepEqual(app.calls, ["/auth/google", "/auth/google/callback", "/auth/csrf", "/auth/refresh"]);
});

test("foreign origins, Google callback mismatch and forged state cannot start a customer session", async (t) => {
  const app = setup(t, { configuredCallback: "http://127.0.0.1:5175/live/auth/google/callback" });
  assert.equal((await app.start("https://other.example")).status, 403);
  assert.equal((await app.start()).headers.get("Location"), "/auth/error?error=google_unavailable");
  assert.equal((await app.callback({ state, code: "sample-code" }, "memora_account_google_flow=forged")).headers.get("Location"),
    "/auth/error?error=oauth_state_expired");
  assert.deepEqual(app.calls, ["/auth/google"]);
});

test("failure uses the configured customer error action and keeps the session unchanged", async (t) => {
  const app = setup(t, { outcome: origin + "/auth/error?error=email_already_registered&confirmationId=private" });
  const cookie = cookieLine(await app.start());
  assert.equal((await app.callback({ state: "wrong", code: "sample-code" }, cookie)).headers.get("Location"), "/auth/error?error=oauth_state_expired");
  const failure = await app.callback({ state, code: "sample-code" }, cookie);
  assert.equal(failure.headers.get("Location"), "/auth/error?error=email_already_registered");
  assert.equal(failure.headers.getSetCookie().length, 1);
  const cancel = await app.callback({ state, error: "access_denied" }, cookieLine(await app.start()));
  assert.equal(cancel.headers.get("Location"), "/auth/error?error=google_cancelled");
  assert.equal(cancel.headers.getSetCookie().length, 1);
  assert.deepEqual(app.calls, ["/auth/google", "/auth/google/callback", "/auth/google"]);
});

test("the relay never follows a foreign BE location or establishes a session from it", async (t) => {
  const app = setup(t, { outcome: "https://foreign.example/auth/callback" });
  const cookie = cookieLine(await app.start());
  const response = await app.callback({ state, code: "sample-code" }, cookie);
  assert.equal(response.headers.get("Location"), "/auth/error?error=sign_in_failed");
  assert.equal(response.headers.getSetCookie().length, 1);
  assert.deepEqual(app.calls, ["/auth/google", "/auth/google/callback"]);
});

const first = "ce91f6d8-2198-41bb-8ac0-e9b59abbe0e3";
const second = "906f291a-28b4-46ca-ad17-21d822c5f3b2";
const checkout = "/checkout?ring=" + first + "&ring=" + second + "&resume=guest";

test("sign-in destinations retain known page state and reject foreign, action and ambiguous paths", () => {
  const pages = [
    checkout, "/cart?ring=" + first, "/order-status?order=" + first + "&payment=" + second,
    "/order-status?order=" + first + "&view=guest", "/account/claims?claim=" + first + "&page=3&status=SUBMITTED",
    "/account/memory?card=" + first + "&page=2", "/consultation?view=account", "/privacy/requests",
    "/design/edit/" + first + "?scope=account", "/orders/" + first + "/personalize?ring=" + first + "&version=" + second,
  ];
  for (const page of pages) assert.equal(new URL(accountSignInHref(page), origin).searchParams.get("next"), page);
  for (const value of [
    "https://outside.example/checkout", "//outside.example", "/\\outside.example", "/%2foutside.example",
    "/cart/../auth/callback", "/auth/callback", "/api/account/logout", "/profile?next=/cart", "/checkout?resume=a&resume=b",
    "/checkout?ring=%0a", ["/checkout", "/cart"], "/checkout#arbitrary",
  ]) assert.equal(accountDestination(value), undefined, String(value));
  assert.equal(accountDestination("/order-status?order=" + first + "&token=discarded"), "/order-status?order=" + first);
});

test("Google preserves both selected drafts and only uses the destination bound to its flow", async (t) => {
  const app = setup(t);
  const start = await app.start(origin, checkout);
  const result = await app.callback({ state, code: "sample-code", next: "/privacy/requests" }, cookieLine(start));
  assert.equal(result.headers.get("Location"), checkout);
  assert.ok(result.headers.getSetCookie().some((line) => line.startsWith(ACCOUNT_SESSION_COOKIE + "=")));
});

test("Google cancellation keeps the sign-in destination available for retry", async (t) => {
  const app = setup(t);
  const result = await app.callback({ state, error: "access_denied" }, cookieLine(await app.start(origin, checkout)));
  const error = new URL(result.headers.get("Location"), origin);
  assert.equal(error.pathname, "/auth/error");
  assert.equal(error.searchParams.get("next"), checkout);
  assert.equal(error.searchParams.get("error"), "google_cancelled");
  assert.equal(result.headers.getSetCookie().length, 1);
});
