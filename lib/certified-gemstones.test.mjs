import assert from "node:assert/strict";
import test from "node:test";
import { buildCartSyncToken, parseCartSyncToken } from "./prototype/cart-sync.ts";
import {
  certifiedGemstones, certifiedSelections, activeCertifiedStoneIds, createCertifiedHold, reserveCertifiedStones,
  certifiedTermsMatch,
} from "./prototype/certified-gemstones.ts";

const now = Date.parse("2026-12-02T03:00:00Z");
const minute = 60_000;
const day = 24 * 60 * minute;
const [first, second] = certifiedGemstones;
const config = (unit, productId = "model") => ({ id: unit === first ? "r1" : "r2", design: { productId, gemstone: unit.id } });
const catalog = (id) => id === "model" ? certifiedGemstones : [];
const selection = () => certifiedSelections([config(first), config(second)], catalog);
const order = (id, certifiedReservation, plain) => ({ id, certifiedReservation, plain });

test("a quote binds each exact unit and price to its ring", () => {
  const stones = selection();
  assert.equal(certifiedTermsMatch(stones, [...stones].reverse()), true);
  assert.equal(certifiedTermsMatch(stones, undefined), false);
  assert.equal(certifiedTermsMatch(stones, [{ ...stones[0], price: 1 }, stones[1]]), false);
  assert.equal(certifiedTermsMatch(stones, [{ ...stones[0], ringId: "r2" }, { ...stones[1], ringId: "r1" }]), false);
  assert.equal(certifiedTermsMatch(undefined, undefined), true);
});

test("the selected unit carries its certificate and price, with template compatibility and no duplicate units", () => {
  const stones = selection();
  assert.deepEqual(stones[0], { ringId: "r1", stoneId: first.id, certificate: first.certificationCode, price: first.price });
  assert.throws(() => certifiedSelections([config(first), { ...config(first), id: "r2" }], catalog), /different certified/);
  assert.throws(() => certifiedSelections([config(first, "unsupported")], catalog), /compatible/);
  assert.deepEqual(certifiedSelections([{ id: "r1", design: { gemstone: "diamond", productId: "model" } }], catalog), []);
});

test("checkout holds distinct stones together for 15 minutes and rejects the whole selection on a conflict", () => {
  const [one, two] = selection();
  const hold = createCertifiedHold([one], [], "A", now);
  assert.equal(hold.state, "held");
  assert.equal(hold.expiresAt, now + 15 * minute);
  assert.throws(() => createCertifiedHold([one, two], [order("A", hold)], "B", now + minute), /no longer available/);
  assert.deepEqual([...activeCertifiedStoneIds([order("A", hold)], now + minute)], [one.stoneId]);
  const next = createCertifiedHold([one, two], [order("A", hold)], "B", now + 15 * minute);
  assert.deepEqual(next.stones, [one, two]);
});

test("P1 or a valid All-NONE confirmation can reserve only the same units, including after a successful recheck", () => {
  const stones = selection();
  const hold = createCertifiedHold(stones, [], "A", now);
  const paid = reserveCertifiedStones(hold, [], "A", now + minute);
  assert.equal(paid.state, "reserved");
  assert.equal(paid.expiresAt, now + minute + 7 * day);
  const repaired = reserveCertifiedStones(hold, [], "A", now + 16 * minute);
  assert.deepEqual(repaired.stones, stones);
  const competing = createCertifiedHold([stones[1]], [], "B", now + 16 * minute);
  assert.throws(() => reserveCertifiedStones(hold, [order("B", competing)], "A", now + 17 * minute), /no longer available/);
  assert.equal(reserveCertifiedStones(paid, [order("A", paid)], "A", now + 2 * minute), paid);
});

test("certified inventory protects locked orders past expiry and only releases cancelled unused selections", () => {
  const stones = selection();
  const active = reserveCertifiedStones(createCertifiedHold(stones, [], "A", now), [], "A", now);
  const productionLock = { quoteId: "quote", at: new Date(now).toISOString() };
  assert.equal(activeCertifiedStoneIds([order("A", active)], now + 8 * day).size, 0);
  assert.equal(activeCertifiedStoneIds([order("A", active, { productionLock })], now + 8 * day).size, 2);
  assert.deepEqual([...activeCertifiedStoneIds([order("A", undefined, {
    productionLock: { ...productionLock, certifiedStones: [stones[0]] },
  })], now + 8 * day)], [stones[0].stoneId]);
  const freeCancel = { decision: { result: "approved", stage: "before-lock" }, closure: { at: productionLock.at } };
  assert.equal(activeCertifiedStoneIds([order("A", active, { cancellations: [freeCancel] })], now + minute).size, 0);
  const closed = { decision: { result: "approved", stage: "authorized" }, closure: { at: productionLock.at } };
  assert.equal(activeCertifiedStoneIds([order("A", active, { productionLock, cancellations: [closed] })], now + minute).size, 0);
  assert.equal(activeCertifiedStoneIds([order("A", active, { productionLock, productionStartedAt: productionLock.at, cancellations: [closed] })], now + 8 * day).size, 2);
});

test("cart QR carries the unit ID and rejects forged certified IDs", () => {
  const item = { id: "c1", selectionId: "s1", ringItemId: "r1", productId: "model",
    design: { ...config(first).design, metal: "white-gold", size: "7", package: "none", placement: "outer",
      transform: { orbit: 0, scale: 1, rotate: 0 } }, addedAt: new Date(now).toISOString() };
  assert.deepEqual(parseCartSyncToken(buildCartSyncToken([item])), [item]);
  const invalid = { ...item, design: { ...item.design, gemstone: "certified-forged" } };
  assert.throws(() => parseCartSyncToken(buildCartSyncToken([invalid])), /invalid or incomplete/);
});
