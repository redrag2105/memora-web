import { z } from "zod";
import { signatureBindingSchema as binding } from "../catalog/mf01-configuration.ts";
import { customPlacementSchema, geometryRevisionSchema, sameGeometry, vectorSchema } from "./custom-placement.ts";
import { physicalScaleSchema } from "./placement-scale.ts";

export const technicalScopeSchema = z.strictObject({
  ownerScope: binding, assignmentId: binding, revision: geometryRevisionSchema,
});
export type TechnicalScope = z.infer<typeof technicalScopeSchema>;

export function sameTechnicalScope(a: TechnicalScope, b: TechnicalScope) {
  return a.ownerScope === b.ownerScope && a.assignmentId === b.assignmentId && sameGeometry(a.revision, b.revision);
}

export const technicalOperationSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("inspect") }),
  z.strictObject({ kind: z.literal("find-recess"), objectId: binding }),
  z.strictObject({ kind: z.literal("fill-recess"), objectId: binding, findingRef: binding }),
  z.strictObject({ kind: z.literal("separate-loose"), objectId: binding }),
  z.strictObject({ kind: z.literal("separate-material"), objectId: binding }),
  z.strictObject({ kind: z.literal("remove-objects"), objectIds: z.array(binding).min(1).max(12)
    .refine((ids) => new Set(ids).size === ids.length) }),
  z.strictObject({ kind: z.literal("repair"), objectId: binding, procedure: z.enum(["merge-duplicates", "recalculate-normals", "close-selected-hole"]),
    findingRef: binding }),
  z.strictObject({ kind: z.literal("boolean-cut"), objectId: binding, cutterId: binding }).refine(({ objectId, cutterId }) => objectId !== cutterId),
]);
export type TechnicalOperation = z.infer<typeof technicalOperationSchema>;

export const technicalSubmitSchema = z.strictObject({
  scope: technicalScopeSchema, idempotencyKey: z.uuid(), operation: technicalOperationSchema,
});
export const technicalJobBindingSchema = z.strictObject({
  scope: technicalScopeSchema, jobId: binding, idempotencyKey: z.uuid(),
});
export const technicalExportRequestSchema = z.strictObject({
  scope: technicalScopeSchema, assessmentRef: binding, authorizationRef: binding, purpose: z.literal("technical-assessment"),
  format: z.enum(["geometry-package", "assessment-manifest"]), idempotencyKey: z.uuid(),
});
export type TechnicalAction = TechnicalOperation["kind"] | "poll" | "cancel" | "export";

const technicalAssignmentSchema = z.strictObject({
  scope: technicalScopeSchema,
  // These are adapter entitlements. The official identity-to-entitlement mapping is pending.
  entitlement: z.enum(["inspect-geometry", "derive-geometry", "release-assessment"]),
  operations: z.array(z.enum([...technicalOperationSchema.options.map((schema) => schema.shape.kind.value), "poll", "cancel", "export"])).max(11),
  expiresAt: z.int().positive(),
  principalId: binding,
});
export type TechnicalAssignment = z.infer<typeof technicalAssignmentSchema>;

export function permitsTechnicalAction(assignment: unknown, principalId: string, scope: TechnicalScope, action: TechnicalAction, now: number) {
  const grant = technicalAssignmentSchema.safeParse(assignment).data;
  if (!grant || grant.principalId !== principalId || grant.expiresAt <= now || !sameTechnicalScope(grant.scope, scope) ||
      !grant.operations.includes(action)) return false;
  if (action === "export") return grant.entitlement === "release-assessment";
  if (action === "inspect" || action === "find-recess" || action === "poll") return true;
  return grant.entitlement === "derive-geometry";
}

export const technicalMeasurementSchema = z.discriminatedUnion("basis", [
  z.strictObject({ basis: z.enum(["inferred", "estimated", "user-entered"]), value: z.number().positive(), unit: z.enum(["model", "mm"]),
    method: binding }),
  z.strictObject({ basis: z.literal("verified"), value: z.number().positive(), unit: z.literal("mm"),
    calibration: physicalScaleSchema.extend({ method: binding, assignmentId: binding, authorityRef: binding }),
    measurementRef: binding, method: binding, assignmentId: binding, authorityRef: binding }),
]);
const findings = z.strictObject({
  reportRef: binding,
  dimensions: z.strictObject({ innerDiameter: technicalMeasurementSchema.optional(), bandWidth: technicalMeasurementSchema.optional(),
    bandThickness: technicalMeasurementSchema.optional(), minimumWall: technicalMeasurementSchema.optional() }),
  frame: z.strictObject({ origin: vectorSchema, axis: vectorSchema, top: vectorSchema.optional(), basis: z.enum(["inferred", "authorized"]) }).optional(),
});
const derivedGeometrySchema = z.strictObject({
  scope: technicalScopeSchema, output: geometryRevisionSchema, operation: technicalOperationSchema,
  sourceEvidence: findings.optional(), outputEvidence: findings.optional(),
  provenance: z.strictObject({ engine: z.literal("blender"), version: binding, operatorRef: binding, artifactRef: binding }),
  validation: z.literal("needs-revalidation"),
}).refine(({ scope, output, operation }) => output.designId === scope.revision.designId &&
  output.revisionId !== scope.revision.revisionId && output.assetId !== scope.revision.assetId && isGeometryMutation(operation));

function isGeometryMutation(operation: TechnicalOperation) {
  return operation.kind !== "inspect" && operation.kind !== "find-recess";
}

const jobBase = technicalJobBindingSchema.extend({ operation: technicalOperationSchema });
export const technicalJobSchema = z.discriminatedUnion("state", [
  jobBase.extend({ state: z.literal("queued") }),
  jobBase.extend({ state: z.literal("running") }),
  jobBase.extend({ state: z.literal("cancelled") }),
  jobBase.extend({ state: z.literal("failed"), reason: z.enum(["resource-limit", "unsupported-geometry", "provider-unavailable"]) }),
  jobBase.extend({ state: z.literal("inspected"), findings }),
  jobBase.extend({ state: z.literal("derived"), derived: derivedGeometrySchema }),
]).refine((job) => {
  if (job.state === "inspected") return !isGeometryMutation(job.operation) && verifiedMeasurementsMatch(job.findings, job.scope);
  if (job.state === "derived") return sameTechnicalScope(job.scope, job.derived.scope) &&
    JSON.stringify(job.operation) === JSON.stringify(job.derived.operation) &&
    verifiedMeasurementsMatch(job.derived.sourceEvidence, job.derived.scope) &&
    verifiedMeasurementsMatch(job.derived.outputEvidence, { ...job.derived.scope, revision: job.derived.output });
  return true;
});

function verifiedMeasurementsMatch(assessment: z.infer<typeof findings> | undefined, scope: TechnicalScope) {
  return !assessment || Object.values(assessment.dimensions).every((measurement) =>
    measurement?.basis !== "verified" || sameGeometry(measurement.calibration.revision, scope.revision) &&
      measurement.assignmentId === scope.assignmentId && measurement.calibration.assignmentId === scope.assignmentId);
}

/** Return to an immutable parent for inspection, with both scopes granted by the server. */
export function technicalParentForInspection(receipt: unknown, active: TechnicalScope, principalId: string,
  grants: { active: unknown; parent: unknown }, now: number) {
  const job = technicalJobSchema.safeParse(receipt).data;
  if (job?.state !== "derived") return;
  const parent = job.derived.scope;
  const expectedActive = { ...parent, revision: job.derived.output };
  if (!sameTechnicalScope(active, expectedActive) || !permitsTechnicalAction(grants.active, principalId, active, "inspect", now) ||
      !permitsTechnicalAction(grants.parent, principalId, parent, "inspect", now)) return;
  return { scope: parent, placementReview: "needs-revalidation" as const };
}

export const technicalExportManifestSchema = z.strictObject({
  scope: technicalScopeSchema, exportRef: binding, assessmentRef: binding, authorizationRef: binding, idempotencyKey: z.uuid(),
  purpose: z.literal("technical-assessment"), format: technicalExportRequestSchema.shape.format,
  geometryRef: binding, derivedFrom: geometryRevisionSchema.optional(),
  materialRefs: z.array(binding).max(12), gemstonePlacements: z.array(customPlacementSchema).max(24),
  findings, personalizationRefs: z.array(z.strictObject({ artworkRef: binding, version: binding, authorizationRef: binding })).max(24),
}).refine((manifest) => manifest.gemstonePlacements.every(({ revision }) => sameGeometry(revision, manifest.scope.revision)) &&
  verifiedMeasurementsMatch(manifest.findings, manifest.scope) &&
  (!manifest.derivedFrom || manifest.derivedFrom.designId === manifest.scope.revision.designId &&
    manifest.derivedFrom.revisionId !== manifest.scope.revision.revisionId && manifest.derivedFrom.assetId !== manifest.scope.revision.assetId));

export function readTechnicalJob(response: unknown,
  request: z.infer<typeof technicalJobBindingSchema> | z.infer<typeof technicalSubmitSchema>) {
  const job = technicalJobSchema.safeParse(response).data;
  if (!job || !sameTechnicalScope(job.scope, request.scope) || job.idempotencyKey !== request.idempotencyKey) return;
  if ("jobId" in request ? job.jobId !== request.jobId : JSON.stringify(job.operation) !== JSON.stringify(request.operation)) return;
  return job;
}

export function readTechnicalExport(response: unknown, request: z.infer<typeof technicalExportRequestSchema>) {
  const receipt = technicalExportManifestSchema.safeParse(response).data;
  if (!receipt || !sameTechnicalScope(receipt.scope, request.scope) || receipt.idempotencyKey !== request.idempotencyKey ||
      receipt.assessmentRef !== request.assessmentRef || receipt.authorizationRef !== request.authorizationRef ||
      receipt.purpose !== request.purpose || receipt.format !== request.format) return;
  return receipt;
}
