import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { z } from "zod";
import { readAccountOrderDetail, readOrderPayments, readOrderRings } from "../../lib/account-orders.ts";
import {
  hasPaidSoundwaveDeposit, maxSoundwaveBytes, soundwaveContentType, soundwaveDuration, soundwaveUploadOrderStatus,
} from "../../lib/account-soundwave.ts";
import { isProductionDeployment, readDeploymentUrl } from "../../lib/deployment-config.ts";

const id = z.uuid();
const context = Buffer.from("memora-soundwave-upload-v2");
const nullableDate = z.iso.datetime({ offset: true }).nullable();
export const uploadRequestSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("initiate"), orderId: id, contentType: soundwaveContentType,
    durationMs: soundwaveDuration, sizeBytes: z.number().int().positive().max(maxSoundwaveBytes),
    segmentStartMs: z.number().int().nonnegative(), sha256: z.string().regex(/^[0-9a-f]{64}$/),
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
  id, orderId: id, itemNo: z.literal(1), currentVersionId: id, versionNo: z.int().positive(),
  personalizationPackage: z.literal("SOUNDWAVE"),
}));
const uploadOffer = z.object({ statusCode: z.literal(201), data: z.object({
  uploadId: id, uploadUrl: z.url(), uploadHeaders: z.record(z.string(), z.string()), expiresAt: z.iso.datetime({ offset: true }),
}) });
const uploadCompletion = envelope(z.object({
  sourceId: id, sourceType: z.literal("SOUNDWAVE"), status: z.enum(["ACCEPTED", "PROCESSING", "READY"]),
}));
const ticketData = z.object({
  orderId: id, accountId: id, consentId: id, ringId: id, versionId: id, uploadId: id,
  expiresAt: z.number().int(), segmentStartMs: z.number().int().nonnegative(),
});

export class SoundwaveNotEligible extends Error {}

export function getSoundwaveStorageOrigin(env = process.env) {
  if (env.MEMORA_ACCOUNT_SOUNDWAVE_UPLOAD !== "true") return null;
  return readDeploymentUrl(env.MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN, "origin", isProductionDeployment(env));
}

export async function verifySingleRingSoundwave(
  read: (path: string) => Promise<unknown>, orderId: string, resumeUploadId?: string,
) {
  const path = `/orders/${orderId}`;
  // The customer endpoint authorizes the order against its bearer before returning the no-owner-field DTO.
  const orderPayload = await read(path);
  const detail = readAccountOrderDetail(orderPayload, orderId);
  const rings = readOrderRings(orderPayload);
  const [ring] = rings;
  if (detail?.order.status !== soundwaveUploadOrderStatus || rings.length !== 1 ||
      ring.itemNo !== 1 || ring.personalizationPackage !== "SOUNDWAVE") throw new SoundwaveNotEligible();

  const [me, consentPayload, paymentPayload, sourcePayload, itemPayload] = await Promise.all([
    read("/me"), read(`${path}/consents`), read(`${path}/payments`), read(`${path}/personalization-sources`),
    read(`${path}/items/${ring.id}`),
  ]);
  const accountId = accountUser.parse(me).data.id;
  const accepted = consentList.parse(consentPayload).data.items.filter(({ status }) => status === "ACCEPTED");
  if (accepted.length !== 1) throw new SoundwaveNotEligible();
  const { consentId, consentType, orderId: consentOrderId, revokedAt, ringItemIds } = accepted[0];
  if (consentOrderId !== orderId || consentType !== "SOUNDWAVE_PROCESSING" || revokedAt !== null ||
      ringItemIds.length !== 1 || ringItemIds[0] !== ring.id) {
    throw new SoundwaveNotEligible();
  }
  if (!hasPaidSoundwaveDeposit(readOrderPayments(paymentPayload, orderId))) throw new SoundwaveNotEligible();
  const liveSources = sourceList.parse(sourcePayload).data.filter(({ status }) => status !== "DELETED");
  if (liveSources.length > 1 || liveSources.some(({ sourceId, sourceType, status, ringItemIds }) =>
    sourceId !== resumeUploadId || sourceType !== "SOUNDWAVE" || !["ACCEPTED", "PROCESSING", "READY"].includes(status) ||
    ringItemIds.length !== 1 || ringItemIds[0] !== ring.id,
  )) throw new SoundwaveNotEligible();

  const { data: item } = orderItem.parse(itemPayload);
  if (item.id !== ring.id || item.orderId !== orderId ||
      item.currentVersionId !== ring.currentVersionId || item.versionNo !== ring.versionNo) throw new SoundwaveNotEligible();
  return { accountId, consentId, ringId: ring.id, versionId: ring.currentVersionId };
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
    const ticket = ticketData.parse(JSON.parse(plaintext));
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
