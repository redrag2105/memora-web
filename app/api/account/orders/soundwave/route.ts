import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { z } from "zod";
import { soundwaveStudioRing, soundwaveUploadErrorCode, type SoundwaveUploadErrorCode } from "../../../../../lib/account-soundwave.ts";
import { readAccountOrderDetail, readOrderRings, readPersonalizationStudioRingVersion } from "../../../../../lib/account-orders.ts";
import { listPublicRingTemplates } from "../../../../../lib/catalog/public-catalog.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import {
  decodeUploadOffer, getSoundwaveStorageOrigin, isPendingSoundwaveUpload, readSoundwaveCompletion, readSoundwaveTicket, signSoundwaveTicket,
  SoundwaveNotEligible, uploadRequestSchema, verifySoundwaveUpload,
} from "../../../../../server/account/soundwave.ts";

const unavailable = "SoundWave uploads are temporarily unavailable. Please try again.";
const notEligible = "This order cannot start or resume a SoundWave upload. Check your order progress.";
const bodyLimit = 2048;

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

class RequestError extends Error {
  readonly status: number;
  readonly code?: SoundwaveUploadErrorCode;
  constructor(status: number, code?: SoundwaveUploadErrorCode) {
    super(unavailable);
    this.status = status;
    this.code = code;
  }
}

async function readUploadFailure(response: Response) {
  const { status } = response;
  if (status !== 409 && status !== 422) return new RequestError(status);
  const payload = await response.json().catch(() => null) as { message?: unknown } | null;
  const reason = soundwaveUploadErrorCode.safeParse(payload?.message);
  if (!reason.success || (reason.data === "SOURCE_LOCKED_BY_RING" ? status !== 409 : status !== 422)) {
    return new RequestError(status);
  }
  return new RequestError(status, reason.data);
}

async function readBody(request: Request) {
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json" ||
      Number(request.headers.get("Content-Length")) > bodyLimit) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let length = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode()) as unknown;
      length += value.byteLength;
      if (length > bodyLimit) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

async function handle(request: Request, viewing: boolean) {
  const storageOrigin = getSoundwaveStorageOrigin();
  const config = getAccountConfig();
  if (!config) return json({ error: "The personalization workspace is unavailable." }, 404);
  if (!viewing && request.headers.get("Origin") !== (config.origin ?? new URL(request.url).origin)) {
    return json({ error: "This account request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return json({ error: "Sign in to upload audio." }, 401);
  const query = new URL(request.url).searchParams;
  const selection = viewing ? z.strictObject({ order: z.uuid(), ring: z.uuid(), part: z.literal("ring").optional(),
    version: z.uuid().optional(), kind: z.literal("FINGERPRINT").optional() }).safeParse(Object.fromEntries(query)).data : undefined;
  const parsed = uploadRequestSchema.safeParse(viewing ? null : await readBody(request));
  if ((!selection && !parsed.success) || (selection && (new Set(query.keys()).size !== query.size ||
      ((selection.version || selection.kind) && !selection.part)))) return json({ error: "Choose an eligible ring and a valid recording." }, 400);
  if (!storageOrigin && selection?.part !== "ring") return json({ error: "SoundWave uploads are unavailable." }, 404);

  const input = parsed.data;
  const orderId = selection?.order ?? input?.orderId;
  if (!orderId) return json({ error: notEligible }, 400);
  const { accessToken, accessExpiresAt } = session;
  const { baseUrl, secret } = config;
  const path = `/orders/${orderId}/soundwave/uploads`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(20_000)]);
  async function upstream(apiPath: string, body?: object, authenticated = true) {
    if (accessExpiresAt <= Date.now()) throw new RequestError(401);
    const response = await fetchFromGateway(baseUrl + apiPath, {
      method: body ? "POST" : "GET",
      headers: {
        Accept: "application/json", ...(authenticated && { Authorization: `Bearer ${accessToken}` }),
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body ? JSON.stringify(body) : undefined,
      credentials: "omit", cache: "no-store", redirect: "error", signal,
    });
    if (!response.ok) {
      if (body) throw await readUploadFailure(response);
      throw new RequestError(response.status);
    }
    return response.json() as Promise<unknown>;
  }

  try {
    if (selection?.part === "ring") {
      const orderPath = `/orders/${orderId}`;
      const order = await upstream(orderPath);
      const ring = readOrderRings(order).find(({ id }) => id === selection.ring);
      if (!readAccountOrderDetail(order, orderId) || ring?.personalizationPackage !== (selection.kind ?? "SOUNDWAVE") ||
          (selection.version && selection.version !== ring.currentVersionId)) throw new SoundwaveNotEligible();
      const [versions, templates] = await Promise.all([
        upstream(`${orderPath}/items/${ring.id}/versions`),
        listPublicRingTemplates((path) => upstream(path, undefined, false)),
      ]);
      const version = readPersonalizationStudioRingVersion(versions, orderId, ring);
      const template = templates.find(({ templateCode }) => templateCode === version?.templateCode);
      if (!version || !template) return json({ error: "The 3D catalog model for this ring is unavailable." }, 404);
      return json(soundwaveStudioRing.parse({
        itemNo: ring.itemNo, versionId: ring.currentVersionId, templateId: template.id,
        templateCode: version.templateCode, variantId: version.templateVariantId, name: ring.templateName, material: version.materialName,
        gemstones: version.gemstones.map(({ slotNumber, gemstoneOptionId, optionName, certifiedGemstoneId, certificateNumber }) => ({
          slotNumber, optionId: gemstoneOptionId, name: optionName, certified: Boolean(certifiedGemstoneId || certificateNumber),
        })),
      }));
    }
    if (selection) {
      const { scope, confirmed, previousSourceId, orderRings, reviewStatus } = await verifySoundwaveUpload(upstream, orderId, selection.ring, undefined, true);
      return json({ ...scope, orderRings, reviewStatus, ...(confirmed && { hasSource: true }), ...(previousSourceId && { canReplaceRecording: true }) });
    }
    if (!input || !storageOrigin) return json({ error: notEligible }, 400);
    if (input.action === "initiate") {
      const { contentType, durationMs, sizeBytes, sha256, segmentStartMs } = input;
      const proof = await verifySoundwaveUpload(upstream, orderId, input.ringId, undefined, false, input.replaceRecording);
      const offer = decodeUploadOffer(await upstream(`${path}/initiate`, {
        consentId: proof.consentId, contentType, durationMs, sizeBytes, sha256, origin: input.origin,
      }), storageOrigin, input);
      const { uploadId, expiresAt, ...put } = offer;
      const ticket = signSoundwaveTicket({ accountId: proof.accountId, consentId: proof.consentId, rings: proof.rings,
        orderId, uploadId, expiresAt, segmentStartMs, previousSourceId: proof.previousSourceId }, secret);
      return json({ ...put, expiresAt, ticket });
    }

    const ticket = readSoundwaveTicket(input.ticket, secret);
    if (!ticket || ticket.orderId !== orderId) return json({ error: "This upload expired. Check your order before starting another upload." }, 409);
    const proof = await verifySoundwaveUpload(upstream, orderId, ticket.rings[0].ringId, ticket.uploadId, false, ticket.previousSourceId);
    if (proof.accountId !== ticket.accountId || proof.consentId !== ticket.consentId ||
        proof.rings.length !== ticket.rings.length || proof.rings.some(({ ringId, versionId }, index) =>
          ticket.rings[index].ringId !== ringId || ticket.rings[index].versionId !== versionId) || ticket.expiresAt <= Date.now()) {
      return json({ error: notEligible }, 409);
    }
    if (proof.confirmed) return json(readSoundwaveCompletion({ statusCode: 200, data: { ...proof.confirmed,
      status: proof.confirmed.status === "PROCESSING_FAILED" ? "ACCEPTED" : proof.confirmed.status } }, ticket.uploadId));
    try {
      return json(readSoundwaveCompletion(await upstream(`${path}/complete`, {
        uploadId: ticket.uploadId, segmentStartMs: ticket.segmentStartMs,
      }), ticket.uploadId));
    } catch (cause) {
      if (!(cause instanceof RequestError) || cause.code !== "UPLOAD_FILE_MISSING") throw cause;
      // Unbound PENDING uploads are absent from the order's source list.
      const processing = await upstream(`/personalization-sources/${ticket.uploadId}/processing`).catch((error: unknown) => {
        if (error instanceof RequestError && error.status === 404) return null;
        throw error;
      });
      if (processing && isPendingSoundwaveUpload(processing, ticket.uploadId)) {
        return json({ code: cause.code, error: "The audio did not reach storage. Retry this upload in this tab before the link expires." }, 422);
      }
      return json({ error: "This upload can no longer be retried. Refresh the order to check whether you can start again." }, 409);
    }
  } catch (cause) {
    if (cause instanceof SoundwaveNotEligible) return json({ error: notEligible }, 409);
    if (cause instanceof RequestError) {
      if (cause.code === "SOURCE_LOCKED_BY_RING") {
        return json({ code: cause.code, error: "The ring design has progressed. Refresh the order to see what you can do next." }, 409);
      }
      if (input?.action === "complete" && cause.code === "UPLOAD_INVALID") {
        return json({ code: cause.code, error: "The file did not pass audio verification. Choose a supported audio file to start a new upload." }, 422);
      }
      if (cause.status === 401) return json({ error: "Sign in to upload audio." }, 401);
      if ([403, 404, 409].includes(cause.status)) return json({ error: notEligible }, 409);
      if (cause.status === 400) return json({ error: "The audio or selected segment could not be accepted." }, 400);
    }
    return json({ error: unavailable }, 502);
  }
}
export function GET(request: Request) { return handle(request, true); }
export function POST(request: Request) { return handle(request, false); }
