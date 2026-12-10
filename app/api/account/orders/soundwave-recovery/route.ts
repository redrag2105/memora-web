import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readAccountOrderDetail, readOrderRings, readRingVersions } from "../../../../../lib/account-orders.ts";
import { readActivePersonalizationEvidence } from "../../../../../lib/account-ring-constraints.ts";
import {
  readSoundwaveRecoverySource, soundwaveRecoveryInput, soundwaveRecoveryQuery,
} from "../../../../../lib/account-soundwave-recovery.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { AccountUpstreamError } from "../../../../../server/account/upstream.ts";
import { readPrivateRecording } from "../../../../../lib/personalization-audio.ts";
import { getSoundwaveStorageOrigin } from "../../../../../server/account/soundwave.ts";
import { z } from "zod";

const recoveryMessages: Readonly<Record<string, string>> = {
  SOURCE_BUSY: "This recording is already processing. Check the progress shortly.",
  SOURCE_NOT_READY: "Check the recording’s current status before processing another segment.",
  WAVECODE_STYLE_LOCKED: "The waveform style has been confirmed. This recording can no longer be reprocessed here.",
  RESEGMENT_LIMIT_REACHED: "This recording has reached its reprocessing limit.",
  SEGMENT_OUT_OF_RANGE: "Choose a three-second segment within the recording.",
  CONSENT_NOT_ACCEPTED: "Review consent for this recording in your order.",
  SOURCE_LOCKED_BY_RING: "A linked ring design has progressed and now locks this recording.",
};
class RecoveryRejection extends Error {}
import { readGuestOrdersBody as readBoundedJson } from "../../../../../server/guest/orders-http.ts";

const unavailable = "Audio recovery is temporarily unavailable.";
const changed = "Recovery is available for a failed recording linked only to this ring’s current draft.";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function handle(request: Request, submitting: boolean) {
  const config = getAccountConfig();
  if (!config) return json({ error: unavailable }, 404);
  const url = new URL(request.url);
  if (submitting && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return json({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return json({ error: "Sign in to recover this recording." }, 401);
  const input = submitting ? soundwaveRecoveryInput.safeParse(await readBoundedJson(request, 2048)).data : undefined;
  const selection = submitting ? input : url.searchParams.size === 3 &&
    soundwaveRecoveryQuery.safeParse(Object.fromEntries(url.searchParams)).data;
  if (!selection) return json({ error: "Choose the current ring and a valid segment." }, 400);

  const { order: orderId, ring: ringId, version: versionId } = selection;
  const path = `/orders/${orderId}`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(18_000)]);
  const read = async (upstreamPath: string, body?: object): Promise<unknown> => {
    if (session.accessExpiresAt <= Date.now()) throw new AccountUpstreamError(401);
    const response = await fetchFromGateway(config.baseUrl + upstreamPath, {
      method: body ? "POST" : "GET", credentials: "omit", redirect: "error", cache: "no-store", signal,
      headers: { Accept: "application/json", Authorization: `Bearer ${session.accessToken}`,
        ...(body && { "Content-Type": "application/json" }) },
      ...(body && { body: JSON.stringify(body) }),
    });
    if (response.status !== 200) {
      if (body && [400, 409, 422].includes(response.status)) {
        const reason = z.object({ message: z.string().max(80) }).safeParse(await response.json().catch(() => undefined)).data?.message;
        if (reason && Object.hasOwn(recoveryMessages, reason)) throw new RecoveryRejection(recoveryMessages[reason]);
      }
      void response.body?.cancel().catch(() => undefined);
      throw new AccountUpstreamError(response.status);
    }
    return response.json();
  };

  try {
    const order = await read(path);
    if (readAccountOrderDetail(order, orderId)?.order.status !== "DESIGN_IN_PROGRESS") return json({ error: changed }, 409);
    const ring = readOrderRings(order).find(({ id }) => id === ringId);
    if (ring?.personalizationPackage !== "SOUNDWAVE" || ring.currentVersionId !== versionId) return json({ error: changed }, 409);
    const [versions, evidence] = await Promise.all([
      read(`${path}/items/${ringId}/versions`).then((payload) => readRingVersions(payload, orderId, ring)),
      readActivePersonalizationEvidence(orderId, ringId, read, "SOUNDWAVE", "PROCESSING_FAILED"),
    ]);
    if (!versions.some(({ id, canRecoverSoundwave }) => id === versionId && canRecoverSoundwave) ||
        !evidence || evidence.bindingMode === "SHARED" || evidence.ringItemIds.length !== 1) return json({ error: changed }, 409);
    const sourcePath = `/personalization-sources/${evidence.sourceId}`;
    const wavecode = await read(`${sourcePath}/wavecode`);
    const source = readSoundwaveRecoverySource(wavecode);
    if (source?.status !== "PROCESSING_FAILED") return json({ error: changed }, 409);
    const revision = createHmac("sha256", config.secret).update(JSON.stringify(
      ["soundwave-recovery", orderId, ringId, versionId, evidence, source],
    )).digest("hex");
    if (!input) return json({ durationMs: source.durationMs, segmentStartMs: source.segmentStartMs, revision,
      recording: readPrivateRecording(wavecode, orderId, evidence.sourceId, getSoundwaveStorageOrigin()) });
    if (!timingSafeEqual(Buffer.from(input.revision, "hex"), Buffer.from(revision, "hex"))) return json({ error: changed }, 409);
    if (input.segmentStartMs === source.segmentStartMs || input.segmentStartMs + 3000 > source.durationMs) {
      return json({ error: "Choose a different three-second segment within the recording." }, 422);
    }
    let receipt;
    try {
      receipt = readSoundwaveRecoverySource(await read(`${sourcePath}/segment`, { segmentStartMs: input.segmentStartMs }));
    } catch (error) {
      if (error instanceof RecoveryRejection) throw error;
      if (error instanceof AccountUpstreamError && [400, 401, 403, 404, 409, 422, 429].includes(error.status)) throw error;
    }
    const latest = await read(`${sourcePath}/wavecode`).then(readSoundwaveRecoverySource).catch(() => undefined);
    const observed = latest ?? receipt;
    if (!observed || observed.segmentStartMs !== input.segmentStartMs || observed.status === "PROCESSING_FAILED") {
      return json({ error: "The retry could not be confirmed. Check the current recording before trying again." }, 502);
    }
    const stillBound = await readActivePersonalizationEvidence(orderId, ringId, read, "SOUNDWAVE", ["ACCEPTED", "PROCESSING", "READY"]);
    if (!stillBound || stillBound.sourceId !== evidence.sourceId || stillBound.consentId !== evidence.consentId ||
        stillBound.bindingMode !== evidence.bindingMode || stillBound.ringItemIds.length !== 1) {
      return json({ error: changed }, 409);
    }
    return json({ status: observed.status });
  } catch (error) {
    if (error instanceof RecoveryRejection) return json({ error: error.message }, 409);
    if (error instanceof AccountUpstreamError) {
      if (error.status === 401) return json({ error: "Sign in to recover this recording." }, 401);
      if ([403, 404, 409].includes(error.status)) return json({ error: changed }, 409);
      if ([400, 422].includes(error.status)) return json({ error: "Choose a valid segment within the recording." }, 422);
      if (error.status === 429) return json({ error: "Too many requests. Try again shortly." }, 429);
    }
    return json({ error: unavailable }, 502);
  }
}

export function GET(request: Request) { return handle(request, false); }
export function POST(request: Request) { return handle(request, true); }
