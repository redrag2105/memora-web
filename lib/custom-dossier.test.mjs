import assert from "node:assert/strict";
import { test } from "node:test";
import { canReviewCustomQuote, canUseCustomCheckout, customDossierReadiness, customQuoteSchema, customRequestInputSchema, sameCustomHead,
  verifiedCustomDeposit } from "./catalog/custom-dossier.ts";
import { dossierFixtureAccept, dossierFixtureAssessment, dossierFixtureOrder, dossierFixturePayment,
  dossierFixtureQuote, dossierFixtureRequest } from "./catalog/custom-dossier-fixture.ts";

const key = "29edbbf0-1eca-4b94-b36a-dd638456f631";
const second = "8f5bc338-e168-45db-81a5-3b8c66bd60ca";
const now = 1_900_000_000_000;

test("both Custom origins converge on an exact request and require immutable preset provenance", () => {
  for (const origin of ["CREATE_FROM_SCRATCH", "FROM_PRESET"]) {
    const request = dossierFixtureRequest(origin, key, now);
    assert.equal(request.design.origin.kind, origin);
    assert.equal(customRequestInputSchema.safeParse(request.design).success, true);
    assert.deepEqual(dossierFixtureRequest(origin, key, now), request);
    const revision = dossierFixtureRequest(origin, second, now + 10, 2, request.binding.requestId);
    assert.equal(revision.binding.requestId, request.binding.requestId);
    assert.equal(sameCustomHead(request.binding, revision.binding), false);
  }
  const preset = dossierFixtureRequest("FROM_PRESET", key, now).design;
  assert.equal(customRequestInputSchema.safeParse({ ...preset, origin: { ...preset.origin, explicitConversion: false } }).success, false);
  assert.equal(customRequestInputSchema.safeParse({ ...preset, origin: { ...preset.origin, referenceArtwork: [] } }).success, false);
});

test("assessment, renewal, exact acceptance and checkout reject stale, expired and mismatched revisions", () => {
  const request = dossierFixtureRequest("CREATE_FROM_SCRATCH", key, now);
  const assessment = dossierFixtureAssessment(request, true);
  const quote = dossierFixtureQuote(assessment, 1, now + 10);
  assert.equal(dossierFixtureQuote(dossierFixtureAssessment(request, false), 1, now + 10), undefined);
  assert.equal(canReviewCustomQuote(request, assessment, quote, now + 20), true);
  assert.equal(canReviewCustomQuote(request, assessment, quote, quote.expiresAt), false);
  assert.equal(canReviewCustomQuote(request, { ...assessment, version: "old" }, quote, now + 20), false);
  assert.equal(canReviewCustomQuote(request, assessment, { ...quote, state: "superseded" }, now + 20), false);
  for (const binding of [{ ...quote.binding, ownerScope: "other-owner" }, { ...quote.binding, configurationRevision: "older-head" },
    { ...quote.binding, revision: { ...quote.binding.revision, assetId: "unmatched-asset" } }]) {
    assert.equal(canReviewCustomQuote(request, assessment, { ...quote, binding }, now + 20), false);
  }
  const renewed = dossierFixtureQuote(assessment, 2, quote.expiresAt + 1);
  const accepted = dossierFixtureAccept(request, assessment, renewed, key, renewed.issuedAt + 1);
  assert.deepEqual(dossierFixtureAccept(request, assessment, renewed, key, renewed.issuedAt + 1), accepted);
  assert.equal(canUseCustomCheckout(renewed, accepted.acceptance, accepted.entitlement, renewed.issuedAt + 2), true);
  assert.equal(canUseCustomCheckout(quote, accepted.acceptance, accepted.entitlement, renewed.issuedAt + 2), false);
  assert.equal(canUseCustomCheckout(renewed, accepted.acceptance, { ...accepted.entitlement, policyVersion: "old-policy" }, renewed.issuedAt + 2), false);
  assert.equal(customQuoteSchema.safeParse({ ...quote, netMerchandise: quote.netMerchandise - quote.discount }).success, false);
});

test("fixture deposit rounds once on net merchandise, excludes shipping, and waits for the matching receipt", () => {
  for (const origin of ["CREATE_FROM_SCRATCH", "FROM_PRESET"]) {
    const request = dossierFixtureRequest(origin, key, now);
    const assessment = dossierFixtureAssessment(request, true);
    const quote = dossierFixtureQuote(assessment, 1, now + 10);
    const accepted = dossierFixtureAccept(request, assessment, quote, key, now + 20);
    const home = dossierFixtureOrder(quote, accepted, "delivery", request.design.configuration.services, second, now + 20);
    const store = dossierFixtureOrder(quote, accepted, "pickup", request.design.configuration.services, second, now + 20);
    assert.deepEqual(home.outstandingServices, origin === "FROM_PRESET" ? ["FINGERPRINT"] : []);
    assert.equal(home.sourceRefs.length, origin === "FROM_PRESET" ? 0 : 1);
    assert.equal(home.blank.kind, origin === "FROM_PRESET" ? "EXISTING_STOCK" : "NEW_BLANK");
    assert.equal(home.deposit, 3_700_001);
    assert.equal(store.deposit, home.deposit);
    assert.equal(home.remainingBalance, store.remainingBalance + 35_000);
    for (const state of ["pending", "cancelled", "failed", "expired", "unknown"]) {
      const { attempt, receipt } = dossierFixturePayment(home, state, key, now + 30);
      assert.equal(verifiedCustomDeposit(home, attempt, receipt), undefined);
    }
    const { attempt, receipt } = dossierFixturePayment(home, "confirmed", second, now + 100);
    assert.deepEqual(verifiedCustomDeposit(home, attempt, receipt), receipt);
    for (const mismatch of [{ amount: receipt.amount + 1 }, { identity: "extra" }, { orderId: "wrong" }, { attemptId: "stale" },
      { binding: { ...receipt.binding, quoteVersion: "old" } }]) {
      assert.equal(verifiedCustomDeposit(home, attempt, { ...receipt, ...mismatch }), undefined);
    }
  }
});

test("review readiness distinguishes required decisions and optional or deferred services", () => {
  assert.deepEqual(customDossierReadiness({ placements: [] }, false).missing, ["shape", "material", "size"]);
  assert.equal(customDossierReadiness({ placements: [], metal: "yellow", size: "13", personalization: ["FINGERPRINT"] }, true).locallyComplete, true);
  assert.equal(customDossierReadiness({ placements: [], metal: "yellow", size: "13", personalization: ["SOUNDWAVE"],
    soundwaveSourcePlan: "after-deposit", gemstoneChoice: "none" }, true).personalization, "deferred");
});
