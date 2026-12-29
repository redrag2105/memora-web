import { hasFingerprint } from "../lib/orders/mainflow.ts";
import { z } from "zod";

const id = z.uuid();
const date = z.iso.datetime({ offset: true });
export const editablePlacementStatus = z.enum(["DRAFT", "CHANGES_REQUESTED", "READY_FOR_REVIEW"]);
const sizeRange = z.object({ min: z.number().positive(), max: z.number().positive() })
  .refine(({ min, max }) => min <= max);
const rotationRange = z.object({ min: z.number(), max: z.number() })
  .refine(({ min, max }) => min <= max);
export const accountRingConstraintsSchema = z.object({
  sizeMm: sizeRange,
  rotationDeg: rotationRange.optional(),
});

const sourceSchema = z.object({
  sourceId: id,
  sourceType: z.enum(["FINGERPRINT", "SOUNDWAVE"]),
  status: z.enum(["PENDING", "ACCEPTED", "PROCESSING", "READY", "PROCESSING_FAILED", "DELETED"]),
  acceptedAt: date.nullable(),
  ringItemIds: z.array(id),
  bindingMode: z.enum(["N/A", "SHARED", "SEPARATE"]).nullable(),
});
const sourcesResponse = z.object({ statusCode: z.literal(200), data: z.array(sourceSchema) });
const consentsResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({
    items: z.array(z.object({
      consentId: id,
      orderId: id,
      consentType: z.enum(["FINGERPRINT_PROCESSING", "SOUNDWAVE_PROCESSING"]),
      status: z.enum(["ACCEPTED", "REVOKED"]),
      acceptedAt: date,
      revokedAt: date.nullable(),
      ringItemIds: z.array(id).min(1),
    })),
  }),
});
export const fingerprintPlacementReferenceSchema = z.object({
  statusCode: z.literal(200),
  data: z.object({
    ringItemId: id,
    ringItemVersionId: id,
    sourceId: id,
    personalizationPackage: z.string().refine(hasFingerprint),
    constraints: z.object({
      sizeMinMm: z.number().positive(),
      sizeMaxMm: z.number().positive(),
      rotationMinDeg: z.number().optional(),
      rotationMaxDeg: z.number().optional(),
    }),
  }),
});

type RingTarget = { id: string; currentVersionId: string; personalizationPackage?: string };
type Read = (path: string) => Promise<unknown>;
type EvidenceState = "READY" | "PROCESSING_FAILED" | "ACCEPTED" | "PROCESSING";

export async function readActivePersonalizationEvidence(
  orderId: string, ringId: string, read: Read, packageType: "FINGERPRINT" | "SOUNDWAVE",
  expectedSourceStatus: EvidenceState | EvidenceState[] = "READY",
) {
  const path = `/orders/${orderId}`;
  const [sources, consents] = await Promise.all([
    read(`${path}/personalization-sources`).then((payload) => sourcesResponse.parse(payload).data),
    read(`${path}/consents`).then((payload) => consentsResponse.parse(payload).data.items),
  ]);
  if (consents.some((consent) => consent.orderId !== orderId)) return null;

  const liveSources = sources.filter(({ status }) => status !== "DELETED");
  const activeConsents = consents.filter((candidate) => candidate.consentType === `${packageType}_PROCESSING` &&
    candidate.status === "ACCEPTED" && candidate.revokedAt === null);
  const linked = liveSources.filter(({ ringItemIds }) => ringItemIds.includes(ringId));
  const accepted = activeConsents.filter(({ ringItemIds }) => ringItemIds.includes(ringId));
  if (linked.length !== 1 || accepted.length !== 1) return null;

  const [source] = linked;
  const [consent] = accepted;
  const exactScope = source.ringItemIds.length === consent.ringItemIds.length &&
    new Set(source.ringItemIds).size === source.ringItemIds.length &&
    source.ringItemIds.every((itemId) => consent.ringItemIds.includes(itemId));
  const states: string[] = typeof expectedSourceStatus === "string" ? [expectedSourceStatus] : expectedSourceStatus;
  if (source.sourceType !== packageType || !states.includes(source.status) || source.bindingMode === null ||
    !source.acceptedAt || Date.parse(source.acceptedAt) < Date.parse(consent.acceptedAt) || !exactScope) return null;
  if (packageType === "SOUNDWAVE" && source.bindingMode === "SHARED") {
    const overlaps = ({ ringItemIds }: { ringItemIds: string[] }) =>
      ringItemIds.some((itemId) => source.ringItemIds.includes(itemId));
    if (liveSources.some((candidate) => candidate !== source && overlaps(candidate)) ||
      activeConsents.some((candidate) => candidate !== consent && overlaps(candidate))) return null;
  }
  return { sourceId: source.sourceId, consentId: consent.consentId, bindingMode: source.bindingMode, ringItemIds: source.ringItemIds };
}

export async function readActiveFingerprintEvidence(orderId: string, ringId: string, read: Read) {
  const evidence = await readActivePersonalizationEvidence(orderId, ringId, read, "FINGERPRINT");
  return evidence && { sourceId: evidence.sourceId, consentId: evidence.consentId };
}

export async function readFingerprintConstraints({ orderId, ring, read, readCurrentRing }: {
  orderId: string;
  ring: RingTarget;
  read: Read;
  readCurrentRing: () => Promise<RingTarget | undefined>;
}) {
  if (!hasFingerprint(ring.personalizationPackage)) return null;
  const evidence = await readActiveFingerprintEvidence(orderId, ring.id, read);
  if (!evidence) return null;

  const { data } = fingerprintPlacementReferenceSchema.parse(await read(`/orders/${orderId}/items/${ring.id}/placement`));
  if (data.personalizationPackage !== ring.personalizationPackage || data.ringItemId !== ring.id || data.ringItemVersionId !== ring.currentVersionId ||
    data.sourceId !== evidence.sourceId) return null;

  const [currentRing, currentEvidence] = await Promise.all([
    readCurrentRing(),
    readActiveFingerprintEvidence(orderId, ring.id, read),
  ]);
  if (currentRing?.id !== ring.id || currentRing.currentVersionId !== ring.currentVersionId ||
    !hasFingerprint(currentRing.personalizationPackage) || currentEvidence?.sourceId !== evidence.sourceId ||
    currentEvidence.consentId !== evidence.consentId) return null;

  const { sizeMinMm, sizeMaxMm, rotationMinDeg, rotationMaxDeg } = data.constraints;
  return accountRingConstraintsSchema.parse({
    sizeMm: { min: sizeMinMm, max: sizeMaxMm },
    ...(rotationMinDeg !== undefined && rotationMaxDeg !== undefined && {
      rotationDeg: { min: rotationMinDeg, max: rotationMaxDeg },
    }),
  });
}
