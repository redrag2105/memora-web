import assert from "node:assert/strict";
import test from "node:test";
import { readFingerprintConstraints } from "./account-ring-constraints.ts";

const orderId = "e91c21b6-c88c-4938-a043-53a46280829e";
const ringId = "ac4040f1-e658-4ce8-a48e-432b67044eb2";
const otherRingId = "b96a3824-077b-4000-afba-9dc0afb13ba5";
const currentVersionId = "91601122-2009-4902-920d-702ae1ddded9";
const sourceId = "a81a9c55-003d-44e5-8b69-04c6f862d446";
const replacementId = "aa1a71ab-e7e2-4e54-92b9-c6e0fd17d639";
const consentId = "93f0f6ea-ef62-4b3f-b831-9008bf6156b7";
const acceptedAt = "2026-12-04T09:00:00.000+07:00";
const sourceAt = "2026-12-04T03:00:00.000Z";
const path = `/orders/${orderId}`;
const sourcePath = `${path}/personalization-sources`;
const consentPath = `${path}/consents`;
const placementPath = `${path}/items/${ringId}/placement`;
const ring = { id: ringId, currentVersionId, personalizationPackage: "FINGERPRINT" };
const source = {
  sourceId, sourceType: "FINGERPRINT", status: "READY", acceptedAt: sourceAt,
  ringItemIds: [ringId, otherRingId], bindingMode: "SHARED", rawKey: "private-image.png",
};
const consent = {
  consentId, orderId, consentType: "FINGERPRINT_PROCESSING", status: "ACCEPTED",
  acceptedAt, ringItemIds: [otherRingId, ringId], revokedAt: null, policyVersion: "private-policy",
};
const placement = {
  ringItemId: ringId, ringItemVersionId: currentVersionId, sourceId, personalizationPackage: "FINGERPRINT",
  placement: { sizeMm: 10, vectorAssetKey: "old-source.svg" },
  constraints: {
    sizeMinMm: 2, sizeMaxMm: 3.25, rotationMinDeg: -45, rotationMaxDeg: 45,
    defaultPlacement: { sizeMm: 2.75 }, constraintsHash: "private-hash",
  },
};
const envelope = (data) => ({ statusCode: 200, data });

function fixtures({
  target = ring, latest = async () => ring, placementResult = placement,
  sources = [[source], [source]], consents = [[consent], [consent]],
} = {}) {
  const calls = [];
  const read = async (url) => {
    calls.push(url);
    if (url === sourcePath) return envelope(sources.shift());
    if (url === consentPath) return envelope({ items: consents.shift() });
    if (url === placementPath) return envelope(placementResult);
    assert.fail(`Unexpected path ${url}`);
  };
  const readCurrentRing = async () => {
    calls.push(path);
    return latest();
  };
  return { calls, readLimits: () => readFingerprintConstraints({ orderId, ring: target, read, readCurrentRing }) };
}

test("projects only exact positive size and optional rotation bounds from the confirmed FP source", async () => {
  const setup = fixtures();
  assert.deepEqual(await setup.readLimits(), { sizeMm: { min: 2, max: 3.25 }, rotationDeg: { min: -45, max: 45 } });
  assert.deepEqual(setup.calls, [sourcePath, consentPath, placementPath, path, sourcePath, consentPath]);
  const noRotation = fixtures({ placementResult: { ...placement, constraints: { sizeMinMm: 3, sizeMaxMm: 3 } } });
  assert.deepEqual(await noRotation.readLimits(), { sizeMm: { min: 3, max: 3 } });
});

test("does not ask for placement without a single ready FP binding and active consent with the same scope", async () => {
  const checks = [
    fixtures({ sources: [[{ ...source, acceptedAt: null }]] }),
    fixtures({ sources: [[{ ...source, status: "PROCESSING" }]] }),
    fixtures({ sources: [[{ ...source, bindingMode: null }]] }),
    fixtures({ sources: [[source, { ...source, sourceId: replacementId }]] }),
    fixtures({ consents: [[{ ...consent, status: "REVOKED", revokedAt: sourceAt }]] }),
    fixtures({ consents: [[{ ...consent, orderId: replacementId }]] }),
    fixtures({ consents: [[{ ...consent, ringItemIds: [ringId] }]] }),
    fixtures({ consents: [[{ ...consent, acceptedAt: "2026-12-04T04:00:00.000Z" }]] }),
  ];
  for (const setup of checks) {
    assert.equal(await setup.readLimits(), null);
    assert.deepEqual(setup.calls, [sourcePath, consentPath]);
  }
  const sw = fixtures({ target: { ...ring, personalizationPackage: "SOUNDWAVE" } });
  assert.equal(await sw.readLimits(), null);
  assert.deepEqual(sw.calls, []);
});

test("rejects mismatched versions, replacement sources and revocations during the upstream read", async () => {
  for (const placementResult of [
    { ...placement, ringItemId: otherRingId }, { ...placement, ringItemVersionId: replacementId },
    { ...placement, sourceId: replacementId },
  ]) {
    const setup = fixtures({ placementResult });
    assert.equal(await setup.readLimits(), null);
    assert.deepEqual(setup.calls, [sourcePath, consentPath, placementPath]);
  }
  for (const setup of [
    fixtures({ sources: [[source], [{ ...source, sourceId: replacementId }]] }),
    fixtures({ consents: [[consent], [{ ...consent, status: "REVOKED", revokedAt: sourceAt }]] }),
    fixtures({ consents: [[consent], [{ ...consent, consentId: replacementId }]] }),
    fixtures({ latest: async () => ({ ...ring, currentVersionId: replacementId }) }),
    fixtures({ latest: async () => undefined }),
  ]) assert.equal(await setup.readLimits(), null);
});

test("surfaces expiry and malformed bounds as errors with no result", async () => {
  const expired = new Error("Unauthorized");
  await assert.rejects(fixtures({ latest: async () => { throw expired; } }).readLimits(), expired);
  for (const constraints of [
    { sizeMinMm: 0, sizeMaxMm: 3 },
    { sizeMinMm: 3, sizeMaxMm: 2 },
    { sizeMinMm: 2, sizeMaxMm: 3, rotationMinDeg: 5, rotationMaxDeg: -5 },
  ]) await assert.rejects(fixtures({ placementResult: { ...placement, constraints } }).readLimits());
});
