import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { z } from "zod";
import { readAccountOrderDetail, readCurrentRingReview, readOrderPayments, readOrderRings } from "../../lib/account-orders.ts";
import {
  hasPaidSoundwaveDeposit, maxSoundwaveBytes, soundwaveAcceptedStatus, soundwaveContentType, soundwaveDuration, soundwaveUploadOrderStatus, soundwaveUploadOrigin,
} from "../../lib/account-soundwave.ts";
import { isProductionDeployment, readDeploymentUrl } from "../../lib/deployment-config.ts";

const id = z.uuid();
const context = Buffer.from("memora-soundwave-upload-v2");
const nullableDate = z.iso.datetime({ offset: true }).nullable();
export const uploadRequestSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("initiate"), orderId: id, ringId: id.optional(), contentType: soundwaveContentType,
    origin: soundwaveUploadOrigin.default("UPLOAD"),
    replaceRecording: z.literal(true).optional(),
    durationMs: soundwaveDuration, sizeBytes: z.number().int().positive().max(maxSoundwaveBytes),
    // Full-recording uploads start processing with a provisional segment.
    segmentStartMs: z.number().int().nonnegative().default(0), sha256: z.string().regex(/^[0-9a-f]{64}$/),
  }).refine(({ durationMs, segmentStartMs }) => segmentStartMs + 3000 <= durationMs),
  z.strictObject({ action: z.literal("complete"), orderId: id, ticket: z.string().min(1).max(1200) }),
]);
type Initiation = Extract<z.infer<typeof uploadRequestSchema>, { action: "initiate" }>;

function envelope<T extends z.ZodType>(data: T) {
  return z.object({ statusCode: z.literal(200), data });
}

const accountUser = envelope(z.object({ id }));
const consentList = envelope(z.object({ items: z.array(z.object({
  consentId: id, orderId: id, consentType: z.string(), status: z.string(), revokedAt: nullableDate, ringItemIds: z.array(id),
})) }));
const sourceStatus = z.object({ sourceId: id, sourceType: z.string(), status: z.string() });
const sourceList = envelope(z.array(sourceStatus.extend({ ringItemIds: z.array(id) })));
const sourceProcessing = envelope(sourceStatus);
const orderItem = envelope(z.object({
  id, orderId: id, itemNo: z.int().min(1).max(2), currentVersionId: id, versionNo: z.int().positive(),
  personalizationPackage: z.literal("SOUNDWAVE"),
}));
const uploadOffer = z.object({ statusCode: z.literal(201), data: z.object({
  uploadId: id, uploadUrl: z.url(), uploadHeaders: z.record(z.string(), z.string()), expiresAt: z.iso.datetime({ offset: true }),
}) });
const uploadCompletion = envelope(z.object({
  sourceId: id, sourceType: z.literal("SOUNDWAVE"), status: soundwaveAcceptedStatus,
}));
const ticketBase = z.object({
  orderId: id, accountId: id, consentId: id, uploadId: id,
  expiresAt: z.number().int(), segmentStartMs: z.number().int().nonnegative(),
  previousSourceId: id.optional(),
});
const ticketRing = z.object({ ringId: id, versionId: id });
const ticketData = ticketBase.extend({ rings: z.array(ticketRing).min(1).max(2) });
const legacyTicket = ticketBase.extend(ticketRing.shape).transform(({ ringId, versionId, ...ticket }) => ({
  ...ticket, rings: [{ ringId, versionId }],
}));

export class SoundwaveNotEligible extends Error {}

export function getSoundwaveStorageOrigin(env = process.env) {
  return readDeploymentUrl(env.MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN, "origin", isProductionDeployment(env));
}

export function readSoundwaveUploadScopes(
  orderPayload: unknown, orderId: string, consentPayload: unknown, sourcePayload: unknown, resumeUploadId?: string, workspace = false,
) {
  const detail = readAccountOrderDetail(orderPayload, orderId);
  if (detail?.order.status !== soundwaveUploadOrderStatus) return [];
  const rings = readOrderRings(orderPayload);
  const soundwave = rings.filter(({ personalizationPackage }) => personalizationPackage === "SOUNDWAVE");
  if (!soundwave.length || (rings.length === 1 && rings[0].itemNo !== 1)) return [];
  const modeResponse = envelope(z.object({ sourcePlanMode: z.enum(["N/A", "SHARED", "SEPARATE"]).optional() })).safeParse(orderPayload);
  if (!modeResponse.success) return [];
  const mode = modeResponse.data.data.sourcePlanMode;
  if (soundwave.length === 2 ? mode !== "SHARED" && mode !== "SEPARATE" :
      mode !== "N/A" && !(mode === undefined && rings.length === 1)) return [];

  const consents = consentList.safeParse(consentPayload).data?.data.items;
  const sources = sourceList.safeParse(sourcePayload).data?.data.filter(({ status }) => status !== "DELETED");
  if (!consents || !sources) return [];
  const belongsToOrder = (ids: string[]) => ids.every((itemId) => rings.some((ring) => ring.id === itemId)) &&
    new Set(ids).size === ids.length;
  if (consents.some(({ orderId: consentOrderId, ringItemIds }) =>
    consentOrderId !== orderId || !ringItemIds.length || !belongsToOrder(ringItemIds)) ||
      sources.some(({ ringItemIds }) => !belongsToOrder(ringItemIds)) ||
      new Set(sources.map(({ sourceId }) => sourceId)).size !== sources.length) return [];

  const accepted = consents.filter(({ status }) => status === "ACCEPTED");
  const groups = mode === "SHARED" ? [soundwave] : soundwave.map((ring) => [ring]);
  return groups.flatMap((group) => {
    const expected = group.map(({ id }) => id);
    const overlaps = ({ ringItemIds }: { ringItemIds: string[] }) => ringItemIds.some((itemId) => expected.includes(itemId));
    const exact = ({ ringItemIds }: { ringItemIds: string[] }) => ringItemIds.length === expected.length &&
      ringItemIds.every((itemId) => expected.includes(itemId));
    const consentsForGroup = accepted.filter(overlaps);
    const permit = consentsForGroup[0];
    if (consentsForGroup.length !== 1 || permit.revokedAt !== null || permit.consentType !== "SOUNDWAVE_PROCESSING" || !exact(permit)) return [];
    const sourcesForGroup = sources.filter(overlaps);
    if (sourcesForGroup.length > 1 || sourcesForGroup.some((entry) => entry.sourceId !== resumeUploadId ||
      entry.sourceType !== "SOUNDWAVE" || (!soundwaveAcceptedStatus.safeParse(entry.status).success &&
        !(workspace && entry.status === "PROCESSING_FAILED")) || !exact(entry))) return [];
    return [{ consentId: permit.consentId, rings: group }];
  });
}

export async function verifySoundwaveUpload(
  read: (path: string) => Promise<unknown>, orderId: string, targetRingId?: string, resumeUploadId?: string, workspace = false,
  replacement?: true | string,
) {
  const path = `/orders/${orderId}`;
  // Verify ownership before reading work scoped to a specific ring.
  const payload = await read(path);
  if (readAccountOrderDetail(payload, orderId)?.order.status !== soundwaveUploadOrderStatus ||
      (!targetRingId && readOrderRings(payload).length !== 1)) throw new SoundwaveNotEligible();
  const [me, consents, payments, sources] = await Promise.all([
    read("/me"), read(`${path}/consents`), read(`${path}/payments`), read(`${path}/personalization-sources`),
  ]);
  const entries = sourceList.safeParse(sources).data?.data;
  const existing = (workspace || replacement) && targetRingId ? entries?.find(({ sourceType, status, ringItemIds }) =>
    sourceType === "SOUNDWAVE" && status !== "DELETED" && ringItemIds.includes(targetRingId)) : undefined;
  const alreadyReplaced = Boolean(resumeUploadId && existing?.sourceId === resumeUploadId);
  if (replacement && !alreadyReplaced && (!existing || (typeof replacement === "string" && existing.sourceId !== replacement))) {
    throw new SoundwaveNotEligible();
  }
  const boundId = existing?.sourceId ?? resumeUploadId;
  const scope = readSoundwaveUploadScopes(payload, orderId, consents, sources, boundId, workspace || Boolean(replacement))
    .find(({ rings }) => !targetRingId || rings.some(({ id }) => id === targetRingId));
  if (!scope || !hasPaidSoundwaveDeposit(readOrderPayments(payments, orderId))) throw new SoundwaveNotEligible();

  const rings = await Promise.all(scope.rings.map(async (ring) => {
    const { data: item } = orderItem.parse(await read(`${path}/items/${ring.id}`));
    if (item.id !== ring.id || item.orderId !== orderId || item.itemNo !== ring.itemNo ||
        item.currentVersionId !== ring.currentVersionId || item.versionNo !== ring.versionNo) throw new SoundwaveNotEligible();
    return { ringId: ring.id, versionId: ring.currentVersionId };
  }));
  const confirmed = boundId ? entries?.find(({ sourceId, status }) => sourceId === boundId && status !== "DELETED") : undefined;
  let previousSourceId: string | undefined;
  const reviews = existing && !alreadyReplaced && ["READY", "PROCESSING_FAILED"].includes(existing.status)
    ? await Promise.all(scope.rings.map(async (ring) => readCurrentRingReview(await read(`${path}/items/${ring.id}/versions`), orderId, ring))).catch(() => [])
    : [];
  if (existing && !alreadyReplaced && ["READY", "PROCESSING_FAILED"].includes(existing.status)) {
    const editable = reviews.length === scope.rings.length && reviews.every((review) =>
      review?.status === "DRAFT" || review?.status === "CHANGES_REQUESTED");
    if (editable && (existing.status === "PROCESSING_FAILED" || await read(`/personalization-sources/${existing.sourceId}/wavecode`).then((value) =>
      envelope(z.object({ status: z.literal("READY"), acceptedStyle: z.null() })).safeParse(value).success).catch(() => false))) previousSourceId = existing.sourceId;
  }
  if (replacement && !alreadyReplaced && !previousSourceId) throw new SoundwaveNotEligible();
  const orderRings = workspace ? readOrderRings(payload).filter(({ personalizationPackage }) => personalizationPackage === "SOUNDWAVE")
    .map(({ id, itemNo }) => ({ id, itemNo })) : [];
  const reviewStatus = workspace ? reviews[scope.rings.findIndex(({ id }) => id === targetRingId)]?.status : undefined;
  return { accountId: accountUser.parse(me).data.id, consentId: scope.consentId, rings,
    confirmed: !replacement || alreadyReplaced ? confirmed : undefined, ...(previousSourceId && { previousSourceId }),
    scope: { rings: scope.rings.map(({ id, itemNo, currentVersionId }) => ({ id, itemNo, versionId: currentVersionId })) },
    ...(orderRings.length > 1 && { orderRings }), ...(reviewStatus && { reviewStatus }) };
}

export function decodeUploadOffer(payload: unknown, origin: string, input: Initiation, now = Date.now()) {
  const { data: { uploadId, uploadUrl, uploadHeaders, expiresAt } } = uploadOffer.parse(payload);
  const url = new URL(uploadUrl);
  const expiry = Date.parse(expiresAt);
  if (url.origin !== origin || url.username || url.password || url.hash || !url.search || expiry <= now || expiry > now + 615_000) {
    throw new Error("Invalid upload offer");
  }
  const headers = new Headers();
  for (const [rawName, value] of Object.entries(uploadHeaders)) {
    const name = rawName.toLowerCase();
    if (headers.has(name) || (/[^\x20-\x7E]/.test(value)) || value.length > 256) throw new Error("Invalid upload header");
    if (name === "content-length" && value === String(input.sizeBytes)) continue;
    if (!/^(content-type|content-md5|x-amz-(content-sha256|checksum-[a-z0-9]+))$/.test(name)) throw new Error("Unexpected upload header");
    headers.set(name, value);
  }
  if (headers.has("content-type") && headers.get("content-type") !== input.contentType) throw new Error("Invalid upload content type");
  headers.set("content-type", input.contentType);
  return { uploadId, url: uploadUrl, headers: Object.fromEntries(headers), expiresAt: expiry };
}

export function signSoundwaveTicket(data: z.infer<typeof ticketData>, secret: Buffer) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, nonce).setAAD(context);
  const payload = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), payload]).toString("base64url");
}

export function readSoundwaveTicket(value: string, secret: Buffer) {
  try {
    const payload = Buffer.from(value, "base64url");
    if (payload.length < 29 || payload.toString("base64url") !== value) return null;
    const decipher = createDecipheriv("aes-256-gcm", secret, payload.subarray(0, 12)).setAAD(context);
    decipher.setAuthTag(payload.subarray(12, 28));
    const plaintext = Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]).toString("utf8");
    const ticket = z.union([ticketData, legacyTicket]).parse(JSON.parse(plaintext));
    return ticket.expiresAt > Date.now() ? ticket : null;
  } catch {
    return null;
  }
}

export function readSoundwaveCompletion(payload: unknown, uploadId: string) {
  const { data } = uploadCompletion.parse(payload);
  if (data.sourceId !== uploadId) throw new Error("Unexpected completed upload");
  return { status: data.status };
}

export function isPendingSoundwaveUpload(payload: unknown, uploadId: string) {
  const { data: { sourceId, sourceType, status } } = sourceProcessing.parse(payload);
  if (sourceId !== uploadId || sourceType !== "SOUNDWAVE") throw new Error("Unexpected upload status");
  return status === "PENDING";
}
