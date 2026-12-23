import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeAccountSession } from "../server/account/session.ts";
import { guestSessionCookie } from "../server/guest/session.ts";

const origin = "https://web.example";
const backend = "https://api.example/api/v1";
const secret = Buffer.alloc(32, 8);
const guestToken = `gs_${"G".repeat(43)}`;
const bearer = "cart-account-access";
const id = (n) => `ac000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const accountId = id(1);
const guestId = id(2);
const optionId = id(5);
const stoneId = id(6);
const ring = {
  draftId: id(3), templateVariantId: id(4), templateCode: "ROSE_002", templateName: "Roseraie",
  materialName: "Rose Gold 18K", standardSize: 12, targetSize: 13,
  estimatedPrice: 5_000_000, currency: "VND", status: "IN_CART",
  personalizationPackage: "FINGERPRINT", memoryEnabled: true, maintenancePlan: "POLISHING_3Y",
  gemstoneSelections: [{ slotNumber: 1, gemstoneOptionId: optionId, certifiedGemstoneId: stoneId }],
};
const remainingRing = { ...ring, draftId: id(7), templateName: "Aurelia", gemstoneSelections: [] };
const repricedRing = { ...ring, estimatedPrice: 5_500_000 };
const plainRing = { ...ring, draftId: id(8), personalizationPackage: "NONE", memoryEnabled: false };
const secondPlainRing = { ...plainRing, draftId: id(9), gemstoneSelections: [], estimatedPrice: 7_000_000 };
const cart = (id, items) => ({ id, items, status: "ACTIVE", currency: "VND", itemsCount: items.length,
  totalEstimatedPrice: items.reduce((total, item) => total + item.estimatedPrice, 0), owner: "private-owner" });
const payload = (data) => Response.json({ statusCode: 200, data });
const accountCookie = (accessToken = bearer) => `memora_account_session=${encodeAccountSession({
  accessToken, accessExpiresAt: Date.now() + 60_000, expiresAt: Date.now() + 90_000,
  cookies: [{ name: "refresh", value: "refresh-cookie", path: "/api/v1/auth", httpOnly: true }],
}, secret)}`;
const guestCookie = () => guestSessionCookie({ token: guestToken, expiresAt: Date.now() + 90_000 }, secret, true).split(";")[0];

function request(path, cookie, command, from = origin) {
  return new Request(`${origin}/api/${path}`, {
    method: command ? "POST" : "GET",
    headers: { ...(cookie && { Cookie: cookie }), ...(command && { Origin: from, "X-Cart-Claim-Review": command }) },
    // Next's Node request adapter supplies an empty stream even for a bodyless POST.
    ...(command && { duplex: "half", body: new ReadableStream({ start: (controller) => controller.close() }) }),
  });
}

function setup(t, upstream, flags = {}) {
  const values = { MEMORA_GUEST_CART: "true", MEMORA_ACCOUNT_API_BASE_URL: backend,
    MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex"), ...flags };
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  Object.assign(process.env, values);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (address, init) => {
    const headers = new Headers(init.headers);
    assert.equal(headers.has("Cookie"), false);
    assert.equal(init.redirect, "error");
    const call = { address, method: init.method, bearer: headers.get("Authorization"), guest: headers.get("X-Guest-Session"), body: init.body };
    if (headers.has("Idempotency-Key")) call.requestId = headers.get("Idempotency-Key");
    calls.push(call);
    return upstream(call);
  });
  return calls;
}

async function routes() {
  const { GET: readAccount, POST: reviewAccount } = await import("../app/api/account/cart/route.ts");
  const { POST: duplicateAccount } = await import("../app/api/account/cart/duplicate/route.ts");
  const { POST: addAccountItem, DELETE: removeAccountItem } = await import("../app/api/account/cart/items/route.ts");
  const { GET: readGuest, POST: stage } = await import("../app/api/guest/cart/claim/route.ts");
  const { POST: claim } = await import("../app/api/account/cart/claim/route.ts");
  return { readAccount, reviewAccount, duplicateAccount, addAccountItem, removeAccountItem, readGuest, stage, claim };
}

function reviewRequest(selected, cookie = accountCookie(), from = origin) {
  return new Request(`${origin}/api/account/cart`, {
    method: "POST", headers: { Cookie: cookie, Origin: from, "Content-Type": "application/json" },
    body: JSON.stringify({ selected }),
  });
}

async function reviewSelection(readAccount, cookie = accountCookie()) {
  const { cart: view } = await (await readAccount(request("account/cart", cookie))).json();
  return view.items.filter((item) => item.reviewKey).map(({ draftId, reviewKey }) => ({ draftId, reviewKey }));
}

test("catalog adds the validated plain selection to the signed-in cart, verifies its storage and never repeats an uncertain write", async (t) => {
  const templateId = id(30);
  const materialId = id(31);
  const item = { ...secondPlainRing, templateCode: "BAR_001_SW", templateName: "Bar ring", targetSize: 12.5, maintenancePlan: "NONE" };
  const selection = { templateCode: item.templateCode, variantId: item.templateVariantId, targetSize: item.targetSize, estimatedPrice: item.estimatedPrice };
  let beforePrice = selection.estimatedPrice;
  let copied;
  let writeFailure = false;
  let wrongCart = false;
  let readbackLimited = false;
  let expireDuringResize;
  const calls = setup(t, ({ address, method, bearer: authorization, guest, body }) => {
    assert.equal(guest, null);
    const path = new URL(address).pathname.slice("/api/v1".length);
    if (path.startsWith("/catalog") || path.startsWith("/pricing")) assert.equal(authorization, null);
    if (path === "/catalog/templates") return payload([{ id: templateId, templateCode: item.templateCode,
      name: item.templateName, description: "Fixture", status: "ACTIVE" }]);
    if (path === `/catalog/templates/${templateId}/configuration-options`) return payload({
      templateId, availableMaterials: [{ id: materialId, name: item.materialName, status: "ACTIVE" }],
      availableVariants: [{ id: item.templateVariantId, ringTemplateId: templateId, materialId, standardSize: 12, status: "ACTIVE" }],
      gemstoneSlots: [], allowedPersonalizationPackages: ["NONE"],
    });
    if (path === "/catalog/resize-policies") {
      if (expireDuringResize) {
        expireDuringResize.abort(new DOMException("Timed out", "TimeoutError"));
        throw expireDuringResize.signal.reason;
      }
      return payload([{ templateId, templateVariantId: item.templateVariantId, standardSize: 12, minSize: 11.5, maxSize: 12.5 }]);
    }
    if (path === "/catalog/configurations/validate") return Response.json({ statusCode: 201,
      data: { isValid: true, templateVariantId: item.templateVariantId, isResizeAllowed: true } }, { status: 201 });
    if (path === "/pricing/estimates") return payload({ estimatedTotal: beforePrice, currency: "VND",
      breakdown: { baseBlankPrice: beforePrice - 20_000, resizeFee: 20_000, personalizationFee: 0, gemstonesPrice: 0 } });
    assert.equal(authorization, `Bearer ${bearer}`);
    if (path === "/cart") {
      if (copied && readbackLimited) return new Response(null, { status: 429 });
      return payload(cart(wrongCart && copied ? guestId : accountId, [ring, ...(copied ? [copied] : [])]));
    }
    assert.equal(method, "POST");
    assert.equal(path, "/cart/items");
    assert.deepEqual(JSON.parse(body), { templateVariantId: item.templateVariantId, targetSize: item.targetSize, gemstoneSelections: [],
      personalizationPackage: "NONE", memoryEnabled: false, maintenancePlan: "NONE" });
    copied = { ...item, estimatedPrice: selection.estimatedPrice + 100_000 };
    if (writeFailure) throw new Error("Connection interrupted after writing");
    return Response.json({ statusCode: 201, data: { item: copied, currency: "VND" } }, { status: 201 });
  });
  const { addAccountItem } = await routes();
  const send = (body = selection, cookie = accountCookie(), from = origin) => addAccountItem(new Request(`${origin}/api/account/cart/items`, {
    method: "POST", headers: { Cookie: cookie, Origin: from, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  const added = () => calls.filter(({ address }) => address.endsWith("/cart/items")).length;
  assert.equal((await send(selection, accountCookie(), "https://other.example")).status, 403);
  assert.equal((await send(selection, guestCookie())).status, 401);
  assert.equal((await send({ ...selection, personalizationPackage: "ANY" })).status, 400);
  assert.equal(calls.length, 0);
  beforePrice += 1;
  const changed = await send();
  assert.equal(changed.status, 409);
  assert.equal((await changed.json()).code, "price-changed");
  assert.equal(added(), 0);

  beforePrice = selection.estimatedPrice;
  expireDuringResize = new AbortController();
  const realTimeout = AbortSignal.timeout.bind(AbortSignal);
  const deadline = t.mock.method(AbortSignal, "timeout", (ms) => ms === 20_000 ? expireDuringResize.signal : realTimeout(ms));
  try {
    const timedOut = await send();
    assert.equal(timedOut.status, 504);
    assert.equal((await timedOut.json()).code, "unavailable");
    assert.equal(added(), 0);
  } finally {
    deadline.mock.restore();
    expireDuringResize = undefined;
  }
  const saved = await send(selection, `${accountCookie()}; ${guestCookie()}`);
  assert.equal(saved.status, 201);
  assert.match(saved.headers.get("cache-control"), /private, no-store/);
  assert.deepEqual(await saved.json(), { draftId: item.draftId, estimatedPrice: copied.estimatedPrice });
  assert.equal(added(), 1);

  copied = undefined;
  wrongCart = true;
  assert.equal((await send()).status, 502);
  assert.equal(added(), 2);
  copied = undefined;
  wrongCart = false;
  writeFailure = true;
  const uncertain = await send();
  assert.equal(uncertain.status, 502);
  assert.equal((await uncertain.json()).code, "uncertain");
  assert.equal(added(), 3);

  copied = undefined;
  writeFailure = false;
  readbackLimited = true;
  const limited = await send();
  assert.equal(limited.status, 502);
  assert.equal((await limited.json()).code, "uncertain");
  assert.equal(added(), 4);
});

test("signed-in Catalog saves the exact Fingerprint or SoundWave package and Digital Memory choice", async (t) => {
  const templateId = id(30);
  const materialId = id(31);
  const total = 7_100_000;
  let packageCode = "FINGERPRINT";
  let templateCode = "SIGNET_001_FP";
  let optIn = true;
  let saved;
  let wrongPackage = false;
  let wrongMemory = false;
  let carePlan;
  let wrongCarePlan = false;
  const calls = setup(t, ({ address, method, bearer: authorization, guest, body }) => {
    const path = new URL(address).pathname.slice("/api/v1".length);
    assert.equal(guest, null);
    if (path.startsWith("/catalog") || path.startsWith("/pricing")) assert.equal(authorization, null);
    if (path === `/catalog/templates/${templateId}`) return payload({ id: templateId, templateCode,
      name: "Fixture ring", description: "Fixture", status: "ACTIVE" });
    if (path === `/catalog/templates/${templateId}/configuration-options`) return payload({
      templateId, availableMaterials: [{ id: materialId, name: "Gold", status: "ACTIVE" }],
      availableVariants: [{ id: ring.templateVariantId, ringTemplateId: templateId, materialId, standardSize: 12, status: "ACTIVE" }],
      gemstoneSlots: [], allowedPersonalizationPackages: ["NONE", packageCode],
    });
    if (path === "/catalog/resize-policies") return payload([]);
    if (path === "/catalog/configurations/validate") {
      assert.equal(JSON.parse(body).personalizationPackage, packageCode);
      return payload({ isValid: true, templateVariantId: ring.templateVariantId, isResizeAllowed: false });
    }
    if (path === "/pricing/estimates") {
      const pricing = JSON.parse(body);
      assert.equal(pricing.personalizationPackage, packageCode);
      assert.equal(Object.hasOwn(pricing, "memoryEnabled"), false);
      assert.equal(pricing.maintenancePlan, carePlan?.code);
      return payload({ estimatedTotal: total + (carePlan?.fee ?? 0), currency: "VND",
        breakdown: { baseBlankPrice: total - 100_000, resizeFee: 0, personalizationFee: 100_000, gemstonesPrice: 0,
          maintenancePlanFee: carePlan?.fee ?? 0 } });
    }
    assert.equal(authorization, `Bearer ${bearer}`);
    if (path === "/cart") {
      return payload(cart(accountId, saved ? [{ ...saved, personalizationPackage: wrongPackage ? "NONE" : packageCode,
        memoryEnabled: wrongMemory ? !optIn : optIn, ...(wrongCarePlan && { maintenancePlan: "NONE" }) }] : []));
    }
    assert.equal(method, "POST");
    assert.equal(path, "/cart/items");
    assert.deepEqual(JSON.parse(body), { templateVariantId: ring.templateVariantId, targetSize: 12,
      personalizationPackage: packageCode, gemstoneSelections: [], memoryEnabled: optIn, maintenancePlan: carePlan?.code ?? "NONE" });
    saved = { ...secondPlainRing, templateCode, targetSize: 12, estimatedPrice: total + (carePlan?.fee ?? 0), personalizationPackage: packageCode,
      memoryEnabled: optIn, maintenancePlan: carePlan?.code ?? "NONE" };
    return Response.json({ statusCode: 201, data: { item: saved, currency: "VND" } }, { status: 201 });
  });
  const { addAccountItem, readAccount } = await routes();
  const send = (changes = {}) => addAccountItem(new Request(`${origin}/api/account/cart/items`, {
    method: "POST", headers: { Cookie: accountCookie(), Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ templateId, templateCode, variantId: ring.templateVariantId, targetSize: 12,
      personalizationPackage: packageCode, estimatedPrice: total, ...changes }),
  }));
  const writes = () => calls.filter(({ address }) => address.endsWith("/cart/items")).length;
  assert.equal((await send({ templateCode: "T-AUTO-0452" })).status, 400);
  assert.equal((await send({ personalizationPackage: "NONE", memoryEnabled: true })).status, 400);
  assert.equal((await send({ personalizationPackage: "SOUNDWAVE" })).status, 422);
  assert.equal(writes(), 0);
  const fingerprint = await send({ memoryEnabled: true });
  assert.equal(fingerprint.status, 201);
  assert.deepEqual(await fingerprint.json(), { draftId: saved.draftId, estimatedPrice: total });
  const fingerprintCart = await (await readAccount(request("account/cart", accountCookie()))).json();
  assert.equal(fingerprintCart.cart.items[0].memoryEnabled, true);

  saved = undefined;
  templateCode = "BAR_001_SW";
  packageCode = "SOUNDWAVE";
  optIn = false;
  assert.equal((await send()).status, 201);
  assert.equal(writes(), 2);
  const soundwaveCart = await (await readAccount(request("account/cart", accountCookie()))).json();
  assert.equal(soundwaveCart.cart.items[0].memoryEnabled, false);

  saved = undefined;
  wrongPackage = true;
  const wrongReadback = await send();
  assert.equal(wrongReadback.status, 502);
  assert.equal((await wrongReadback.json()).code, "uncertain");
  assert.equal(writes(), 3);

  saved = undefined;
  wrongPackage = false;
  wrongMemory = true;
  optIn = true;
  const wrongSavedMemory = await send({ memoryEnabled: true });
  assert.equal(wrongSavedMemory.status, 502);
  assert.equal((await wrongSavedMemory.json()).code, "uncertain");
  assert.equal(writes(), 4);

  saved = undefined;
  wrongMemory = false;
  optIn = false;
  carePlan = { code: "POLISHING_3Y", fee: 500_000 };
  const withCare = { estimatedPrice: total + carePlan.fee, carePlan };
  const changedCare = await send({ ...withCare, carePlan: { ...carePlan, fee: carePlan.fee + 1 } });
  assert.equal(changedCare.status, 409);
  assert.equal((await changedCare.json()).code, "price-changed");
  assert.equal(writes(), 4);
  const confirmedCare = await send(withCare);
  assert.equal(confirmedCare.status, 201);
  assert.deepEqual(await confirmedCare.json(), { draftId: saved.draftId, estimatedPrice: withCare.estimatedPrice });
  const cartWithCare = await (await readAccount(request("account/cart", accountCookie()))).json();
  assert.equal(cartWithCare.cart.items[0].maintenancePlan, carePlan.code);

  saved = undefined;
  wrongCarePlan = true;
  const wrongSavedCare = await send(withCare);
  assert.equal(wrongSavedCare.status, 502);
  assert.equal((await wrongSavedCare.json()).code, "uncertain");
  assert.equal(writes(), 6);
});

test("signed-in Catalog verifies the standard or certified gemstone before saving the exact slot and stone", async (t) => {
  const templateId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
  const materialId = "571d792e-7bab-459e-b709-8e96190d54d3";
  const variantId = "fdc2800e-9cb4-414c-b1c3-632d12487b27";
  const optionId = "695b58e3-b9b0-4684-b2ba-fb9a8f8bfa53";
  const templateCode = "BAR_001_SW";
  const gemstone = { optionId, slotNumber: 1, price: 8_500_000 };
  const total = 15_700_000;
  const requestItem = { templateId, templateCode, variantId, targetSize: 12, estimatedPrice: total, gemstone };
  const selections = [{ gemstoneOptionId: optionId, slotNumber: 1 }];
  const savedItem = { ...secondPlainRing, templateCode, templateVariantId: variantId, targetSize: 12,
    maintenancePlan: "NONE", gemstoneSelections: selections, estimatedPrice: total };
  let stored;
  let substituteCertified = false;
  let certified = false;
  const priceVersionId = id(26);
  const selectedStones = () => certified ? [{ ...selections[0], certifiedGemstoneId: stoneId }] : selections;
  const calls = setup(t, ({ address, method, bearer: authorization, guest, body }) => {
    const path = new URL(address).pathname.slice("/api/v1".length);
    assert.equal(guest, null);
    if (path.startsWith("/catalog") || path.startsWith("/pricing")) assert.equal(authorization, null);
    if (path === `/catalog/templates/${templateId}`) return payload({ id: templateId, templateCode,
      name: "Bar Ring", description: "", status: "ACTIVE" });
    if (path === `/catalog/templates/${templateId}/configuration-options`) return payload({ templateId,
      availableMaterials: [{ id: materialId, name: "White Gold 18K", status: "ACTIVE" }],
      availableVariants: [{ id: variantId, ringTemplateId: templateId, materialId, standardSize: 12, status: "ACTIVE" }],
      gemstoneSlots: [{ id: id(27), ringTemplateId: templateId, slotNumber: 1, slotType: "CENTER_STONE", isRequired: false,
        gemstoneGroupId: "ac331a1b-0060-4795-b36d-1e48f6b40fd5" }], allowedPersonalizationPackages: ["NONE"],
      variantSlotOptions: [{ templateVariantId: variantId, slotId: id(27), slotNumber: 1, gemstoneOptionIds: [optionId] }],
      gemstoneOptions: [{ id: optionId, name: "Diamond", status: "ACTIVE", isCertified: certified }],
    });
    if (path === "/catalog/resize-policies") return payload([]);
    if (path === "/catalog/gemstone-options") return payload([{ id: optionId, name: "Lab-grown diamond", stoneCode: "DIA_LAB_ROUND_050",
      stoneType: "LAB_GROWN_DIAMOND", shape: "ROUND", isCertified: false, status: "ACTIVE" }]);
    if (path === "/catalog/configurations/validate") {
      assert.deepEqual(JSON.parse(body).gemstoneSelections, selections);
      return payload({ isValid: true, templateVariantId: variantId, isResizeAllowed: false });
    }
    if (path === "/pricing/estimates") {
      assert.deepEqual(JSON.parse(body).gemstoneSelections, selectedStones());
      return payload({ estimatedTotal: total, currency: "VND", gemstoneLineItems: [{ gemstoneOptionId: optionId, price: gemstone.price, slotNumber: 1,
        ...(certified && { certifiedGemstoneId: stoneId, priceVersionId, slotNumber: 1 }) }],
        breakdown: { baseBlankPrice: total - gemstone.price, resizeFee: 0, personalizationFee: 0, gemstonesPrice: gemstone.price } });
    }
    assert.equal(authorization, `Bearer ${bearer}`);
    if (path === "/cart") return payload(cart(accountId, stored ? [stored] : []));
    assert.equal(path, "/cart/items");
    assert.equal(method, "POST");
    assert.deepEqual(JSON.parse(body), { templateVariantId: variantId, targetSize: 12, personalizationPackage: "NONE",
      gemstoneSelections: selectedStones(), memoryEnabled: false, maintenancePlan: "NONE" });
    const item = { ...savedItem, gemstoneSelections: selectedStones() };
    stored = substituteCertified ? { ...item, gemstoneSelections: [{ ...selections[0], certifiedGemstoneId: stoneId }] } : item;
    return Response.json({ statusCode: 201, data: { item, currency: "VND" } }, { status: 201 });
  });
  const { addAccountItem, readAccount } = await routes();
  const send = (body = requestItem, cookie = accountCookie()) => addAccountItem(new Request(`${origin}/api/account/cart/items`, {
    method: "POST", headers: { Cookie: cookie, Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  const writes = () => calls.filter(({ address }) => address.endsWith("/cart/items")).length;
  assert.equal((await send(requestItem, guestCookie())).status, 401);
  assert.equal(calls.length, 0);
  assert.equal((await send({ ...requestItem, gemstone: { ...gemstone, optionId: id(10) } })).status, 422);
  assert.equal((await send({ ...requestItem, gemstone: { ...gemstone, slotNumber: 2 } })).status, 422);
  assert.equal((await send({ ...requestItem, gemstone: { ...gemstone, price: gemstone.price + 1 } })).status, 409);
  assert.equal(writes(), 0);

  const result = await send();
  assert.equal(result.status, 201);
  assert.deepEqual(await result.json(), { draftId: savedItem.draftId, estimatedPrice: total });
  const view = await (await readAccount(request("account/cart", accountCookie()))).json();
  assert.equal(view.cart.items[0].gemstoneCount, 1);
  assert.equal(view.cart.items[0].duplicateKey, undefined);

  stored = undefined;
  substituteCertified = true;
  const wrongSavedStone = await send();
  assert.equal(wrongSavedStone.status, 502);
  assert.equal((await wrongSavedStone.json()).code, "uncertain");
  assert.equal(writes(), 2);

  certified = true;
  stored = undefined;
  substituteCertified = false;
  const certifiedRequest = { ...requestItem, gemstone: { ...gemstone, certifiedGemstoneId: stoneId, priceVersionId } };
  assert.equal((await send({ ...certifiedRequest, gemstone: { ...certifiedRequest.gemstone, priceVersionId: id(27) } })).status, 422);
  assert.equal(writes(), 2);
  assert.equal((await send(certifiedRequest)).status, 201);
  assert.deepEqual(stored.gemstoneSelections, selectedStones());
  assert.equal(writes(), 3);
});

test("an account cart copy is scoped to the reviewed plain draft and recovers a lost reply with the same request ID", async (t) => {
  const source = { ...secondPlainRing, maintenancePlan: "NONE" };
  const copy = { ...source, draftId: id(20), estimatedPrice: source.estimatedPrice + 100 };
  const requestId = id(21);
  let currentCart = accountId;
  let storedCopy;
  let loseResponse = true;
  let changeReadback = false;
  const calls = setup(t, ({ address, method, body, bearer: authorization, guest, requestId: actualId }) => {
    assert.equal(guest, null);
    if (method === "GET") return payload(cart(currentCart, [source, ring, plainRing, ...(storedCopy ? [storedCopy] : [])]));
    assert.equal(authorization, `Bearer ${bearer}`);
    assert.equal(address, `${backend}/design/drafts/${source.draftId}/duplicate`);
    assert.equal(body, undefined);
    assert.equal(actualId, requestId);
    storedCopy = { ...copy, estimatedPrice: copy.estimatedPrice + Number(changeReadback) };
    if (loseResponse) {
      loseResponse = false;
      throw new Error("Copy saved but the connection closed");
    }
    return Response.json({ statusCode: 201, data: { draft: copy, currency: "VND" } }, { status: 201 });
  });
  const { readAccount, duplicateAccount } = await routes();
  const { cart: view } = await (await readAccount(request("account/cart", accountCookie()))).json();
  const [selected, personalized, withStone] = view.items;
  assert.ok(selected.duplicateKey);
  assert.equal(personalized.duplicateKey, undefined);
  assert.equal(withStone.duplicateKey, undefined);
  const command = { draftId: source.draftId, duplicateKey: selected.duplicateKey, requestId };
  const send = (body = command, cookie = accountCookie(), from = origin) => duplicateAccount(new Request(`${origin}/api/account/cart/duplicate`, {
    method: "POST", headers: { Cookie: cookie, Origin: from, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  assert.equal((await send(command, accountCookie(), "https://other.example")).status, 403);
  assert.equal((await send(command, guestCookie())).status, 401);
  assert.equal((await send(command, accountCookie("other-access"))).status, 409);
  currentCart = guestId;
  assert.equal((await send()).status, 409);
  currentCart = accountId;
  assert.equal((await send({ ...command, draftId: ring.draftId })).status, 409);
  assert.equal(calls.filter(({ method }) => method === "POST").length, 0);
  const verified = await send();
  assert.equal(verified.status, 201);
  assert.match(verified.headers.get("cache-control"), /private, no-store/);
  const result = await verified.json();
  assert.equal(result.copiedDraftId, copy.draftId);
  assert.equal(result.cart.items.find(({ draftId }) => draftId === copy.draftId).estimatedPrice, copy.estimatedPrice);
  assert.equal(calls.filter(({ method }) => method === "POST").length, 2);
  changeReadback = true;
  const uncertainCopy = await send();
  assert.equal(uncertainCopy.status, 502);
  assert.equal((await uncertainCopy.json()).code, "uncertain");
  assert.equal(calls.filter(({ method }) => method === "POST").length, 3);
});

test("account cart removal binds the reviewed ring and the session, then verifies absence in the same cart", async (t) => {
  let active = accountId;
  let currentRing = ring;
  let loseResponse = false;
  let alreadyMoved = false;
  let invalidReceipt = false;
  let wrongCart = false;
  let keepRing = false;
  const upfront = item => payload(cart(active, [plainRing, ...(item ? [item] : [])]));
  const calls = setup(t, ({ method, address, bearer: authorization, guest, body }) => {
    assert.equal(guest, null);
    if (method === "GET") return upfront(currentRing);
    assert.equal(authorization, `Bearer ${bearer}`);
    assert.equal(method, "DELETE");
    assert.equal(address, `${backend}/cart/items/${ring.draftId}`);
    assert.equal(body, undefined);
    if (!keepRing) currentRing = undefined;
    if (wrongCart) active = guestId;
    if (loseResponse) throw new Error("Connection interrupted");
    if (alreadyMoved) return new Response(null, { status: 409 });
    return payload({ removedDraftId: invalidReceipt ? plainRing.draftId : ring.draftId, currency: "VND" });
  });
  const { readAccount, removeAccountItem } = await routes();
  const view = await (await readAccount(request("account/cart", accountCookie()))).json();
  const entry = view.cart.items.find(({ draftId }) => draftId === ring.draftId);
  assert.match(entry.removeKey, /^[a-f0-9]{64}$/);
  const command = { draftId: ring.draftId, removeKey: entry.removeKey };
  const send = (body = command, cookie = accountCookie(), from = origin) => removeAccountItem(new Request(`${origin}/api/account/cart/items`, {
    method: "DELETE", headers: { Cookie: cookie, Origin: from, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  const writes = () => calls.filter(({ method }) => method === "DELETE").length;
  assert.equal((await send(command, accountCookie(), "https://other.example")).status, 403);
  assert.equal((await send(command, guestCookie())).status, 401);
  assert.equal((await send({ ...command, removeKey: "unsafe" })).status, 400);
  assert.equal(calls.length, 1);
  assert.equal((await send(command, accountCookie("different-bearer"))).status, 409);
  active = guestId;
  assert.equal((await send()).status, 409);
  active = accountId;
  currentRing = { ...ring, estimatedPrice: ring.estimatedPrice + 1 };
  assert.equal((await send()).status, 409);
  currentRing = ring;
  assert.equal((await send({ ...command, draftId: plainRing.draftId })).status, 409);
  assert.equal(writes(), 0);

  const result = await send(command, `${accountCookie()}; ${guestCookie()}`);
  assert.equal(result.status, 200);
  assert.match(result.headers.get("cache-control"), /private, no-store/);
  const removed = await result.json();
  assert.equal(removed.draftId, ring.draftId);
  assert.equal(removed.outcome, "removed");
  assert.deepEqual(removed.cart.items.map(({ draftId }) => draftId), [plainRing.draftId]);
  assert.equal(writes(), 1);
  assert.equal((await send()).status, 409);
  assert.equal(writes(), 1);

  loseResponse = true;
  currentRing = ring;
  const observed = await send();
  assert.equal(observed.status, 200);
  assert.equal((await observed.json()).outcome, "no-longer-in-cart");
  assert.equal(writes(), 2);
  loseResponse = false;
  alreadyMoved = true;
  currentRing = ring;
  assert.equal((await (await send()).json()).outcome, "no-longer-in-cart");

  keepRing = true;
  currentRing = ring;
  assert.equal((await send()).status, 409);
  alreadyMoved = false;
  assert.equal((await send()).status, 502);
  keepRing = false;
  wrongCart = true;
  assert.equal((await send()).status, 502);
  currentRing = ring;
  active = accountId;
  wrongCart = false;
  invalidReceipt = true;
  assert.equal((await send()).status, 502);
  assert.equal(writes(), 7);
});

test("account cart revalidates only the exact selected plain and personalized drafts before displaying their total", async (t) => {
  const soundwave = { ...secondPlainRing, personalizationPackage: "SOUNDWAVE" };
  const calls = setup(t, ({ method }) => method === "POST"
    ? payload({ isValid: true, totalEstimatedPrice: 12_000_000, currency: "VND" })
    : payload(cart(accountId, [plainRing, ring, soundwave])));
  const { readAccount, reviewAccount } = await routes();
  const eligible = await reviewSelection(readAccount);
  assert.deepEqual(eligible.map(({ draftId }) => draftId), [plainRing.draftId, ring.draftId, soundwave.draftId]);
  assert.ok(eligible.every(({ reviewKey }) => /^[a-f0-9]{64}$/.test(reviewKey)));
  const response = await reviewAccount(reviewRequest(eligible.slice(1), `${accountCookie()}; ${guestCookie()}`));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  assert.deepEqual(await response.json(), { isValid: true, totalEstimatedPrice: 12_000_000 });
  assert.deepEqual(calls.slice(1).map(({ address, method }) => [address, method]), [
    [`${backend}/cart`, "GET"], [`${backend}/cart/validate-checkout`, "POST"], [`${backend}/cart`, "GET"],
  ]);
  assert.ok(calls.every((call) => call.bearer === `Bearer ${bearer}` && call.guest === null));
  assert.deepEqual(JSON.parse(calls[2].body), { selectedDraftIds: [ring.draftId, soundwave.draftId] });

  const mixed = await reviewAccount(reviewRequest([eligible[0], eligible[2]]));
  assert.equal(mixed.status, 200);
  assert.deepEqual(JSON.parse(calls[5].body), { selectedDraftIds: [plainRing.draftId, soundwave.draftId] });
});

test("account cart price checks reject an outdated package or Memory choice even when the amount is unchanged", async (t) => {
  let current = ring;
  const unavailable = { ...secondPlainRing, estimatedPrice: 0 };
  const invalidMemory = { ...plainRing, memoryEnabled: true };
  const calls = setup(t, ({ method }) => {
    if (method === "POST") {
      current = { ...ring, personalizationPackage: "SOUNDWAVE" };
      return payload({ isValid: true, totalEstimatedPrice: ring.estimatedPrice, currency: "VND" });
    }
    return payload(cart(accountId, [current, unavailable, invalidMemory]));
  });
  const { readAccount, reviewAccount } = await routes();
  const selected = await reviewSelection(readAccount);
  assert.deepEqual(selected.map(({ draftId }) => draftId), [ring.draftId]);

  current = { ...ring, memoryEnabled: false };
  assert.equal((await reviewAccount(reviewRequest(selected))).status, 409);
  assert.equal(calls.filter(({ method }) => method === "POST").length, 0);

  current = ring;
  assert.equal((await reviewAccount(reviewRequest(selected))).status, 409);
  assert.equal(calls.filter(({ method }) => method === "POST").length, 1);
});

test("account checkout rejects cross-origin, signed-out, oversized and duplicate selections before calling Commerce", async (t) => {
  const calls = setup(t, () => payload(cart(accountId, [plainRing])));
  const { reviewAccount } = await routes();
  const item = { draftId: plainRing.draftId, reviewKey: "a".repeat(64) };
  assert.equal((await reviewAccount(reviewRequest([item], accountCookie(), "https://other.example"))).status, 403);
  assert.equal((await reviewAccount(reviewRequest([item], guestCookie()))).status, 401);
  for (const selected of [[], [item, item], Array.from({ length: 25 }, (_, index) => ({ ...item, draftId: id(10 + index) })),
    [{ ...item, reviewKey: "a".repeat(1500) }]]) {
    assert.equal((await reviewAccount(reviewRequest(selected))).status, 400);
  }
  assert.equal(calls.length, 0);
});

test("account checkout rejects an exact signed review copied to a different session or active cart", async (t) => {
  let cartId = accountId;
  const calls = setup(t, () => payload(cart(cartId, [plainRing])));
  const { readAccount, reviewAccount } = await routes();
  const selected = await reviewSelection(readAccount);
  assert.equal((await reviewAccount(reviewRequest(selected, accountCookie("different-bearer")))).status, 409);
  cartId = guestId;
  assert.equal((await reviewAccount(reviewRequest(selected))).status, 409);
  assert.ok(calls.every(({ method }) => method === "GET"));
});

test("account checkout discards validation if an exact gemstone changes before or during repricing", async (t) => {
  let selectedStone = stoneId;
  let duringCheck = false;
  const calls = setup(t, ({ method }) => {
    if (method === "POST") {
      duringCheck = true;
      selectedStone = id(12);
      return payload({ isValid: true, totalEstimatedPrice: 5_000_000, currency: "VND" });
    }
    return payload(cart(accountId, [{ ...plainRing,
      gemstoneSelections: [{ ...plainRing.gemstoneSelections[0], certifiedGemstoneId: selectedStone }] }]));
  });
  const { readAccount, reviewAccount } = await routes();
  const selected = await reviewSelection(readAccount);
  selectedStone = id(11);
  assert.equal((await reviewAccount(reviewRequest(selected))).status, 409);
  assert.equal(duringCheck, false);
  selectedStone = stoneId;
  assert.equal((await reviewAccount(reviewRequest(selected))).status, 409);
  assert.equal(calls.filter(({ method }) => method === "POST").length, 1);
});

test("account checkout shows a changed total only when both selected rings were priced", async (t) => {
  const changed = { draftId: plainRing.draftId, code: "PRICE_CHANGED", message: "private pricing record" };
  const failed = { draftId: secondPlainRing.draftId, code: "REPRICING_FAILED", message: "private inventory record" };
  let currentValidation = { totalEstimatedPrice: 13_000_000, currency: "VND", issues: [changed] };
  setup(t, ({ method }) => method === "POST" ? payload(currentValidation) : payload(cart(accountId, [plainRing, secondPlainRing])));
  const { readAccount, reviewAccount } = await routes();
  const selected = await reviewSelection(readAccount);
  const response = await reviewAccount(reviewRequest(selected));
  assert.deepEqual(await response.json(), { isValid: false, totalEstimatedPrice: 13_000_000,
    issues: [{ draftId: plainRing.draftId, code: "PRICE_CHANGED" }] });

  currentValidation = { totalEstimatedPrice: 6_000_000, currency: "VND", issues: [changed, failed] };
  const incomplete = await reviewAccount(reviewRequest(selected));
  assert.deepEqual(await incomplete.json(), { isValid: false, issues: [
    { draftId: plainRing.draftId, code: "PRICE_CHANGED" }, { draftId: secondPlainRing.draftId, code: "REPRICING_FAILED" },
  ] });
});

test("account checkout rejects an amount mismatch or a result for a different draft", async (t) => {
  let currentValidation = { isValid: true, totalEstimatedPrice: 6_000_000, currency: "VND" };
  setup(t, ({ method }) => method === "POST" ? payload(currentValidation) : payload(cart(accountId, [plainRing])));
  const { readAccount, reviewAccount } = await routes();
  const selected = await reviewSelection(readAccount);
  assert.equal((await reviewAccount(reviewRequest(selected))).status, 502);
  currentValidation = { isValid: false, currency: "VND", issues: [{ draftId: id(15), code: "PRICE_CHANGED" }] };
  assert.equal((await reviewAccount(reviewRequest(selected))).status, 502);
});

test("account cart is bearer-only and safely projects active personalized gemstone drafts", async (t) => {
  const calls = setup(t, () => payload(cart(accountId, [ring])));
  const { readAccount } = await routes();
  assert.equal((await readAccount(request("account/cart", guestCookie()))).status, 401);
  const response = await readAccount(request("account/cart", `${accountCookie()}; ${guestCookie()}`));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const view = await response.json();
  const { removeKey, reviewKey, ...item } = view.cart.items[0];
  assert.match(removeKey, /^[a-f0-9]{64}$/);
  assert.match(reviewKey, /^[a-f0-9]{64}$/);
  assert.deepEqual(item, { draftId: ring.draftId, templateName: "Roseraie", materialName: "Rose Gold 18K",
    targetSize: 13, estimatedPrice: 5_000_000, personalizationPackage: "FINGERPRINT", memoryEnabled: true,
    hasMaintenance: true, maintenancePlan: "POLISHING_3Y", gemstoneCount: 1 });
  assert.equal(view.cart.totalEstimatedPrice, 5_000_000);
  assert.equal(JSON.stringify(view).includes(stoneId), false);
  assert.equal(JSON.stringify(view).includes("private-owner"), false);
  assert.deepEqual(calls, [{ address: `${backend}/cart`, method: "GET", bearer: `Bearer ${bearer}`, guest: null, body: undefined }]);
});

test("account cart service failure never redirects or retries with the guest session", async (t) => {
  const calls = setup(t, () => new Response(null, { status: 503 }));
  const { readAccount } = await routes();
  const response = await readAccount(request("account/cart", `${accountCookie()}; ${guestCookie()}`));
  assert.equal(response.status, 502);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].guest, null);
});

test("a denied account cart read signals lost access and excludes the upstream response body", async (t) => {
  const calls = setup(t, () => Response.json({ message: "internal owner details" }, { status: 403 }));
  const { readAccount } = await routes();
  const response = await readAccount(request("account/cart", `${accountCookie()}; ${guestCookie()}`));
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { code: "forbidden", error: "Your account cannot access this cart." });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].guest, null);
});

test("account cart stays scoped and unsigned guest preview requires no upstream cart", async (t) => {
  const calls = setup(t, () => payload(cart(accountId, [])));
  const { readAccount, readGuest } = await routes();
  const anonymous = await readGuest(request("guest/cart/claim"));
  assert.deepEqual(await anonymous.json(), { items: [] });
  assert.equal(calls.length, 0);
  const response = await readAccount(request("account/cart", accountCookie()));
  assert.equal(response.status, 200);
  const view = await response.json();
  assert.deepEqual(view.cart, { id: accountId, items: [], totalEstimatedPrice: 0 });
  assert.match(view.claimKey, /^[a-f0-9]{64}$/);
  assert.equal(calls[0].guest, null);
  assert.equal(calls.length, 1);
});

test("partial guest claim verifies both carts, reports updated estimates, and preserves the guest session", async (t) => {
  let moved = false;
  const calls = setup(t, ({ address, guest }) => {
    if (address.endsWith("/claim-guest")) {
      moved = true;
      return payload({ cartId: accountId, drafts: [{ sourceDraftId: ring.draftId, draftId: ring.draftId,
        previousEstimatedPrice: ring.estimatedPrice, estimatedPrice: repricedRing.estimatedPrice, priceChanged: true }],
        issues: [{ draftId: remainingRing.draftId, code: "DRAFT_REVALIDATION_FAILED", message: "private price record" }] });
    }
    return payload(guest ? cart(guestId, moved ? [remainingRing] : [ring, remainingRing]) : cart(accountId, moved ? [repricedRing] : []));
  });
  const { readAccount, readGuest, stage, claim } = await routes();
  const signedIn = await (await readAccount(request("account/cart", accountCookie()))).json();
  const preview = await (await readGuest(request("guest/cart/claim", guestCookie()))).json();
  assert.equal(preview.items.length, 2);
  assert.equal(JSON.stringify(preview).includes(guestId), false);
  assert.equal(JSON.stringify(preview).includes(ring.draftId), false);
  const command = `${signedIn.claimKey}.${preview.revision}`;
  const staged = await stage(request("guest/cart/claim", guestCookie(), command));
  assert.equal(staged.status, 204);
  const stagedCookie = staged.headers.get("set-cookie");
  assert.match(stagedCookie, /Path=\/api\/account\/cart\/claim/);
  assert.match(stagedCookie, /HttpOnly/);
  assert.equal(stagedCookie.includes(guestToken), false);
  const response = await claim(request("account/cart/claim", `${accountCookie()}; ${stagedCookie.split(";")[0]}`, command));
  assert.equal(response.status, 200);
  assert.doesNotMatch(response.headers.get("set-cookie"), /memora_guest_session/);
  const result = await response.json();
  assert.equal(result.moved, 1);
  assert.equal(result.repriced, 1);
  assert.equal(result.cart.items[0].estimatedPrice, 5_500_000);
  assert.equal(result.guest.items.length, 1);
  assert.equal(result.guest.items[0].templateName, "Aurelia");
  assert.equal(JSON.stringify(result).includes("private price record"), false);
  assert.deepEqual(calls.filter(({ method }) => method === "POST"), [{ address: `${backend}/cart/claim-guest`, method: "POST",
    bearer: `Bearer ${bearer}`, guest: guestToken, body: undefined }]);
  assert.ok(calls.slice(-2).every(({ method }) => method === "GET"));
});

test("a reviewed guest cart cannot be claimed by a different account or through a cross-origin request", async (t) => {
  const calls = setup(t, ({ guest }) => payload(guest ? cart(guestId, [ring]) : cart(accountId, [])));
  const { readAccount, readGuest, stage, claim } = await routes();
  const signedIn = await (await readAccount(request("account/cart", accountCookie()))).json();
  const preview = await (await readGuest(request("guest/cart/claim", guestCookie()))).json();
  const command = `${signedIn.claimKey}.${preview.revision}`;
  assert.equal((await stage(request("guest/cart/claim", guestCookie(), command, "https://unrelated.example"))).status, 403);
  const staged = await stage(request("guest/cart/claim", guestCookie(), command));
  const bridge = staged.headers.get("set-cookie").split(";")[0];
  const response = await claim(request("account/cart/claim", `${accountCookie("other-account-access")}; ${bridge}`, command));
  assert.equal(response.status, 409);
  assert.equal(calls.some(({ method }) => method === "POST"), false);
});

test("a lost claim response is recovered through matching inventory in both carts without repeating the write", async (t) => {
  let moved = false;
  const calls = setup(t, ({ address, guest }) => {
    if (address.endsWith("/claim-guest")) { moved = true; throw new Error("Connection reset"); }
    return payload(guest ? cart(guestId, moved ? [] : [ring]) : cart(accountId, moved ? [repricedRing] : []));
  });
  const { readAccount, readGuest, stage, claim } = await routes();
  const signedIn = await (await readAccount(request("account/cart", accountCookie()))).json();
  const preview = await (await readGuest(request("guest/cart/claim", guestCookie()))).json();
  const command = `${signedIn.claimKey}.${preview.revision}`;
  const staged = await stage(request("guest/cart/claim", guestCookie(), command));
  const bridge = staged.headers.get("set-cookie").split(";")[0];
  const response = await claim(request("account/cart/claim", `${accountCookie()}; ${bridge}`, command));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).moved, 1);
  assert.equal(calls.filter(({ method }) => method === "POST").length, 1);
});

test("a definitive guest claim conflict is preserved without treating it as an uncertain write", async (t) => {
  const calls = setup(t, ({ address, guest }) => address.endsWith("/claim-guest")
    ? Response.json({ message: "CART_ALREADY_CLAIMED: private Gateway text" }, { status: 409 })
    : payload(guest ? cart(guestId, [ring]) : cart(accountId, [])));
  const { readAccount, readGuest, stage, claim } = await routes();
  const signedIn = await (await readAccount(request("account/cart", accountCookie()))).json();
  const preview = await (await readGuest(request("guest/cart/claim", guestCookie()))).json();
  const command = `${signedIn.claimKey}.${preview.revision}`;
  const staged = await stage(request("guest/cart/claim", guestCookie(), command));
  const bridge = staged.headers.get("set-cookie").split(";")[0];
  const response = await claim(request("account/cart/claim", `${accountCookie()}; ${bridge}`, command));
  assert.equal(response.status, 409);
  const result = await response.json();
  assert.equal(result.code, "CART_ALREADY_CLAIMED");
  assert.doesNotMatch(result.error, /private Gateway text/);
  assert.equal(calls.filter(({ method }) => method === "POST").length, 1);
  assert.equal(calls.at(-1).address, `${backend}/cart/claim-guest`);
});

test("a changed guest configuration invalidates the review before the transfer call", async (t) => {
  let targetSize = ring.targetSize;
  const calls = setup(t, ({ guest }) => payload(guest ? cart(guestId, [{ ...ring, targetSize }]) : cart(accountId, [])));
  const { readAccount, readGuest, stage, claim } = await routes();
  const signedIn = await (await readAccount(request("account/cart", accountCookie()))).json();
  const preview = await (await readGuest(request("guest/cart/claim", guestCookie()))).json();
  const command = `${signedIn.claimKey}.${preview.revision}`;
  const staged = await stage(request("guest/cart/claim", guestCookie(), command));
  const bridge = staged.headers.get("set-cookie").split(";")[0];
  targetSize += 0.5;
  const response = await claim(request("account/cart/claim", `${accountCookie()}; ${bridge}`, command));
  assert.equal(response.status, 409);
  assert.equal(calls.some(({ method }) => method === "POST"), false);
});

test("substituting a different draft with identical configuration invalidates a guest transfer", async (t) => {
  let draftId = ring.draftId;
  const calls = setup(t, ({ guest }) => payload(guest ? cart(guestId, [{ ...ring, draftId }]) : cart(accountId, [])));
  const { readAccount, readGuest, stage, claim } = await routes();
  const signedIn = await (await readAccount(request("account/cart", accountCookie()))).json();
  const preview = await (await readGuest(request("guest/cart/claim", guestCookie()))).json();
  const command = `${signedIn.claimKey}.${preview.revision}`;
  const staged = await stage(request("guest/cart/claim", guestCookie(), command));
  const bridge = staged.headers.get("set-cookie").split(";")[0];
  draftId = remainingRing.draftId;
  const response = await claim(request("account/cart/claim", `${accountCookie()}; ${bridge}`, command));
  assert.equal(response.status, 409);
  assert.equal(calls.some(({ method }) => method === "POST"), false);
});
