import assert from "node:assert/strict";
import { test } from "node:test";
import { DELETE, GET, PATCH, POST } from "../app/api/guest/cart/route.ts";
import { guestSessionCookie } from "../server/guest/session.ts";
import { readGuestCart, readGuestCartWriteReceipt } from "./catalog/guest-cart.ts";

const origin = "https://preview.example";
const backend = "https://backend.example/api/v1";
const secret = Buffer.alloc(32, 7);
const guestToken = `gs_${"x".repeat(43)}`;
const otherGuest = `gs_${"y".repeat(43)}`;
const cartId = "b1000000-0000-4000-8000-000000000001";
const draftId = "b1000000-0000-4000-8000-000000000002";
const templateId = "b1000000-0000-4000-8000-000000000003";
const variantId = "b1000000-0000-4000-8000-000000000004";
const materialId = "b1000000-0000-4000-8000-000000000005";
const copyId = "b1000000-0000-4000-8000-000000000006";
const templateCode = "BAR_001_SW";
const price = 3_800_000;
const item = {
  draftId, templateVariantId: variantId, templateCode, templateName: "Bar ring",
  materialName: "White Gold 18K", standardSize: 12, targetSize: 12,
  personalizationPackage: "NONE", currency: "VND", estimatedPrice: price, status: "IN_CART",
};
const empty = { id: cartId, status: "ACTIVE", currency: "VND" };
const saved = { ...empty, itemsCount: 1, totalEstimatedPrice: price, items: [item] };
const add = { templateCode, variantId, targetSize: 12 };
const reviewSelection = { draftId, templateVariantId: variantId, targetSize: 12, estimatedPrice: price };
const reviewCommand = { action: "review", cartId, selected: [reviewSelection] };
const abandonCommand = { action: "abandon", cartId };
const envelope = (data, statusCode = 200) => ({ statusCode, data });

function cookie(token = guestToken) {
  return guestSessionCookie({ token, expiresAt: Date.now() + 90_000 }, secret, true).split(";")[0];
}

function request(method, body, { from = origin, session = cookie(), query = "" } = {}) {
  return new Request(`${origin}/api/guest/cart${query}`, {
    method, headers: {
      Origin: from,
      ...(body && { "Content-Type": "application/json" }),
      ...(session && { Cookie: session }),
    },
    body: body && JSON.stringify(body),
  });
}

function enable(t) {
  const values = {
    MEMORA_GUEST_CART: "true",
    MEMORA_ACCOUNT_API_BASE_URL: backend,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"),
    MEMORA_ACCOUNT_ORIGIN: origin,
  };
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  Object.assign(process.env, values);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

function stageBackend(t, customize, observe = () => {}) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (address, init) => {
    const url = new URL(address);
    assert.equal(url.origin, "https://backend.example");
    const path = url.pathname.slice("/api/v1".length);
    const headers = new Headers(init.headers);
    const call = { path, method: init.method, guest: headers.get("X-Guest-Session"), body: init.body && JSON.parse(init.body) };
    calls.push(call);
    observe(call);
    assert.equal(headers.has("Authorization"), false);
    assert.equal(headers.has("Cookie"), false);
    assert.equal(init.redirect, "error");

    if (path.startsWith("/catalog") || path.startsWith("/pricing")) assert.equal(call.guest, null);
    if (path === "/catalog/templates") {
      return Response.json(envelope([{ id: templateId, templateCode, name: "Bar ring", description: "Fixture", status: "ACTIVE" }]));
    }
    if (path === `/catalog/templates/${templateId}/configuration-options`) {
      return Response.json(envelope({
        templateId,
        availableMaterials: [{ id: materialId, name: "White Gold 18K", status: "ACTIVE" }],
        availableVariants: [{ id: variantId, ringTemplateId: templateId, materialId, standardSize: 12, status: "ACTIVE" }],
        gemstoneSlots: [], allowedPersonalizationPackages: ["NONE", "SOUNDWAVE"],
      }));
    }
    if (path === "/catalog/resize-policies") {
      return Response.json(envelope([{ templateId, templateVariantId: variantId, standardSize: 12, minSize: 11.5, maxSize: 12.5 }]));
    }
    if (path === "/catalog/configurations/validate") {
      assert.deepEqual(call.body, {
        templateId, materialId, standardSize: 12, targetSize: call.body.targetSize,
        personalizationPackage: "NONE", gemstoneSelections: [],
      });
      return Response.json(envelope({ isValid: true, templateVariantId: variantId, isResizeAllowed: true }, 201), { status: 201 });
    }
    if (path === "/pricing/estimates") {
      assert.equal(call.body.templateVariantId, variantId);
      return Response.json(envelope({
        currency: "VND", estimatedTotal: price,
        breakdown: { baseBlankPrice: price, gemstonesPrice: 0, personalizationFee: 0, resizeFee: 0 },
      }));
    }
    return customize(call);
  });
  return calls;
}

test("guest cart accepts omitted proto3 defaults and checks totals and plain-ring scope", () => {
  assert.deepEqual(readGuestCart(envelope(empty)), { id: cartId, items: [], totalEstimatedPrice: 0, currency: "VND" });
  assert.equal(readGuestCart(envelope(saved)).items[0].draftId, draftId);
  assert.throws(() => readGuestCart(envelope({ ...saved, itemsCount: 2 })));
  assert.throws(() => readGuestCart(envelope({ ...saved, totalEstimatedPrice: price + 1 })));
  assert.throws(() => readGuestCart(envelope({ ...saved, items: [{ ...item, memoryEnabled: true }] })));
  assert.throws(() => readGuestCartWriteReceipt(envelope({ item, currency: "VND" }, 201), { variantId, targetSize: 12.5 }));
});

test("guest cart preserves the published expiry without returning private upstream fields", async (t) => {
  enable(t);
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  const result = stageBackend(t, ({ path, guest, method }) => {
    assert.equal(path, "/cart");
    assert.equal(guest, guestToken);
    assert.equal(method, "GET");
    return Response.json(envelope({ ...saved, expiresAt, internalOwner: "private" }));
  });
  const response = await GET(request("GET"));
  assert.equal(response.status, 200);
  const cart = await response.json();
  assert.equal(cart.expiresAt, expiresAt);
  assert.equal(cart.internalOwner, undefined);
  assert.equal(result.length, 1);
  assert.throws(() => readGuestCart(envelope({ ...saved, expiresAt: "tomorrow" })));
});

test("expired carts returned as ACTIVE cannot expose drafts, edit, copy, remove, add, abandon or review estimates", async (t) => {
  enable(t);
  const expired = { ...saved, expiresAt: new Date(Date.now() - 60_000).toISOString() };
  const response = stageBackend(t, ({ path, method, guest }) => {
    assert.equal(path, "/cart");
    assert.equal(method, "GET");
    assert.equal(guest, guestToken);
    return Response.json(envelope(expired));
  });
  const edit = { draftId, currentSize: 12, targetSize: 12.5 };
  const remove = { draftId, currentSize: 12 };
  const operations = [
    () => GET(request("GET")),
    () => GET(request("GET", undefined, { query: `?cartId=${cartId}&draftId=${draftId}` })),
    () => PATCH(request("PATCH", edit)),
    () => DELETE(request("DELETE", remove)),
    () => POST(request("POST", { ...remove, action: "duplicate" })),
    () => POST(request("POST", add)),
    () => POST(request("POST", reviewCommand)),
    () => POST(request("POST", abandonCommand)),
  ];
  for (const operate of operations) {
    const result = await operate();
    assert.equal(result.status, 409);
    assert.equal(result.headers.get("Cache-Control"), "private, no-store");
    assert.equal(result.headers.get("Set-Cookie"), null);
    const payload = await result.json();
    assert.equal(payload.code, "cart-expired");
    assert.equal(payload.items, undefined);
  }
  assert.equal(response.filter(({ path }) => path === "/cart").length, operations.length);
  assert.equal(response.some(({ path }) => path.startsWith("/cart/")), false);
});

test("a cart expiring while an edit validates is rejected before the write", async (t) => {
  enable(t);
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const expiry = now + 15_000;
  const calls = stageBackend(t, ({ path: endpoint }) => {
    assert.equal(endpoint, "/cart");
    return Response.json(envelope({ ...saved, expiresAt: new Date(expiry).toISOString() }));
  }, ({ path }) => {
    if (path === "/pricing/estimates") now = expiry;
  });
  const result = await PATCH(request("PATCH", { draftId, currentSize: 12, targetSize: 12.5 }));
  assert.equal(result.status, 409);
  assert.equal((await result.json()).code, "cart-expired");
  assert.equal(calls.some(({ path }) => path === "/pricing/estimates"), true);
  assert.equal(calls.some(({ method, path }) => method === "PATCH" && path.startsWith("/cart/items/")), false);
});

test("guest cart rejects cross-site writes and invalid or unauthenticated selections before any upstream call", async (t) => {
  enable(t);
  const calls = stageBackend(t, () => assert.fail("request reached backend"));
  assert.equal((await POST(request("POST", add, { from: "https://wrong.example" }))).status, 403);
  assert.equal((await GET(request("GET", undefined, { session: "" }))).status, 401);
  assert.equal((await POST(request("POST", { ...add, gemstoneSelections: [] }))).status, 400);
  assert.equal((await POST(request("POST", { ...add, templateCode: "SIGNET_001_FP" }))).status, 400);
  assert.deepEqual(calls, []);
});

test("emptying a guest cart only writes the exact active cart the customer confirmed", async (t) => {
  enable(t);
  let current = saved;
  let upstreamStatus = 200;
  let receipt = { cartId, status: "ABANDONED", privateNote: "internal" };
  const calls = stageBackend(t, ({ path, method, guest, body }) => {
    assert.equal(guest, guestToken);
    if (path === "/cart") {
      assert.equal(method, "GET");
      return Response.json(envelope(current));
    }
    assert.equal(path, "/cart/abandon");
    assert.equal(method, "POST");
    assert.deepEqual(body, { expectedCartId: cartId });
    return Response.json(envelope(receipt), { status: upstreamStatus });
  });
  async function emptyCart(status, body, paths) {
    const response = await POST(request("POST", abandonCommand));
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), body);
    assert.deepEqual(calls.splice(0).map(({ path }) => path), paths);
  }

  assert.equal((await POST(request("POST", abandonCommand, { from: "https://wrong.example" }))).status, 403);
  assert.equal((await POST(request("POST", abandonCommand, { session: "" }))).status, 401);
  assert.equal((await POST(request("POST", { ...abandonCommand, cartId: "other" }))).status, 400);
  assert.deepEqual(calls, []);

  current = { ...saved, id: copyId };
  const changed = { code: "changed", error: "The guest cart changed. Refresh it before emptying it." };
  await emptyCart(409, changed, ["/cart"]);
  current = empty;
  await emptyCart(409, changed, ["/cart"]);
  current = saved;
  upstreamStatus = 409;
  await emptyCart(409, changed, ["/cart", "/cart/abandon"]);
  upstreamStatus = 200;
  const uncertain = { code: "uncertain", error: "The change could not be confirmed. Refresh the guest cart before trying again." };
  receipt = { cartId: copyId, status: "ABANDONED" };
  await emptyCart(502, uncertain, ["/cart", "/cart/abandon"]);
  receipt = { cartId, status: "ACTIVE" };
  await emptyCart(502, uncertain, ["/cart", "/cart/abandon"]);
  receipt = { cartId, status: "ABANDONED", privateNote: "internal" };
  await emptyCart(200, { cartId, status: "ABANDONED" }, ["/cart", "/cart/abandon"]);
});

test("size editor reads only the requested draft in the current guest cart", async (t) => {
  enable(t);
  const draftPath = `/design/drafts/${draftId}`;
  const query = `?cartId=${cartId}&draftId=${draftId}`;
  const calls = stageBackend(t, ({ path, method, body, guest }) => {
    assert.equal(method, "GET");
    assert.equal(body, undefined);
    if (path === "/cart") return Response.json(envelope(guest === guestToken ? saved : { ...empty, id: copyId }));
    assert.equal(guest, guestToken);
    assert.equal(path, draftPath);
    return Response.json(envelope({ draft: { ...item, internalOwner: "private" } }));
  });
  for (const invalid of [`?draftId=${draftId}`, `${query}&draftId=${draftId}`, `${query}&extra=yes`, `?cartId=${cartId}&draftId=..%2Fother`]) {
    assert.equal((await GET(request("GET", undefined, { query: invalid }))).status, 400);
  }
  assert.equal((await GET(request("GET", undefined, { query, session: "" }))).status, 401);
  assert.equal((await PATCH(request("PATCH", { draftId, currentSize: 12, targetSize: 12.5 }, { query }))).status, 403);
  assert.deepEqual(calls, []);
  assert.equal((await GET(request("GET"))).status, 200);
  assert.deepEqual(calls.splice(0).map(({ path }) => path), ["/cart"]);
  assert.equal((await GET(request("GET", undefined, { query, session: cookie(otherGuest) }))).status, 409);
  assert.deepEqual(calls.splice(0).map(({ path }) => path), ["/cart"]);
  assert.equal((await GET(request("GET", undefined, { query: `?cartId=${cartId}&draftId=${copyId}` }))).status, 409);
  assert.deepEqual(calls.splice(0).map(({ path }) => path), ["/cart"]);

  const response = await GET(request("GET", undefined, { query }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), {
    cartId, item: { draftId, templateVariantId: variantId, templateCode, templateName: "Bar ring",
      materialName: "White Gold 18K", standardSize: 12, targetSize: 12, estimatedPrice: price },
  });
  assert.deepEqual(calls.map(({ path }) => path), ["/cart", draftPath, "/cart"]);
});

test("size editor rejects a mismatched draft or cart changes during the exact detail read", async (t) => {
  enable(t);
  const draftPath = `/design/drafts/${draftId}`;
  const query = `?cartId=${cartId}&draftId=${draftId}`;
  let draft = item;
  let latest = saved;
  let sawDraft = false;
  let upstreamStatus = 200;
  const calls = stageBackend(t, ({ path, guest, method }) => {
    assert.equal(guest, guestToken);
    assert.equal(method, "GET");
    if (path === "/cart") return Response.json(envelope(sawDraft ? latest : saved));
    assert.equal(path, draftPath);
    sawDraft = true;
    return upstreamStatus === 200
      ? Response.json(envelope({ draft }))
      : Response.json({ message: "private backend details" }, { status: upstreamStatus });
  });
  const read = async (status, code, paths) => {
    sawDraft = false;
    const response = await GET(request("GET", undefined, { query }));
    assert.equal(response.status, status);
    const result = await response.json();
    assert.equal(result.code, code);
    assert.equal(result.item, undefined);
    assert.doesNotMatch(result.error, /private backend/);
    assert.deepEqual(calls.splice(0).map(({ path }) => path), paths);
  };
  for (const changes of [{ draftId: copyId }, { targetSize: 12.5 }, { estimatedPrice: price + 1 },
    { status: "REMOVED" }, { personalizationPackage: "SOUNDWAVE" }]) {
    draft = { ...item, ...changes };
    await read(409, "changed", ["/cart", draftPath]);
  }
  draft = item;
  for (const cart of [empty, { ...saved, id: copyId }, { ...saved, items: [{ ...item, targetSize: 12.5 }] }]) {
    latest = cart;
    await read(409, "changed", ["/cart", draftPath, "/cart"]);
  }
  upstreamStatus = 404;
  await read(409, "changed", ["/cart", draftPath]);
  upstreamStatus = 401;
  await read(401, "guest-expired", ["/cart", draftPath]);
});

test("catalog validation stays anonymous and add sends an exact plain draft with only the guest token", async (t) => {
  enable(t);
  const calls = stageBackend(t, ({ path, method, body, guest }) => {
    if (path === "/cart" && method === "GET") return Response.json(envelope(empty));
    assert.equal(path, "/cart/items");
    assert.equal(method, "POST");
    assert.equal(guest, guestToken);
    assert.deepEqual(body, { templateVariantId: variantId, targetSize: 12, personalizationPackage: "NONE",
      gemstoneSelections: [], maintenancePlan: "NONE", memoryEnabled: false });
    return Response.json(envelope({ item, currency: "VND", itemsCount: 1, totalEstimatedPrice: price }, 201), { status: 201 });
  });
  const response = await POST(request("POST", add));
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { draftId });
  assert.equal(calls.filter(({ path }) => path === "/cart/items").length, 1);
});

test("update and remove are bound to the current guest cart, align edits with catalog bounds, and check receipts", async (t) => {
  enable(t);
  let current = item;
  const calls = stageBackend(t, ({ path, method, body, guest }) => {
    if (path === "/cart") {
      const cart = guest === guestToken && current ? { ...saved, items: [current] } : empty;
      return Response.json(envelope(cart));
    }
    assert.equal(guest, guestToken);
    assert.equal(path, `/cart/items/${draftId}`);
    if (method === "PATCH") {
      assert.deepEqual(body, { targetSize: 12.5 });
      current = { ...item, targetSize: 12.5 };
      return Response.json(envelope({ item: current, currency: "VND", totalEstimatedPrice: price }));
    }
    assert.equal(method, "DELETE");
    assert.equal(body, undefined);
    current = undefined;
    return Response.json(envelope({ removedDraftId: draftId, currency: "VND" }));
  });
  const mismatch = await PATCH(request("PATCH", { draftId, currentSize: 11.5, targetSize: 12.5 }));
  assert.equal(mismatch.status, 409);
  const wrongGuest = await DELETE(request("DELETE", { draftId, currentSize: 12 }, { session: cookie(otherGuest) }));
  assert.equal(wrongGuest.status, 409);
  const oversized = await PATCH(request("PATCH", { draftId, currentSize: 12, targetSize: 13 }));
  assert.equal(oversized.status, 422);
  assert.equal(calls.some(({ path }) => path.startsWith("/cart/items")), false);

  assert.equal((await PATCH(request("PATCH", { draftId, currentSize: 12, targetSize: 12.5 }))).status, 200);
  assert.equal((await DELETE(request("DELETE", { draftId, currentSize: 12.5 }))).status, 200);
  assert.deepEqual((await (await GET(request("GET"))).json()).items, []);
});

test("an ambiguous add response returns a read-before-retry error with no repeated upstream write", async (t) => {
  enable(t);
  const calls = stageBackend(t, ({ path }) => {
    if (path === "/cart") return Response.json(envelope(empty));
    throw new Error("fixture connection lost after commit");
  });
  const result = await POST(request("POST", add));
  assert.equal(result.status, 502);
  assert.equal((await result.json()).code, "uncertain");
  assert.equal(calls.filter(({ path }) => path === "/cart/items").length, 1);
});

test("price checks only read one or two distinct owned drafts and disclose no raw backend issue messages", async (t) => {
  enable(t);
  let changed = false;
  const calls = stageBackend(t, ({ path, body, guest }) => {
    assert.equal(guest, guestToken);
    if (path === "/cart") return Response.json(envelope(saved));
    assert.equal(path, "/cart/validate-checkout");
    assert.deepEqual(body, { selectedDraftIds: [draftId] });
    return changed
      ? Response.json(envelope({ currency: "VND", issues: [{ draftId, code: "PRICE_CHANGED", message: "private backend details" }] }))
      : Response.json(envelope({ currency: "VND", isValid: true, totalEstimatedPrice: price }));
  });
  const invalid = await POST(request("POST", { ...reviewCommand, selected: [reviewSelection, reviewSelection] }));
  assert.equal(invalid.status, 400);
  const missing = await POST(request("POST", { ...reviewCommand, selected: [{ ...reviewSelection, draftId: copyId }] }));
  assert.equal(missing.status, 409);
  assert.equal(calls.filter(({ path }) => path === "/cart/validate-checkout").length, 0);
  assert.deepEqual(await (await POST(request("POST", reviewCommand))).json(),
    { isValid: true, totalEstimatedPrice: price, currency: "VND" });
  changed = true;
  assert.deepEqual(await (await POST(request("POST", reviewCommand))).json(),
    { isValid: false, issues: [{ draftId, code: "PRICE_CHANGED" }] });
});

test("price checks reject a stale displayed cart, variant, size or estimate before sending selected IDs", async (t) => {
  enable(t);
  const calls = stageBackend(t, ({ path }) => {
    assert.equal(path, "/cart");
    return Response.json(envelope(saved));
  });
  for (const input of [
    { ...reviewCommand, cartId: copyId },
    ...[{ templateVariantId: copyId }, { targetSize: 12.5 }, { estimatedPrice: price + 1 }].map((changes) =>
      ({ ...reviewCommand, selected: [{ ...reviewSelection, ...changes }] })),
  ]) {
    const result = await POST(request("POST", input));
    assert.equal(result.status, 409);
    assert.equal((await result.json()).code, "changed");
  }
  assert.deepEqual(calls.map(({ path }) => path), ["/cart", "/cart", "/cart", "/cart"]);
});

test("price checks recheck cart identity and selected entries after BE responds, allowing unrelated changes", async (t) => {
  enable(t);
  let checked = false;
  let latest = saved;
  let rejected = false;
  const calls = stageBackend(t, ({ path, body }) => {
    if (path === "/cart") return Response.json(envelope(checked ? latest : saved));
    assert.equal(path, "/cart/validate-checkout");
    assert.deepEqual(body, { selectedDraftIds: [draftId] });
    checked = true;
    return rejected ? Response.json({ message: "Cart is empty" }, { status: 400 })
      : Response.json(envelope({ currency: "VND", isValid: true, totalEstimatedPrice: price }));
  });
  for (const cart of [
    { ...saved, id: copyId },
    empty,
    { ...saved, items: [{ ...item, targetSize: 12.5 }] },
    { ...saved, totalEstimatedPrice: price + 1, items: [{ ...item, estimatedPrice: price + 1 }] },
  ]) {
    checked = false;
    latest = cart;
    const result = await POST(request("POST", reviewCommand));
    assert.equal(result.status, 409);
    assert.equal((await result.json()).code, "changed");
    assert.deepEqual(calls.splice(0).map(({ path }) => path), ["/cart", "/cart/validate-checkout", "/cart"]);
  }
  checked = false;
  latest = { ...saved, itemsCount: 2, totalEstimatedPrice: price * 2, items: [item, { ...item, draftId: copyId }] };
  const result = await POST(request("POST", reviewCommand));
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await result.json(), { isValid: true, totalEstimatedPrice: price, currency: "VND" });

  checked = false;
  rejected = true;
  latest = empty;
  const resultAfterRemoval = await POST(request("POST", reviewCommand));
  assert.equal(resultAfterRemoval.status, 409);
  assert.equal((await resultAfterRemoval.json()).code, "changed");
});

test("duplicate validates an exact new plain draft in the same guest cart and reports a different readback as uncertain", async (t) => {
  enable(t);
  let duplicated = false;
  let wrongCart = false;
  const copied = { ...item, draftId: copyId };
  const calls = stageBackend(t, ({ path, body, guest }) => {
    assert.equal(guest, guestToken);
    if (path === "/cart") return Response.json(envelope(duplicated
      ? { ...saved, id: wrongCart ? copyId : cartId, itemsCount: 2, totalEstimatedPrice: price * 2, items: [item, copied] }
      : saved));
    assert.equal(path, `/design/drafts/${draftId}/duplicate`);
    assert.equal(body, undefined);
    duplicated = true;
    return Response.json(envelope({ draft: copied, currency: "VND", itemsCount: 2, totalEstimatedPrice: price * 2 }, 201), { status: 201 });
  });
  const copy = { action: "duplicate", draftId, currentSize: 12 };
  assert.equal((await POST(request("POST", { ...copy, currentSize: 11.5 }))).status, 409);
  const success = await POST(request("POST", copy));
  assert.equal(success.status, 201);
  assert.deepEqual(await success.json(), { draftId: copyId });
  duplicated = false;
  wrongCart = true;
  const uncertain = await POST(request("POST", copy));
  assert.equal(uncertain.status, 502);
  assert.equal((await uncertain.json()).code, "uncertain");
  assert.equal(calls.filter(({ path }) => path.endsWith("/duplicate")).length, 2);
});
