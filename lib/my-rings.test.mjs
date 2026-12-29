import test from "node:test";
import assert from "node:assert/strict";
import { accountDestination } from "./account-destination.ts";
import { ringReelPage, ringServiceAction, readOwnedRingCollection, readOwnedRingDetail, selectOwnedRing, warrantyLabel } from "./my-rings.ts";

const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const accountId = "jewelry-test-account";
const purchase = {
  kind: "purchase", completed: true, fullySettled: true, wholeOrderHandedOver: true,
  ringHandedOver: true, receivedAt: "2026-12-28T07:30:00Z",
};
const ring = (n = 1, overrides = {}) => ({
  physicalId: id(n), lineageId: id(100 + n), currentVersionId: id(200 + n), displaySerial: `TEST-${n}`,
  name: "Nhẫn Dấu Ấn", serialState: "active", disposition: "held", collectionAccess: true, acquisition: purchase,
  care: { access: "granted", warranty: { status: "expired", until: "2026-12-28" } }, ...overrides,
});
const inventory = (...rings) => ({ accountId, complete: true, rings });

test("only fully settled and fully handed-over authorized purchase rings appear", () => {
  const candidates = [
    ring(1), ring(2, { acquisition: { ...purchase, completed: false } }),
    ring(3, { acquisition: { ...purchase, fullySettled: false } }),
    ring(4, { acquisition: { ...purchase, wholeOrderHandedOver: false } }),
    ring(5, { acquisition: { ...purchase, ringHandedOver: false } }),
    ring(6, { acquisition: { ...purchase, receivedAt: undefined } }),
    ring(7, { collectionAccess: false }),
  ];
  assert.deepEqual(readOwnedRingCollection(inventory(...candidates), accountId)?.rings.map((record) => record.physicalId), [id(1)]);
});

test("replacements need an active serial and retained or returned records stay out of the collection", () => {
  const lineageId = id(501);
  const candidates = [ring(1, { lineageId, serialState: "retired" }), ring(2, { lineageId, serialState: "reserved" }),
    ring(3, { lineageId, disposition: "in-service" }), ring(4, { disposition: "retained" }), ring(5, { disposition: "returned" })];
  assert.deepEqual(readOwnedRingCollection(inventory(...candidates), accountId)?.rings.map((record) => record.physicalId), [id(3)]);
  assert.equal(readOwnedRingDetail({ accountId, ring: candidates[0] }, accountId, id(1)), undefined);
  assert.equal(readOwnedRingCollection(inventory(ring(1, { lineageId }), ring(3, { lineageId })), accountId), undefined);
});

test("same-name physical rings survive selection and sort in stable order", () => {
  const { rings: records } = readOwnedRingCollection(inventory(ring(2), ring(1), ring(3, { care: { access: "suspended" } })), accountId);
  assert.deepEqual(records.map((record) => record.physicalId), [id(1), id(2), id(3)]);
  assert.equal(selectOwnedRing(records, id(2)).displaySerial, "TEST-2");
  assert.equal(selectOwnedRing(records, id(4)).displaySerial, "TEST-1");
  assert.equal(warrantyLabel(records[0].care.warranty), "Warranty expired");
  assert.equal(warrantyLabel(), "Coverage unavailable");
  assert.equal(records[2].care.access, "suspended");
});

test("duplicate identity or conflicting physical serial makes inventory unavailable", () => {
  assert.equal(readOwnedRingCollection(inventory(ring(), ring()), accountId), undefined);
  assert.equal(readOwnedRingCollection(inventory(ring(), ring(2, { displaySerial: "test-1" })), accountId), undefined);
});

test("verified gift access discloses no purchase link and does not imply a Memory grant", () => {
  const authorizedGift = ring(1, { acquisition: { kind: "gift", verifiedCareGrant: true },
    purchase: { orderId: id(550), ringItemId: id(551), orderNo: "PRIVATE-ORDER" }, posterUrl: "https://example.invalid/private" });
  const unverifiedGift = ring(2, { acquisition: { kind: "gift", verifiedCareGrant: false } });
  const { rings: [record] } = readOwnedRingCollection(inventory(authorizedGift, unverifiedGift), accountId);
  assert.equal(record.provenance, "gift");
  assert.equal(record.orderItemHref, undefined);
  assert.equal(record.memory, undefined);
  assert.equal(record.posterUrl, undefined);
  const independentGrant = { cardId: id(555), state: "locked", posterUrl: "https://example.invalid/private" };
  const entitled = readOwnedRingDetail({ accountId, ring: { ...authorizedGift, memory: independentGrant } }, accountId, id(1));
  assert.deepEqual(entitled.memory, { state: "locked", href: `/account/memory?card=${id(555)}` });
});

test("exact item and authorized history links use the canonical routes", () => {
  const source = ring(1, { purchase: { orderId: id(950), ringItemId: id(951), orderNo: "TEST-ORDER" },
    serviceHistory: [{ claimId: id(952), page: 4, status: "CLOSED" }] });
  const view = readOwnedRingDetail({ accountId, ring: source }, accountId, id(1));
  assert.equal(view.orderItemHref, `/orders?order=${id(950)}&ring=${id(951)}`);
  assert.equal("purchase" in view, false);
  assert.deepEqual(view.serviceHistory, [`/account/claims?claim=${id(952)}&page=4&status=CLOSED`]);
  assert.equal(readOwnedRingDetail({ accountId, ring: source }, accountId, id(2)), undefined);
  assert.equal(readOwnedRingDetail({ accountId, ring: source }, "another-account", id(1)), undefined);
});

test("a missing or invalid order locator leaves physical-ring details available without a link", () => {
  for (const purchase of [undefined, { orderId: id(950) }, { orderId: id(950), ringItemId: "invalid" }]) {
    const view = readOwnedRingDetail({ accountId, ring: ring(1, { purchase }) }, accountId, id(1));
    assert.equal(view.displaySerial, "TEST-1");
    assert.equal(view.orderItemHref, undefined);
  }
});

test("verified empty is distinct from malformed, incomplete and mismatched inventory", () => {
  assert.deepEqual(readOwnedRingCollection(inventory(), accountId)?.rings, []);
  assert.equal(readOwnedRingCollection({ ...inventory(), complete: false }, accountId), undefined);
  assert.equal(readOwnedRingCollection({ ...inventory(), accountId: "other" }, accountId), undefined);
  assert.equal(readOwnedRingCollection({ ...inventory(), rings: [ring(1, { displaySerial: "" })] }, accountId), undefined);
});

test("Theatre chooses the six-item page for an authorized selection and retains the final partial page", () => {
  const { rings } = readOwnedRingCollection(inventory(...Array.from({ length: 100 }, (_, index) => ring(index + 1))), accountId);
  const selected = selectOwnedRing(rings, id(100));
  const page = ringReelPage(rings, selected);
  assert.equal(page.pages, 17);
  assert.equal(page.page, 16);
  assert.equal(page.offset, 96);
  assert.deepEqual(page.items.map(item => item.physicalId), [97, 98, 99, 100].map(id));
});

test("Theatre prioritizes an explicit capability and uses only an authorized account-wide total", () => {
  const request = { claimId: id(70), page: 2, status: "NEED_MORE_INFO" };
  const care = { access: "granted", warranty: { status: "expired", until: "2026-12-28" } };
  const open = ring(1, { care: { ...care, request } });
  const urgent = ring(2, { care: { ...care, request: { ...request, summary: {
    state: "action-required", label: "More information needed", service: "Ring assessment", action: "provide-information",
  } } } });
  const data = readOwnedRingCollection(inventory(open, urgent), accountId);
  assert.equal(data.actionableRequestCount, undefined);
  assert.equal(readOwnedRingCollection({ ...inventory(open), actionableRequestCount: 9 }, accountId).actionableRequestCount, 9);
  assert.equal(ringServiceAction(data.rings[0]).urgent, false);
  assert.deepEqual(ringServiceAction(data.rings[1]), { ...ringServiceAction(data.rings[0]), urgent: true, summary: urgent.care.request.summary });
});

test("My Rings sign-in returns accept only canonical paths and selection IDs", () => {
  const path = "/account/rings";
  assert.equal(accountDestination(path), path);
  assert.equal(accountDestination(`${path}?selected=${id(1)}`), `${path}?selected=${id(1)}`);
  assert.equal(accountDestination(`${path}/${id(2)}`), `${path}/${id(2)}`);
  assert.equal(accountDestination(`/account/jewelry?selected=${id(1)}`), `${path}?selected=${id(1)}`);
  assert.equal(accountDestination(`/account/jewelry/${id(2)}`), `${path}/${id(2)}`);
  assert.equal(accountDestination("/account/jewelry?view=guest"), undefined);
  for (const other of [`${path}?selected=SERIAL-1`, `${path}?view=guest`, `${path}?selected=${id(1)}&selected=${id(2)}`,
    `${path}/invalid`, `${path}/${id(2)}?next=//invalid.test`, `${path}/${id(2)}#care`]) {
    assert.equal(accountDestination(other), undefined);
  }
});
