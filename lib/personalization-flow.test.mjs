import assert from "node:assert/strict";
import test from "node:test";
import {
  canDesignRing,
  createPersonalizationNotice,
  hasSourceConsent,
  normalizeOrderSource,
  personalizationStatus,
  withReadyOrderSource,
  withSourceConsent,
  withSubmittedRingDesign,
} from "./prototype/personalization-flow.ts";

const transform = { orbit: 0.15, rotate: 0, scale: 1 };
const rings = ["a", "b"].map((id) => ({ id, transform, personalizationConfirmed: false }));
const source = (id, type, ringItemIds) => ({ id, type, ringItemIds, status: "pending" });

test("an uploaded SoundWave can be designed and submitted while a sibling waits for store capture", () => {
  let order = { status: "collecting-sources", items: rings, sources: [source("fp", "fingerprint", ["a"]), source("sw", "soundwave", ["b"])] };
  assert.equal(withReadyOrderSource(order, "fp", "soundwave"), order);
  assert.equal(withSubmittedRingDesign(order, "b", transform), order);
  order = withReadyOrderSource(order, "sw", "soundwave");
  assert.equal(order.status, "collecting-sources");
  assert.deepEqual(order.items.map((item) => canDesignRing(order, item)), [false, true]);
  order = withSubmittedRingDesign(order, "b", { ...transform, rotate: 12 });
  assert.equal(order.status, "collecting-sources");
  order = withReadyOrderSource(order, "fp", "fingerprint");
  assert.equal(order.status, "personalization-ready");
  assert.deepEqual(order.items.map((item) => canDesignRing(order, item)), [true, false]);
  assert.equal(order.items[1].transform.rotate, 12);
  const finished = withSubmittedRingDesign(order, "a", transform);
  assert.equal(finished.status, "waiting-acceptance");
  assert.equal(withSubmittedRingDesign(finished, "a", transform), finished);
});

for (const type of ["soundwave", "fingerprint"]) {
  test(`${type} shared source unlocks both designs while keeping submissions independent`, () => {
    const order = { status: "collecting-sources", items: rings, sources: [source("shared", type, ["a", "b"])] };
    const ready = withReadyOrderSource(order, "shared", type);
    assert.equal(ready.status, "personalization-ready");
    assert.deepEqual(ready.items.map((item) => canDesignRing(ready, item)), [true, true]);
    const submitted = withSubmittedRingDesign(ready, "a", transform);
    assert.equal(submitted.status, "personalization-ready");
    assert.deepEqual(submitted.items.map((item) => canDesignRing(submitted, item)), [false, true]);
  });
}

test("separate SoundWave uploads only unlock their own rings", () => {
  const order = { status: "collecting-sources", items: rings, sources: [source("sw-1", "soundwave", ["a"]), source("sw-2", "soundwave", ["b"])] };
  const ready = withReadyOrderSource(order, "sw-2", "soundwave");
  assert.deepEqual(ready.items.map((item) => canDesignRing(ready, item)), [false, true]);
});

test("older source-review orders keep their uploaded sources and advance to design", () => {
  const sources = [
    normalizeOrderSource({ ...source("fp", "fingerprint", ["a"]), status: "accepted" }),
    normalizeOrderSource({ ...source("sw", "soundwave", ["b"]), status: "submitted" }),
  ];
  assert.deepEqual(sources.map(({ status }) => status), ["ready", "ready"]);
  assert.equal(personalizationStatus({ items: rings, sources }), "personalization-ready");
  assert.equal(normalizeOrderSource({ ...source("sw", "soundwave", ["b"]), status: undefined }).status, "pending");
});

const at = "2026-12-01T03:00:00.000Z";
const after = "2026-12-01T03:01:00.000Z";
const notice = () => createPersonalizationNotice(true, at);

test("checkout notice evidence needs an acknowledgement and timestamp", () => {
  assert.equal(createPersonalizationNotice(false, at), null);
  assert.equal(createPersonalizationNotice(true, "invalid"), null);
  assert.deepEqual(notice(), { policyVersion: "mf01-personalization-local-v1", actor: "guest", acknowledgedAt: at });
});

test("consent requires paid P1, matches the exact source scope and can be declined", () => {
  const order = {
    status: "collecting-sources", items: rings, depositPaid: 300,
    sources: [source("fp", "fingerprint", ["a"]), source("sw", "soundwave", ["b"])],
    personalizationNotice: notice(),
  };
  const unpaid = { ...order, depositPaid: 0 };
  assert.equal(withSourceConsent(unpaid, "fp", "granted", after), unpaid);
  assert.equal(withSourceConsent(order, "fp", "granted", "2026-11-30T03:00:00.000Z"), order);
  assert.equal(withReadyOrderSource(order, "fp", "fingerprint"), order);
  const declined = withSourceConsent(order, "fp", "declined", after);
  assert.equal(declined.sources[0].consent.decision, "declined");
  assert.equal(withReadyOrderSource(declined, "fp", "fingerprint"), declined);
  assert.equal(declined.depositPaid, 300);
  const granted = withSourceConsent(declined, "fp", "granted", after);
  assert.equal(hasSourceConsent(granted, granted.sources[0]), true);
  assert.equal(hasSourceConsent(granted, granted.sources[1]), false);
  assert.equal(hasSourceConsent(granted, { ...granted.sources[0], ringItemIds: ["a", "b"] }), false);
  assert.equal(hasSourceConsent(granted, { ...granted.sources[0], type: "soundwave" }), false);
  assert.equal(canDesignRing(granted, rings[0]), false);
  const captured = withReadyOrderSource(granted, "fp", "fingerprint");
  assert.equal(canDesignRing(captured, rings[0]), true);
  assert.equal(withSourceConsent(captured, "fp", "declined", after), captured);
});

test("shared SoundWave requires a valid three-second selection for each applicable ring", () => {
  const order = {
    status: "collecting-sources", items: rings.map((ring) => ({ ...ring, personalization: "SoundWave" })), depositPaid: 300,
    sources: [source("sw", "soundwave", ["a", "b"])], personalizationNotice: notice(),
  };
  const ready = (current, durationMs, startMsByRing) =>
    withReadyOrderSource(current, "sw", "soundwave", { durationMs, startMsByRing });
  assert.equal(ready(order, 6000, { a: 0, b: 3000 }), order);
  const granted = withSourceConsent(order, "sw", "granted", after);
  assert.deepEqual(granted.sources[0].consent.ringItemIds, ["a", "b"]);
  assert.equal(withReadyOrderSource(granted, "sw", "soundwave"), granted);
  assert.equal(ready(granted, 2999, { a: 0, b: 0 }), granted);
  assert.equal(ready(granted, 6000, { a: 0 }), granted);
  assert.equal(ready(granted, 6000, { a: 0, b: 0, c: 0 }), granted);
  assert.equal(ready(granted, 6000, { a: 0, b: 3001 }), granted);
  assert.equal(ready(granted, 6000, { a: -1, b: 0 }), granted);
  assert.equal(ready(granted, 6000, { a: 0, b: 2.5 }), granted);
  const uploaded = ready(granted, 6000, { a: 0, b: 3000 });
  assert.equal(uploaded.status, "personalization-ready");
  assert.deepEqual(uploaded.sources[0].soundWave.startMsByRing, { a: 0, b: 3000 });
  const submitted = withSubmittedRingDesign(uploaded, "b", { orbit: 0, scale: 2, rotate: 90 });
  assert.deepEqual(submitted.items[1].transform, transform);
});
