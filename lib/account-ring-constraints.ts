import { z } from "zod";

const id = z.uuid();
const date = z.iso.datetime({ offset: true });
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
  ringItemIds: z.array(id).max(2),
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
      ringItemIds: z.array(id).min(1).max(2),
    })),
  }),
});
const placementResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({
    ringItemId: id,
    ringItemVersionId: id,
    sourceId: id,
    personalizationPackage: z.literal("FINGERPRINT"),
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

async function readActiveEvidence(orderId: string, ringId: string, read: Read) {
  const path = `/orders/${orderId}`;
  const [sources, consents] = await Promise.all([
    read(`${path}/personalization-sources`).then((payload) => sourcesResponse.parse(payload).data),
    read(`${path}/consents`).then((payload) => consentsResponse.parse(payload).data.items),
  ]);
  if (consents.some((consent) => consent.orderId !== orderId)) return null;

  const linked = sources.filter((candidate) => candidate.status !== "DELETED" && candidate.ringItemIds.includes(ringId));
  const accepted = consents.filter((candidate) => candidate.consentType === "FINGERPRINT_PROCESSING" &&
    candidate.status === "ACCEPTED" && candidate.revokedAt === null && candidate.ringItemIds.includes(ringId));
  if (linked.length !== 1 || accepted.length !== 1) return null;

  const [source] = linked;
  const [consent] = accepted;
  const exactScope = source.ringItemIds.length === consent.ringItemIds.length &&
    new Set(source.ringItemIds).size === source.ringItemIds.length &&
    source.ringItemIds.every((itemId) => consent.ringItemIds.includes(itemId));
  if (source.sourceType !== "FINGERPRINT" || source.status !== "READY" || source.bindingMode === null ||
    !source.acceptedAt || Date.parse(source.acceptedAt) < Date.parse(consent.acceptedAt) || !exactScope) return null;
  return { sourceId: source.sourceId, consentId: consent.consentId };
}

export async function readFingerprintConstraints({ orderId, ring, read, readCurrentRing }: {
  orderId: string;
  ring: RingTarget;
  read: Read;
  readCurrentRing: () => Promise<RingTarget | undefined>;
}) {
  if (ring.personalizationPackage !== "FINGERPRINT") return null;
  const evidence = await readActiveEvidence(orderId, ring.id, read);
  if (!evidence) return null;

  const { data } = placementResponse.parse(await read(`/orders/${orderId}/items/${ring.id}/placement`));
  if (data.ringItemId !== ring.id || data.ringItemVersionId !== ring.currentVersionId ||
    data.sourceId !== evidence.sourceId) return null;

  const [currentRing, currentEvidence] = await Promise.all([
    readCurrentRing(),
    readActiveEvidence(orderId, ring.id, read),
  ]);
  if (currentRing?.id !== ring.id || currentRing.currentVersionId !== ring.currentVersionId ||
    currentRing.personalizationPackage !== "FINGERPRINT" || currentEvidence?.sourceId !== evidence.sourceId ||
    currentEvidence.consentId !== evidence.consentId) return null;

  const { sizeMinMm, sizeMaxMm, rotationMinDeg, rotationMaxDeg } = data.constraints;
  return accountRingConstraintsSchema.parse({
    sizeMm: { min: sizeMinMm, max: sizeMaxMm },
    ...(rotationMinDeg !== undefined && rotationMaxDeg !== undefined && {
      rotationDeg: { min: rotationMinDeg, max: rotationMaxDeg },
    }),
  });
}
