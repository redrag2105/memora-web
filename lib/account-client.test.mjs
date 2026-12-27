import assert from "node:assert/strict";
import test from "node:test";
import { accountClient, resolveAccountSession } from "./account-client.ts";

const refreshRequired = { state: "refresh-required" };
const signedOut = { state: "signed-out" };
const signedIn = {
  state: "signed-in",
  account: { id: "user-1", email: "account@example.test", fullName: "Example Customer" },
};

test("a settled session needs neither a lock nor a refresh", async () => {
  for (const session of [signedIn, signedOut]) {
    const result = await resolveAccountSession(
      async () => session,
      async () => assert.fail("unexpected refresh"),
      async () => assert.fail("unexpected lock"),
    );
    assert.equal(result, session);
  }
});

test("two simultaneous refresh checks reread under one lock and rotate only once", async () => {
  let state = refreshRequired;
  let reads = 0;
  let rotations = 0;
  let currentTurn = Promise.resolve();
  const load = async () => { reads++; return state; };
  const refresh = async () => {
    rotations++;
    await Promise.resolve();
    state = signedIn;
    return state;
  };
  const lock = (task) => {
    const result = currentTurn.then(task);
    currentTurn = result;
    return result;
  };
  const pages = await Promise.all([0, 1].map(() => resolveAccountSession(load, refresh, lock)));
  assert.deepEqual(pages, [signedIn, signedIn]);
  assert.equal(reads, 4);
  assert.equal(rotations, 1);
});

test("a sign-out while waiting for the lock does not revive the session", async () => {
  let state = refreshRequired;
  const result = await resolveAccountSession(
    async () => state,
    async () => assert.fail("refresh would revive the old session"),
    async (task) => { state = signedOut; return task(); },
  );
  assert.equal(result, signedOut);
});

test("concurrent rejected account reads share a single recovery request", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (path, init) => {
    calls.push(path);
    assert.deepEqual(JSON.parse(init.body), { recover: true });
    return Response.json(signedIn);
  });
  assert.deepEqual(await Promise.all([accountClient.recoverSession(), accountClient.recoverSession()]), [signedIn, signedIn]);
  assert.deepEqual(calls, ["/api/account/refresh"]);
});

test("presentation reads share the request and discard an in-flight result superseded by sign-out", async (t) => {
  let finishOldRead;
  let reads = 0;
  t.mock.method(globalThis, "fetch", async (path) => {
    if (path === "/api/account/logout") return Response.json(signedOut);
    assert.equal(path, "/api/account/session");
    if (++reads === 1) return new Promise((resolve) => { finishOldRead = resolve; });
    return Response.json(signedOut);
  });
  const first = accountClient.session();
  const second = accountClient.session();
  assert.equal(first, second);
  assert.equal(reads, 1);
  await accountClient.logout();
  finishOldRead(Response.json(signedIn));
  assert.deepEqual(await Promise.all([first, second]), [signedOut, signedOut]);
  assert.equal(reads, 2);
});

test("a settings request retries only a refresh-gated action for the same customer", async (t) => {
  const calls = [];
  const settings = { accountId: signedIn.account.id, fullName: "Updated Customer" };
  const updated = { ...signedIn, account: { ...signedIn.account, fullName: settings.fullName } };
  let session = signedIn;
  t.mock.method(globalThis, "fetch", async (path, setup) => {
    calls.push({ path, body: JSON.parse(setup.body) });
    if (path === "/api/account/refresh") return Response.json(session);
    return Response.json(calls.length < 3 ? refreshRequired : updated);
  });
  assert.deepEqual(await accountClient.updateProfile(settings), updated);
  assert.deepEqual(calls, [
    { path: "/api/account/profile", body: settings },
    { path: "/api/account/refresh", body: {} },
    { path: "/api/account/profile", body: settings },
  ]);

  calls.length = 0;
  session = { ...signedIn, account: { ...signedIn.account, id: "switched-user" } };
  await assert.rejects(accountClient.updateProfile(settings), /account changed/);
  assert.deepEqual(calls.map(({ path }) => path), ["/api/account/profile", "/api/account/refresh"]);

  calls.length = 0;
  session = signedOut;
  assert.deepEqual(await accountClient.updateProfile(settings), signedOut);
  assert.deepEqual(calls.map(({ path }) => path), ["/api/account/profile", "/api/account/refresh"]);
});

test("Google disconnect preserves the account and never retries after a reported mutation failure", async (t) => {
  const settings = { accountId: signedIn.account.id, currentPassword: "Fixture-Pass!42" };
  const updated = { ...signedIn, account: { ...signedIn.account, authProvider: "LOCAL" } };
  let responseStatus = 502;
  const calls = [];
  t.mock.method(globalThis, "fetch", async (path, init) => {
    calls.push(path);
    assert.equal(path, "/api/account/disconnect-google");
    assert.deepEqual(JSON.parse(init.body), settings);
    return responseStatus === 200 ? Response.json(updated) : Response.json({ error: "Check your sign-in methods." }, { status: responseStatus });
  });
  await assert.rejects(accountClient.disconnectGoogle(settings), { status: 502 });
  responseStatus = 401;
  await assert.rejects(accountClient.disconnectGoogle(settings), { status: 401 });
  assert.equal(calls.length, 2);
  responseStatus = 200;
  assert.deepEqual(await accountClient.disconnectGoogle(settings), updated);
  assert.equal(calls.length, 3);
});

test("a completed auth request notifies the current tab and other tabs without a mounted account screen", async (t) => {
  const sent = [];
  const local = [];
  const target = new EventTarget();
  target.addEventListener("session-changed", (event) => local.push(event.type));
  const existingWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { configurable: true, value: target });
  t.after(() => {
    if (existingWindow) Object.defineProperty(globalThis, "window", existingWindow);
    else delete globalThis.window;
  });
  t.mock.method(globalThis, "BroadcastChannel", function (name) {
    this.postMessage = (message) => sent.push({ name, message });
    this.addEventListener = () => {};
  });
  const reset = { requestId: "FixtureRequest01", password: "Fixture-Pass!42", confirmPassword: "Fixture-Pass!42" };
  let resetAccepted = false;
  t.mock.method(globalThis, "fetch", async (path, init) => {
    if (path === "/api/account/login") return Response.json({ error: "Invalid password" }, { status: 401 });
    if (path === "/api/account/profile") return Response.json(signedIn);
    if (path === "/api/account/forgot-password") {
      assert.deepEqual(JSON.parse(init.body), { email: signedIn.account.email });
      return Response.json({ accepted: true });
    }
    if (path === "/api/account/reset-password") {
      assert.deepEqual(JSON.parse(init.body), reset);
      if (!resetAccepted) return Response.json({ error: "Link expired" }, { status: 410 });
    }
    return Response.json({ ...signedOut, completed: true });
  });
  await assert.rejects(accountClient.login({ email: signedIn.account.email, password: "incorrect" }));
  await accountClient.forgotPassword(signedIn.account.email);
  await assert.rejects(accountClient.resetPassword(reset), { status: 410, message: "Link expired" });
  assert.deepEqual(sent, []);
  assert.deepEqual(local, []);
  await accountClient.updateProfile({ accountId: signedIn.account.id, fullName: "Example Customer" });
  assert.equal(local.length, 1);
  assert.equal(sent.length, 1);
  resetAccepted = true;
  await accountClient.resetPassword(reset);
  await accountClient.logoutAll(signedIn.account.id);
  assert.deepEqual(local, ["session-changed", "session-changed", "session-changed"]);
  assert.deepEqual(sent, [
    { name: "memora-account-session", message: "session-changed" },
    { name: "memora-account-session", message: "session-changed" },
    { name: "memora-account-session", message: "session-changed" },
  ]);
});
