import assert from "node:assert/strict";
import { test } from "node:test";
import { guestClaimsReturn, ringFolioReturn } from "./orders/order-return.ts";
import { currentRingVersion } from "./orders/ring-review-context.ts";

const order = "24010000-6040-4020-8000-000000000001";
const ring = "24010000-6040-4020-8000-000000000002";
const claim = "24010000-6040-4020-8000-000000000003";

test("guest verification restores only a canonical guest Claims destination", () => {
  const intended = `/account/claims?view=guest&claim=${claim}&page=3&status=NEED_MORE_INFO`;
  assert.equal(guestClaimsReturn(intended), `/account/claims?view=guest&page=3&claim=${claim}&status=NEED_MORE_INFO`);
  for (const invalid of [
    "https://memora.invalid/account/claims?view=guest", "//example.com/account/claims?view=guest",
    "/account/claims?view=guest&view=account", "/account/claims?view=account", "/account/claims?view=guest#redirect",
    "/account/claims?view=guest&return=%2Forders", "/account/claims?view=guest&claim=bad", "/orders?view=guest",
  ]) assert.equal(guestClaimsReturn(invalid), undefined);
});

test("Fingerprint returns to the same account ring with its gallery filters and page", () => {
  const fallback = `/orders?order=${order}&ring=${ring}`;
  const source = `${fallback}&page=4&q=ord-24&tab=progress&sort=oldest&dates=custom&from=2026-11-10&to=2026-12-10`;
  const restored = new URL(ringFolioReturn(source, order, ring), "https://memora.invalid");
  assert.equal(ringFolioReturn(source.replace("/orders", "/order-status"), order, ring), restored.pathname + restored.search);
  assert.deepEqual(Object.fromEntries(restored.searchParams), Object.fromEntries(new URL(source, restored.origin).searchParams));
  for (const invalid of [source.replace(ring, claim), `${source}&view=guest`, `${source}&task=quote`, `//example.com${source}`]) {
    assert.equal(ringFolioReturn(invalid, order, ring), fallback);
  }
});

test("ring read-back requires the same order and ring and exactly one current version", () => {
  const version = { id: claim, isCurrent: true, draft: { revision: "previous" } };
  const history = { order: { id: order }, ring: { id: ring }, versions: [version] };
  assert.equal(currentRingVersion(history, order, ring), version);
  const current = { ...version, draft: { revision: "new" } };
  assert.equal(currentRingVersion({ ...history, versions: [current] }, order, ring), current);
  assert.equal(currentRingVersion({ ...history, versions: [version, current] }, order, ring), undefined);
  assert.equal(currentRingVersion(history, order, claim), undefined);
  assert.equal(currentRingVersion(history, claim, ring), undefined);
});
