import { z } from "zod";

const id = z.uuid().transform((value) => value.toLowerCase());
const date = z.iso.datetime({ offset: true });
const sourceType = z.enum(["FINGERPRINT", "SOUNDWAVE"]);
const status = z.enum(["PENDING", "ACCEPTED", "PROCESSING", "READY", "PROCESSING_FAILED"]);
const source = z.object({
  sourceId: id,
  sourceType,
  status: z.enum([...status.options, "DELETED"]),
  ringItemIds: z.array(id).max(2),
  bindingMode: z.enum(["N/A", "SEPARATE", "SHARED"]).nullish(),
});
const statusDetail = z.object({
  status, startedAt: date.nullish(), finishedAt: date.nullish(),
});
const sourceListResponse = z.object({ statusCode: z.literal(200), data: z.array(source) });
const statusResponse = z.object({
  statusCode: z.literal(200),
  data: statusDetail.extend({ sourceId: id, sourceType }),
});

export const accountSourceProcessingViewSchema = z.object({
  orderId: id,
  ringId: id,
  versionId: id,
  canUploadSoundwave: z.literal(true).optional(),
  processing: z.discriminatedUnion("state", [
    z.object({ state: z.literal("ready"), value: statusDetail }),
    z.object({ state: z.literal("unavailable") }),
  ]),
});

export function selectRingProcessingSource(
  payload: unknown, ringId: string, expectedType: z.infer<typeof sourceType>,
  rings: readonly { id: string; personalizationPackage?: string }[],
) {
  const { data } = sourceListResponse.parse(payload);
  const matches = data.filter((entry) => entry.status !== "DELETED" && entry.ringItemIds.includes(ringId));
  if (matches.length !== 1) return null;
  const [entry] = matches;
  if (entry.sourceType !== expectedType) return null;
  if (entry.bindingMode === "SHARED") {
    if (entry.ringItemIds.length !== 2 || new Set(entry.ringItemIds).size !== 2 || rings.length !== 2 ||
      !rings.every((ring) => ring.personalizationPackage === expectedType && entry.ringItemIds.includes(ring.id))) return null;
    if (data.some((other) => other !== entry && other.status !== "DELETED" &&
      other.ringItemIds.some((itemId) => entry.ringItemIds.includes(itemId)))) return null;
  } else if ((entry.bindingMode !== "SEPARATE" && entry.bindingMode !== "N/A") || entry.ringItemIds.length !== 1) {
    return null;
  }
  return { sourceId: entry.sourceId, bindingMode: entry.bindingMode, ringScope: [...entry.ringItemIds].sort().join(",") };
}

export function readRingSourceProcessing(payload: unknown, sourceId: string, expectedType: z.infer<typeof sourceType>) {
  const { data } = statusResponse.parse(payload);
  if (data.sourceId !== sourceId || data.sourceType !== expectedType) throw new Error("Unexpected source processing record");
  return statusDetail.parse(data);
}
