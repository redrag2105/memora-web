import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { DELETE, GET, PATCH } from "../app/api/account/notifications/[[...segments]]/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

test("the notification inbox scopes REST and the event stream to the signed-in customer", async (t) => {
  const origin = "https://customer.example.test";
  const gateway = "https://gateway.example.test/api/v1";
  const sessionKey = Buffer.from("a7".repeat(32), "hex");
  const ipKey = "fixture-trusted-client-ip-secret-0001";
  for (const [key, value] of Object.entries({
    MEMORA_ACCOUNT_API_BASE_URL: gateway, MEMORA_ACCOUNT_ORIGIN: origin,
    MEMORA_ACCOUNT_SESSION_SECRET: sessionKey.toString("hex"), TRUSTED_CLIENT_IP_SECRET: ipKey,
  })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const id = "0ec7dafe-961a-4cf3-9b75-c00f68868614";
  const entry = { notificationId: id, notificationType: "DELIVERY_WINDOW", title: "Delivery update",
    body: "Review your current delivery window.", createdAt: "2026-12-10T01:00:00Z" };
  const cookie = ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken: "fixture-account", accessExpiresAt: Date.now() + 600_000, expiresAt: Date.now() + 900_000,
    cookies: [{ name: "refreshToken", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, sessionKey);
  const visited = [];
  const event = "event: unread_count\ndata: {\"unreadCount\":1}\n\n";
  const ip = "203.0.113.9";
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const headers = new Headers(init.headers);
    const ts = headers.get("x-memora-client-ip-ts");
    assert.equal(headers.get("authorization"), "Bearer fixture-account");
    assert.equal(headers.get("cookie"), null);
    assert.equal(headers.get("x-memora-client-ip"), ip);
    assert.equal(headers.get("x-memora-client-ip-sig"), createHmac("sha256", ipKey).update(ip + "." + ts).digest("hex"));
    const path = url.slice(gateway.length);
    visited.push(init.method + " " + path);
    if (path === "/notifications/stream") {
      assert.equal(headers.get("accept"), "text/event-stream");
      return new Response(event, { headers: { "Content-Type": "text/event-stream" } });
    }
    if (init.method === "DELETE") return new Response(null, { status: 204 });
    if (init.method === "PATCH") return Response.json({ data: { ...entry, readAt: entry.createdAt } });
    return Response.json({ data: [{ ...entry, upstreamOnly: "private" }], meta: { unreadCount: 1, nextCursor: null } });
  });

  function request(method, segments, query = "", options = {}) {
    const handler = { GET, PATCH, DELETE }[method];
    const path = "/api/account/notifications" + (segments.length ? "/" + segments.join("/") : "");
    return handler(new Request(origin + path + query, { method, headers: {
      Origin: options.origin ?? origin, Cookie: options.signedOut ? "" : cookie, "CF-Connecting-IP": ip,
      "X-Memora-Client-Ip": "10.0.0.1",
    } }), { params: Promise.resolve({ segments }) });
  }

  assert.equal((await request("GET", [], "", { signedOut: true })).status, 401);
  assert.equal((await request("GET", [], "?recipient=another-user")).status, 400);
  assert.equal((await request("GET", ["devices"])).status, 404);
  assert.equal((await request("PATCH", [id, "read"], "", { origin: "https://unrelated.example.test" })).status, 403);
  assert.deepEqual(visited, []);

  const list = await request("GET", [], "?status=unread&cursor=page2");
  assert.equal(list.headers.get("cache-control"), "private, no-store");
  assert.deepEqual((await list.json()).data, [entry]);
  const stream = await request("GET", ["stream"]);
  assert.equal(stream.headers.get("x-accel-buffering"), "no");
  assert.equal(await stream.text(), event);
  assert.equal((await request("PATCH", [id, "read"])).status, 200);
  assert.equal((await request("DELETE", [id])).status, 204);
  assert.deepEqual(visited, ["GET /notifications?limit=20&status=unread&cursor=page2",
    "GET /notifications/stream", "PATCH /notifications/" + id + "/read", "DELETE /notifications/" + id]);
});
