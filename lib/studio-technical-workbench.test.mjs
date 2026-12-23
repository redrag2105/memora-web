import assert from "node:assert/strict";
import { test } from "node:test";
import { permitsTechnicalAction, readTechnicalExport, readTechnicalJob, technicalExportManifestSchema, technicalJobSchema,
  technicalParentForInspection, technicalSubmitSchema } from "./design-geometry/technical-workbench.ts";

const source = { designId: "fixture-design", revisionId: "source-revision", assetId: "source-asset" };
const scope = { ownerScope: "fixture-owner", assignmentId: "fixture-assignment", revision: source };
const principalId = "fixture-technician";
const idempotencyKey = "a39faf56-db44-4968-be70-04eb8c77377b";
const operation = { kind: "repair", objectId: "mesh-1", procedure: "merge-duplicates", findingRef: "finding-1" };
const grant = { principalId, scope, entitlement: "derive-geometry", operations: ["inspect", "repair", "poll", "cancel"], expiresAt: 200 };
const evidence = { reportRef: "source-findings", dimensions: { innerDiameter: { basis: "inferred", unit: "model", value: .56, method: "ring-opening" } } };

test("technical roles require the matching assignment, owner, subject, revision, artifact and expiry", () => {
  assert.equal(permitsTechnicalAction(grant, principalId, scope, "repair", 100), true);
  assert.equal(permitsTechnicalAction(grant, principalId, scope, "repair", 200), false);
  assert.equal(permitsTechnicalAction(grant, "other-principal", scope, "repair", 100), false);
  for (const denied of [{ ...scope, ownerScope: "other-owner" }, { ...scope, assignmentId: "other-job" },
    { ...scope, revision: { ...source, assetId: "alternate-asset" } }, { ...scope, revision: { ...source, revisionId: "new-revision" } }]) {
    assert.equal(permitsTechnicalAction(grant, principalId, denied, "repair", 100), false);
  }
  assert.equal(permitsTechnicalAction({ ...grant, entitlement: "inspect-geometry" }, principalId, scope, "repair", 100), false);
  assert.equal(permitsTechnicalAction({ ...grant, operations: ["export"] }, principalId, scope, "export", 100), false);
  assert.equal(permitsTechnicalAction({ ...grant, entitlement: "release-assessment", operations: ["export"] }, principalId, scope, "export", 100), true);
});

test("Blender requests accept bounded operations and reject provider overrides and arbitrary parameters", () => {
  const request = { scope, idempotencyKey, operation };
  assert.equal(technicalSubmitSchema.safeParse(request).success, true);
  for (const invalid of [
    { ...operation, command: "unreviewed" }, { ...operation, procedure: "arbitrary-script" },
    { kind: "remove-objects", objectIds: Array.from({ length: 13 }, (_, index) => `mesh-${index}`) },
    { kind: "remove-objects", objectIds: ["mesh-1", "mesh-1"] }, { kind: "boolean-cut", objectId: "mesh-1", cutterId: "mesh-1" },
  ]) assert.equal(technicalSubmitSchema.safeParse({ ...request, operation: invalid }).success, false);
  assert.equal(technicalSubmitSchema.safeParse({ ...request, providerUrl: "https://example.invalid" }).success, false);
});

test("derived job receipts bind the input action and preserve separate output identity and revalidation", () => {
  const job = { jobId: "fixture-job", idempotencyKey, scope, operation, state: "derived", derived: {
    scope, operation, sourceEvidence: evidence, output: { ...source, revisionId: "derived-revision", assetId: "derived-asset" },
    provenance: { engine: "blender", version: "fixture-v1", operatorRef: "fixture-operator", artifactRef: "derived-geometry" },
    validation: "needs-revalidation",
  } };
  assert.equal(technicalJobSchema.safeParse(job).success, true);
  const verified = (revision) => ({ ...evidence, dimensions: {
    innerDiameter: { basis: "verified", unit: "mm", value: 18, method: "fixture-measure", assignmentId: scope.assignmentId,
      authorityRef: "fixture-authority", measurementRef: "measure-v1", calibration: { revision, method: "fixture-calibration",
        assignmentId: scope.assignmentId, authorityRef: "fixture-authority", mmPerModelUnit: 32, calibrationId: "scale-v1" } },
  } });
  assert.equal(technicalJobSchema.safeParse({ ...job, derived: { ...job.derived,
    sourceEvidence: verified(source), outputEvidence: verified(job.derived.output) } }).success, true);
  assert.equal(technicalJobSchema.safeParse({ ...job, derived: { ...job.derived, outputEvidence: verified(source) } }).success, false);
  assert.deepEqual(readTechnicalJob(job, { scope, jobId: job.jobId, idempotencyKey }), job);
  assert.equal(readTechnicalJob(job, { scope, jobId: "old-job", idempotencyKey }), undefined);
  assert.equal(readTechnicalJob(job, { scope: { ...scope, ownerScope: "different-owner" }, jobId: job.jobId, idempotencyKey }), undefined);
  assert.equal(readTechnicalJob(job, { scope, operation: { kind: "inspect" }, idempotencyKey }), undefined);
  assert.equal(technicalJobSchema.safeParse({ ...job, derived: { ...job.derived, output: source } }).success, false);
  assert.equal(technicalJobSchema.safeParse({ ...job, derived: { ...job.derived, validation: "approved" } }).success, false);
  assert.equal(technicalJobSchema.safeParse({ ...job, derived: { ...job.derived, operation: { kind: "separate-loose", objectId: "mesh-1" } } }).success, false);
  assert.equal(technicalJobSchema.safeParse({ ...job, state: "inspected", derived: undefined, findings: evidence }).success, false);
  const active = { ...scope, revision: job.derived.output };
  assert.deepEqual(technicalParentForInspection(job, active, principalId, { active: { ...grant, scope: active }, parent: grant }, 100),
    { scope, placementReview: "needs-revalidation" });
  assert.equal(technicalParentForInspection(job, active, principalId, { active: { ...grant, scope: active }, parent: undefined }, 100), undefined);
});

test("package metadata permits only scoped geometry, calibrated evidence and opaque artwork references", () => {
  const manifest = { scope, idempotencyKey, exportRef: "export-id", assessmentRef: "assessment-id", authorizationRef: "authorization-id",
    purpose: "technical-assessment", format: "assessment-manifest", geometryRef: "geometry-id", materialRefs: [], gemstonePlacements: [],
    findings: evidence, personalizationRefs: [{ artworkRef: "artwork-id", authorizationRef: "permission-id", version: "version-1" }] };
  assert.equal(technicalExportManifestSchema.safeParse(manifest).success, true);
  assert.deepEqual(readTechnicalExport(manifest, manifest), manifest);
  assert.equal(readTechnicalExport(manifest, { ...manifest, authorizationRef: "superseded-authorization" }), undefined);
  for (const raw of [{ previewText: "Private inscription" }, { audio: "private-audio" }, { fingerprint: "private-fingerprint" }]) {
    assert.equal(technicalExportManifestSchema.safeParse({ ...manifest, personalizationRefs: [{ ...manifest.personalizationRefs[0], ...raw }] }).success, false);
  }
  const measurement = { basis: "verified", unit: "mm", value: 18, measurementRef: "measure-1",
    calibration: { revision: { ...source, assetId: "stale-asset" }, mmPerModelUnit: 32, calibrationId: "scale-1" } };
  assert.equal(technicalExportManifestSchema.safeParse({ ...manifest, findings: { ...evidence, dimensions: { innerDiameter: measurement } } }).success, false);
  assert.equal(technicalExportManifestSchema.safeParse({ ...manifest, purpose: "manufacturing" }).success, false);
});
