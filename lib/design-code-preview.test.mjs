import assert from "node:assert/strict";
import test from "node:test";
import { POST as previewGuest, PUT as redeemGuest } from "../app/api/guest/cart/design-code/route.ts";
import { POST as previewAccount, PUT as redeemAccount } from "../app/api/account/cart/design-code/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";
import { guestSessionCookie } from "../server/guest/session.ts";

const origin = "https://customer.example.test";
const gateway = "https://api.example.test/api/v1";
const secret = Buffer.from("95".repeat(32), "hex");
const code = "DC-" + "a".repeat(32);
const guestToken = "gs_" + "b".repeat(43);
const variantId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const optionId = "e117865c-1c3a-4036-a57f-4b82e3514a47";
const materialName = "Rose Gold 18K";
const expiresAt = "2027-01-02T10:00:00Z";
const preview = {
  templateVariantId: variantId, targetSize: 12.5, personalizationPackage: "SOUNDWAVE",
  estimatedPrice: 5_200_000, currency: "VND", expiresAt,
};
const ready = (data = preview) => Response.json({ statusCode: 200, data });

function fixture(t) {
  const time = Date.parse("2027-01-01T10:00:00Z");
  t.mock.method(Date, "now", () => time);
  const config = {
    NODE_ENV: "production", MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_API_BASE_URL: gateway,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), MEMORA_GUEST_CART: "true",
  };
  for (const [key, value] of Object.entries(config)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const guest = guestSessionCookie({ token: guestToken, expiresAt: time + 60_000 }, secret, true).split(";")[0];
  const account = ACCOUNT_SESSION_COOKIE + "=" + encodeAccountSession({
    accessToken: "test-account-access", accessExpiresAt: time + 60_000, expiresAt: time + 120_000,
    cookies: [{ name: "refreshToken", value: "test-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, secret);
  return { guest, account };
}

function send(route, cookies, payload = { code }, source = origin, method = "POST") {
  const scope = route === previewGuest ? "guest" : "account";
  return route(new Request(`${origin}/api/${scope}/cart/design-code`, {
    method, headers: { Origin: source, "Content-Type": "application/json", Cookie: cookies },
    body: JSON.stringify(payload),
  }));
}

test("saving a shared design verifies the reviewed version, current price and receiving cart", async (t) => {
  const { guest, account } = fixture(t);
  const calls = [];
  const revision = "03b0ccab01de1234";
  const draft = { draftId: optionId, templateVariantId: variantId, targetSize: preview.targetSize,
    personalizationPackage: preview.personalizationPackage, currency: "VND", status: "IN_CART", estimatedPrice: preview.estimatedPrice };
  let conflict = false;
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const url = new URL(input);
    const call = url.pathname.split("/").at(-1);
    calls.push(call);
    if (call === "preview") return ready({ ...preview, sourceRevision: revision });
    if (call === "resize-policies") return ready([{ templateVariantId: variantId, materialName }]);
    if (call === "redeem") {
      assert.equal(options.method, "POST");
      assert.deepEqual(JSON.parse(options.body), { code, expectedSourceRevision: revision, previewEstimatedPrice: preview.estimatedPrice });
      return conflict ? new Response(null, { status: 409 })
        : Response.json({ statusCode: 201, data: { draft, estimatedPrice: preview.estimatedPrice, currency: "VND" } }, { status: 201 });
    }
    assert.equal(call, "cart");
    return ready({ id: variantId, status: "ACTIVE", currency: "VND", itemsCount: 1, items: [draft], totalEstimatedPrice: preview.estimatedPrice });
  });
  const guestReview = (await (await send(previewGuest, guest)).json()).review;
  assert.match(guestReview.proof, /^[a-f0-9]{64}$/);
  const accountReview = (await (await send(previewAccount, account)).json()).review;
  assert.notEqual(guestReview.proof, accountReview.proof);
  assert.equal((await send(redeemGuest, guest, { code, review: { ...guestReview, previewEstimatedPrice: 1 } }, origin, "PUT")).status, 409);
  assert.equal((await send(redeemAccount, account, { code, review: guestReview }, origin, "PUT")).status, 409);
  assert.deepEqual(calls.splice(0), ["preview", "resize-policies", "preview", "resize-policies"]);
  conflict = true;
  assert.equal((await send(redeemGuest, guest, { code, review: guestReview }, origin, "PUT")).status, 409);
  assert.deepEqual(calls.splice(0), ["redeem"]);
  conflict = false;
  for (const [route, cookie, review] of [[redeemGuest, guest, guestReview], [redeemAccount, account, accountReview]]) {
    const saved = await send(route, cookie, { code, review }, origin, "PUT");
    assert.equal(saved.status, 201);
    assert.deepEqual(await saved.json(), { draftId: draft.draftId, estimatedPrice: draft.estimatedPrice });
    assert.deepEqual(calls.splice(0), ["redeem", "cart"]);
  }
});

test("Design Code preview shows the exact variant material for both carts and keeps the catalog read public", async (t) => {
  const { guest, account } = fixture(t);
  const templateId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    if (url === `${gateway}/catalog/resize-policies?templateVariantId=${variantId}`) {
      assert.equal(options.method ?? "GET", "GET");
      assert.equal(headers.get("Authorization"), null);
      assert.equal(headers.get("X-Guest-Session"), null);
      assert.equal(headers.get("Cookie"), null);
      assert.equal(options.credentials, "omit");
      return ready([{ templateVariantId: variantId, materialName, templateId, templateName: "Private test field" }]);
    }
    assert.equal(url, `${gateway}/design/drafts/design-code/preview`);
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), { code });
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
    assert.equal(headers.get("Cookie"), null);
    calls.push([headers.get("X-Guest-Session"), headers.get("Authorization")]);
    return ready({ ...preview, code, orderId: "hidden", assetUrl: "https://private.example.test" });
  });
  for (const route of [previewGuest, previewAccount]) {
    const result = await send(route, guest + "; " + account);
    assert.equal(result.status, 200);
    assert.match(result.headers.get("Cache-Control"), /no-store/);
    assert.deepEqual(await result.json(), {
      targetSize: 12.5, materialName, personalizationPackage: "SOUNDWAVE", gemstoneCount: 0, requiredCertifiedSlots: [],
      estimatedPrice: 5_200_000, currency: "VND", expiresAt, thumbnail: { templateId, variantId, stones: [] },
    });
  }
  assert.deepEqual(calls, [[guestToken, null], [null, "Bearer test-account-access"]]);
});

test("Design Code preview gates origin, credential type, and body before calling upstream", async (t) => {
  const { guest, account } = fixture(t);
  t.mock.method(globalThis, "fetch", () => assert.fail("Rejected request contacted upstream"));
  assert.equal((await send(previewGuest, guest, { code }, "https://another.example.test")).status, 403);
  assert.equal((await send(previewAccount, guest)).status, 401);
  assert.equal((await send(previewGuest, account)).status, 401);
  assert.equal((await send(previewGuest, guest, { code: "BR-OLD-CODE" })).status, 400);
  assert.equal((await send(previewGuest, guest, { code, gemstoneSelections: [] })).status, 400);
});

test("an unavailable or mismatched material lookup does not show the wrong material or invalidate the preview", async (t) => {
  const { guest } = fixture(t);
  const sourceRevision = "03b0ccab01de1234";
  let lookup = () => ready([{ templateVariantId: optionId, materialName }]);
  t.mock.method(globalThis, "fetch", async (url) => url === `${gateway}/catalog/resize-policies?templateVariantId=${variantId}`
    ? lookup() : ready({ ...preview, sourceRevision }));

  for (const read of [lookup, () => ready([{ templateVariantId: variantId, materialName }, { templateVariantId: optionId, materialName }]),
    () => new Response(null, { status: 503 })]) {
    lookup = read;
    const result = await send(previewGuest, guest);
    const data = await result.json();
    assert.equal(result.status, 200);
    assert.equal(data.materialName, undefined);
    assert.equal(data.review.expectedSourceRevision, sourceRevision);
  }
});

test("Design Code preview shows required replacements without inventing a price and rejects contradictory or expired records", async (t) => {
  const { guest } = fixture(t);
  const needsStone = {
    ...preview, estimatedPrice: undefined, requiredCertifiedSlots: [1],
    gemstoneSelections: [{ slotNumber: 1, gemstoneOptionId: optionId, certifiedGemstoneId: variantId }],
  };
  let response = () => ready(needsStone);
  t.mock.method(globalThis, "fetch", async (url) => url === `${gateway}/catalog/resize-policies?templateVariantId=${variantId}`
    ? ready([{ templateVariantId: variantId, materialName }]) : response());
  const result = await send(previewGuest, guest);
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), {
    targetSize: 12.5, materialName, personalizationPackage: "SOUNDWAVE", gemstoneCount: 1,
    requiredCertifiedSlots: [1], currency: "VND", expiresAt,
  });
  response = () => ready({ ...needsStone, requiredCertifiedSlots: [2] });
  assert.equal((await send(previewGuest, guest)).status, 502);
  response = () => ready({ ...needsStone, estimatedPrice: preview.estimatedPrice });
  assert.equal((await send(previewGuest, guest)).status, 502);
  response = () => ready({ ...preview, expiresAt: "2026-12-31T10:00:00Z" });
  assert.equal((await send(previewGuest, guest)).status, 404);
  response = () => Response.json({ message: "server-only details", code }, { status: 404 });
  const unavailable = await send(previewGuest, guest);
  assert.equal(unavailable.status, 404);
  assert.doesNotMatch(await unavailable.text(), /server-only details|DC-a/);
});
