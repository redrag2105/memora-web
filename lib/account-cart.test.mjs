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

function setup(t, upstream) {
  const values = { MEMORA_GUEST_CART: "true", MEMORA_ACCOUNT_API_BASE_URL: backend,
    MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex") };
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
    calls.push(call);
    return upstream(call);
  });
  return calls;
}

async function routes() {
  const { GET: readAccount, POST: reviewAccount } = await import("../app/api/account/cart/route.ts");
  const { GET: readGuest, POST: stage } = await import("../app/api/guest/cart/claim/route.ts");
  const { POST: claim } = await import("../app/api/account/cart/claim/route.ts");
  return { readAccount, reviewAccount, readGuest, stage, claim };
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

test("account checkout revalidates only the exact selected All-NONE drafts before displaying their total", async (t) => {
  const calls = setup(t, ({ method }) => method === "POST"
    ? payload({ isValid: true, totalEstimatedPrice: 12_000_000, currency: "VND" })
    : payload(cart(accountId, [plainRing, ring, secondPlainRing])));
  const { readAccount, reviewAccount } = await routes();
  const selected = await reviewSelection(readAccount);
  assert.deepEqual(selected.map(({ draftId }) => draftId), [plainRing.draftId, secondPlainRing.draftId]);
  assert.ok(selected.every(({ reviewKey }) => /^[a-f0-9]{64}$/.test(reviewKey)));
  const response = await reviewAccount(reviewRequest(selected, `${accountCookie()}; ${guestCookie()}`));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  assert.deepEqual(await response.json(), { isValid: true, totalEstimatedPrice: 12_000_000 });
  assert.deepEqual(calls.slice(1).map(({ address, method }) => [address, method]), [
    [`${backend}/cart`, "GET"], [`${backend}/cart/validate-checkout`, "POST"], [`${backend}/cart`, "GET"],
  ]);
  assert.ok(calls.every((call) => call.bearer === `Bearer ${bearer}` && call.guest === null));
  assert.deepEqual(JSON.parse(calls[2].body), { selectedDraftIds: [plainRing.draftId, secondPlainRing.draftId] });
});

test("account checkout rejects cross-origin, signed-out, oversized and duplicate selections before calling Commerce", async (t) => {
  const calls = setup(t, () => payload(cart(accountId, [plainRing])));
  const { reviewAccount } = await routes();
  const item = { draftId: plainRing.draftId, reviewKey: "a".repeat(64) };
  assert.equal((await reviewAccount(reviewRequest([item], accountCookie(), "https://other.example"))).status, 403);
  assert.equal((await reviewAccount(reviewRequest([item], guestCookie()))).status, 401);
  for (const selected of [[], [item, item], [item, { ...item, draftId: id(10) }, { ...item, draftId: id(11) }],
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
  assert.deepEqual(view.cart.items[0], { draftId: ring.draftId, templateName: "Roseraie", materialName: "Rose Gold 18K",
    targetSize: 13, estimatedPrice: 5_000_000, personalizationPackage: "FINGERPRINT", memoryEnabled: true,
    hasMaintenance: true, gemstoneCount: 1 });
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

test("an account cart works independently of guest cart, and unsigned guest preview requires no upstream cart", async (t) => {
  const calls = setup(t, () => payload(cart(accountId, [])));
  const { readAccount, readGuest } = await routes();
  const anonymous = await readGuest(request("guest/cart/claim"));
  assert.deepEqual(await anonymous.json(), { items: [] });
  assert.equal(calls.length, 0);
  process.env.MEMORA_GUEST_CART = "false";
  const response = await readAccount(request("account/cart", accountCookie()));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { cart: { items: [], totalEstimatedPrice: 0 } });
  assert.equal((await readGuest(request("guest/cart/claim", guestCookie()))).status, 404);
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
