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
const envelope = (data, statusCode = 200) => ({ statusCode, data });

function cookie(token = guestToken) {
  return guestSessionCookie({ token, expiresAt: Date.now() + 90_000 }, secret, true).split(";")[0];
}

function request(method, body, { from = origin, session = cookie() } = {}) {
  return new Request(`${origin}/api/guest/cart`, {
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

function stageBackend(t, customize) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (address, init) => {
    const url = new URL(address);
    assert.equal(url.origin, "https://backend.example");
    const path = url.pathname.slice("/api/v1".length);
    const headers = new Headers(init.headers);
    const call = { path, method: init.method, guest: headers.get("X-Guest-Session"), body: init.body && JSON.parse(init.body) };
    calls.push(call);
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

test("guest cart rejects cross-site writes and invalid or unauthenticated selections before any upstream call", async (t) => {
  enable(t);
  const calls = stageBackend(t, () => assert.fail("request reached backend"));
  assert.equal((await POST(request("POST", add, { from: "https://wrong.example" }))).status, 403);
  assert.equal((await GET(request("GET", undefined, { session: "" }))).status, 401);
  assert.equal((await POST(request("POST", { ...add, gemstoneSelections: [] }))).status, 400);
  assert.equal((await POST(request("POST", { ...add, templateCode: "SIGNET_001_FP" }))).status, 400);
  assert.deepEqual(calls, []);
});

test("catalog validation stays anonymous and add sends an exact plain draft with only the guest token", async (t) => {
  enable(t);
  const calls = stageBackend(t, ({ path, method, body, guest }) => {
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
  const calls = stageBackend(t, () => { throw new Error("fixture connection lost after commit"); });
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
  const invalid = await POST(request("POST", { action: "review", selectedDraftIds: [draftId, draftId] }));
  assert.equal(invalid.status, 400);
  const missing = await POST(request("POST", { action: "review", selectedDraftIds: [copyId] }));
  assert.equal(missing.status, 409);
  assert.equal(calls.filter(({ path }) => path === "/cart/validate-checkout").length, 0);
  const selection = { action: "review", selectedDraftIds: [draftId] };
  assert.deepEqual(await (await POST(request("POST", selection))).json(),
    { isValid: true, totalEstimatedPrice: price, currency: "VND" });
  changed = true;
  assert.deepEqual(await (await POST(request("POST", selection))).json(),
    { isValid: false, issues: [{ draftId, code: "PRICE_CHANGED" }] });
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
