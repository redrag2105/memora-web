import assert from "node:assert/strict";
import test from "node:test";
import { readRingHistory } from "./account-orders.ts";
import { readPublishedOrderQuote } from "./account-order-quote.ts";
import { readGuestCartReview } from "./catalog/guest-cart.ts";
import { readAccountCartReview } from "./catalog/account-cart.ts";
import { GET, POST } from "../app/api/account/orders/design-review/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const orderId = "e91c21b6-c88c-4938-a043-53a46280829e";
const ringId = "ac4040f1-e658-4ce8-a48e-432b67044eb2";
const first = "986f32a9-9fd5-46e3-aa4d-9a83119f7127";
const second = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const stamp = "2026-12-09T09:00:00.000Z";
const envelope = (data) => ({ statusCode: 200, data });

test("version history retains a discarded V2 after restoring V1 and binds actions to the current version", () => {
  const ring = { id: ringId, itemNo: 1, versionNo: 1, currentVersionId: first, templateName: "Bar", personalizationPackage: "SOUNDWAVE" };
  const common = { templateName: "Bar", materialName: "Gold", targetSize: 12, personalizationPackage: "SOUNDWAVE", createdAt: stamp };
  const designEdit = { customerEditQuota: 1, customerEditUsed: 0, canOpenCustomerEdit: true, canOpenRequestedRevision: false,
    canDiscardDraft: false, canConfirm: true, locked: false };
  const payload = envelope({ orderId, ringItemId: ringId, versions: [
    { ...common, id: first, versionNo: 1, status: "MANAGER_APPROVED", revisionKind: "INITIAL" },
    { ...common, id: second, versionNo: 2, status: "DISCARDED", revisionKind: "CUSTOMER_EDIT", parentVersionId: first },
  ], designEdit });
  const result = readRingHistory(payload, orderId, ring);
  assert.equal(result.versions[0].status, "DISCARDED");
  assert.equal(result.versions[1].isCurrent, true);
  assert.equal(result.designEdit.canConfirm, true);
  assert.equal(readRingHistory(envelope({ ...payload.data, designEdit: { ...designEdit, openDraftVersionId: second, canDiscardDraft: true } }),
    orderId, ring).designEdit, undefined);
  payload.data.versions[1].status = "SUBMITTED";
  assert.throws(() => readRingHistory(payload, orderId, ring), /version history/i);
});

test("ring history projects a preview only from the verified version's own configuration", () => {
  const currentVariant = "7cf93298-fdc4-479d-acf0-7dbe5d89fced";
  const stone = "f28ae224-b434-412f-9ca5-987022990653";
  const ring = { id: ringId, itemNo: 1, versionNo: 2, currentVersionId: second, templateName: "Bar", templateCode: "BAR_001_SW",
    templateVariantId: currentVariant, personalizationPackage: "SOUNDWAVE" };
  const common = { templateName: "Bar", materialName: "Gold", targetSize: 12, personalizationPackage: "SOUNDWAVE", createdAt: stamp };
  const v1 = { ...common, id: first, versionNo: 1, status: "SUPERSEDED", gemstones: [] };
  const v2 = { ...common, id: second, versionNo: 2, status: "MANAGER_APPROVED",
    gemstones: [{ slotNumber: 1, gemstoneOptionId: stone, optionName: "Round diamond" }] };
  const history = (versions) => readRingHistory(envelope({ orderId, ringItemId: ringId, versions }), orderId, ring).versions;
  const [current, previous] = history([v1, v2]);
  assert.deepEqual(current.preview, { templateCode: "BAR_001_SW", variantId: currentVariant, stones: [{ slotNumber: 1, optionId: stone, certified: false }] });
  assert.equal(previous.preview, undefined);
  assert.equal(history([v1, { ...v2, gemstones: undefined }])[0].preview, undefined);
});

test("a published quote includes the gemstone option and certificate with its exact ring", () => {
  const quote = { id: first, quoteNo: "Q-1", quoteType: "FINAL", versionNo: 1, status: "ISSUED", currency: "VND",
    createdAt: stamp, subtotalAmount: 10, adjustmentAmount: 0, deliveryAmount: 0, totalAmount: 10 };
  const gemstone = { slotNumber: 1, slotNumbers: [], gemstoneOptionId: second, optionName: "Round diamond", certificateNumber: "GIA-123" };
  const detail = readPublishedOrderQuote(envelope({ ...quote, orderId, items: [
    { componentType: "GEMSTONE", ringItemId: ringId, quantity: 1, lineAmount: 10, gemstone },
  ] }), quote, [{ id: ringId, itemNo: 2 }], orderId);
  assert.deepEqual(detail.lines[0].gemstone, gemstone);
  assert.equal(detail.lines[0].ringNumber, 2);
});

test("guest and account checkout carry an out-of-stock issue without exposing an unverified total or ticket", () => {
  const payload = envelope({ isValid: false, totalEstimatedPrice: 100, currency: "VND", issues: [
    { draftId: first, code: "OUT_OF_STOCK", message: "OUT_OF_STOCK:{private}" },
  ] });
  for (const read of [readGuestCartReview, readAccountCartReview]) {
    assert.deepEqual(JSON.parse(JSON.stringify(read(payload, [{ draftId: first, estimatedPrice: 100 }]))), {
      isValid: false, issues: [{ draftId: first, code: "OUT_OF_STOCK" }],
    });
  }
});

test("owner reviews the exact SVG, opens and discards a revision, and submits then confirms the restored ring", async (t) => {
  const origin = "https://customer.example.test";
  const baseUrl = "https://gateway.example.test/api/v1";
  const secret = Buffer.alloc(32, 42);
  const env = { MEMORA_ACCOUNT_ORIGIN: origin, MEMORA_ACCOUNT_API_BASE_URL: baseUrl,
    MEMORA_ACCOUNT_SESSION_SECRET: secret.toString("hex") };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const expiry = Date.now() + 60_000;
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({ accessToken: "fixture", accessExpiresAt: expiry,
    expiresAt: expiry, cookies: [{ name: "refresh", value: "fixture", path: "/api/v1/auth", httpOnly: true }] }, secret)}`;
  const orderPath = `/orders/${orderId}`;
  const ringPath = `${orderPath}/items/${ringId}`;
  const sourceId = "fa3be0fb-e9e9-4eb9-b79a-486ff19b96df";
  const sourcePath = `/personalization-sources/${sourceId}/wavecode`;
  const waveform = { status: "READY", durationMs: 9000, segmentStartMs: 1000, segmentDurationMs: 3000,
    currentStyle: "CLASSIC", styles: [{ code: "CLASSIC", generated: true }] };
  const placementHash = "a".repeat(64);
  const svgUrl = "https://storage.memora.style/memora-personalization/personalization/engraving.svg?X-Amz-Signature=fixture";
  let current = first;
  let firstStatus = "SUBMITTED";
  let secondStatus;
  let previewUrl = svgUrl;
  let previewHash = placementHash;
  let owner = true;
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = url.slice(baseUrl.length);
    assert.equal(new Headers(init.headers).get("Authorization"), "Bearer fixture");
    assert.equal(init.cache, "no-store");
    const reply = (data) => Response.json(envelope(data));
    const transition = (ringItemVersionId, status, extras = {}) => reply({ ringItemId: ringId, ringItemVersionId, status, ...extras });
    const currentStatus = current === first ? firstStatus : secondStatus;
    const versionNo = current === first ? 1 : 2;
    if (path === orderPath) return owner ? reply({ id: orderId, orderNo: "ORD-TEST", status: "DESIGN_IN_PROGRESS",
      createdAt: stamp, updatedAt: stamp, items: [{ id: ringId, itemNo: 1, templateName: "Bar",
        versionNo, currentVersionId: current, personalizationPackage: "SOUNDWAVE" }] }) : new Response(null, { status: 404 });
    if (path === `${ringPath}/versions`) {
      const common = { templateName: "Bar", materialName: "Gold", targetSize: 12, personalizationPackage: "SOUNDWAVE", createdAt: stamp };
      return reply({ orderId, ringItemId: ringId, versions: [
        { ...common, id: first, versionNo: 1, status: firstStatus },
        ...(secondStatus ? [{ ...common, id: second, versionNo: 2, status: secondStatus, parentVersionId: first }] : []),
      ], designEdit: { customerEditQuota: 1, customerEditUsed: 0, canOpenCustomerEdit: currentStatus === "SUBMITTED",
        canOpenRequestedRevision: false, canDiscardDraft: current === second, canConfirm: firstStatus === "MANAGER_APPROVED", locked: false,
        ...(["DRAFT", "READY_FOR_REVIEW"].includes(currentStatus) && { openDraftVersionId: current }) } });
    }
    if (path === `${orderPath}/personalization-sources`) return reply([{ sourceId, sourceType: "SOUNDWAVE",
      status: "READY", acceptedAt: stamp, ringItemIds: [ringId], bindingMode: "SEPARATE" }]);
    if (path === `${orderPath}/consents`) return reply({ items: [{ consentId: orderId, orderId, consentType: "SOUNDWAVE_PROCESSING",
      status: "ACCEPTED", acceptedAt: stamp, revokedAt: null, ringItemIds: [ringId] }] });
    if (path === sourcePath) return reply({ ...waveform, acceptedStyle: null });
    if (path === `${ringPath}/placement`) return transition(current, undefined, { versionStatus: currentStatus, sourceId,
      placement: { placementHash, segmentStartMs: 1000, waveStyle: "CLASSIC" },
      preview: { svgUrl: previewUrl, expiresInSeconds: 300, ringItemVersionId: current, placementHash: previewHash } });
    const body = init.body && JSON.parse(init.body);
    if (path === sourcePath + "/accept") {
      writes.push(["source/accept", init.method, body]);
      return reply({ ...waveform, acceptedStyle: "CLASSIC" });
    }
    writes.push([path.slice(ringPath.length), init.method, body]);
    if (path === `${ringPath}/versions/draft`) {
      firstStatus = "WITHDRAWN";
      secondStatus = "DRAFT";
      current = second;
      return transition(second, "DRAFT", { parentVersionId: first });
    }
    if (path === `${ringPath}/versions/draft?expectedDraftVersionId=${second}`) {
      current = first;
      firstStatus = "SUBMITTED";
      secondStatus = "DISCARDED";
      return transition(second, "DISCARDED", { parentVersionId: first });
    }
    if (path === `${ringPath}/customer-approvals`) {
      firstStatus = "READY_FOR_REVIEW";
      return transition(first, firstStatus);
    }
    if (path === `${ringPath}/submit-review`) {
      firstStatus = "SUBMITTED";
      return transition(first, firstStatus);
    }
    assert.equal(path, `${ringPath}/design-confirmation`);
    return transition(first, undefined, { confirmedAt: stamp });
  });
  const endpoint = origin + "/api/account/orders/design-review";
  const selection = { order: orderId, ring: ringId, version: first };
  const get = () => GET(new Request(`${endpoint}?${new URLSearchParams(selection)}`, { headers: { Cookie: cookie } }));
  const post = (action, body = {}, from = origin) => POST(new Request(endpoint, { method: "POST",
    headers: { Origin: from, Cookie: cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ ...selection, action, ...body }),
  }));
  assert.equal((await post("open", {}, "https://other.example.test")).status, 403);
  owner = false;
  assert.equal((await post("open")).status, 404);
  owner = true;
  assert.deepEqual(await (await post("open")).json(), { version: second });
  assert.equal((await post("discard")).status, 409);
  assert.deepEqual(await (await post("discard", { version: second })).json(), { version: first });
  firstStatus = "DRAFT";
  previewUrl = "https://other.example.test/image.svg?X-Amz-Signature=value";
  assert.deepEqual(await (await get()).json(), {});
  previewUrl = svgUrl;
  previewHash = "b".repeat(64);
  assert.deepEqual(await (await get()).json(), {});
  previewHash = placementHash;
  const preview = await get();
  assert.equal(preview.headers.get("Cache-Control"), "private, no-store");
  assert.equal((await preview.json()).preview.svgUrl, svgUrl);
  assert.equal((await post("submit", { placementHash: "b".repeat(64) })).status, 409);
  assert.deepEqual(await (await post("submit", { placementHash })).json(), { version: first });
  firstStatus = "MANAGER_APPROVED";
  assert.deepEqual(await (await post("confirm", { placementHash })).json(), { version: first });
  assert.deepEqual(writes, [
    ["/versions/draft", "POST", { expectedVersionId: first }],
    [`/versions/draft?expectedDraftVersionId=${second}`, "DELETE", undefined],
    ["source/accept", "POST", { style: "CLASSIC" }],
    ["/customer-approvals", "POST", { ringItemVersionId: first, placementHash }],
    ["/submit-review", "POST", { ringItemVersionId: first, expectedPlacementHash: placementHash }],
    ["/design-confirmation", "POST", { expectedVersionId: first }],
  ]);
});
