import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readAccountOrderDetail, readOrderRings } from "../../../../../lib/account-orders.ts";
import {
  isSavedFingerprintPlacement, isSavedSoundwavePlacement, placementCheckInput, placementCheckQuery, readPlacementArAdvice, readPlacementArVerdict, readPlacementCheckContext, readPlacementCheckResult,
  readSoundwavePlacementCheckContext, soundwavePlacementCheckInput, soundwavePlacementCheckQuery, soundwavePlacementCheckViewSchema,
} from "../../../../../lib/account-placement-check.ts";
import { readActiveFingerprintEvidence, readActivePersonalizationEvidence } from "../../../../../lib/account-ring-constraints.ts";
import { readSoundwaveSourceSummary, soundwaveSourceScope } from "../../../../../lib/account-soundwave-source.ts";
import { readPrivateRecording } from "../../../../../lib/personalization-audio.ts";
import { readDesignPlacement } from "../../../../../lib/account-design-review.ts";
import { getSoundwaveStorageOrigin } from "../../../../../server/account/soundwave.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readFingerprintArtworkBinding } from "../../../../../server/account/fingerprint-artwork.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { AccountUpstreamError } from "../../../../../server/account/upstream.ts";
import { readGuestOrdersBody as readBoundedJson } from "../../../../../server/guest/orders-http.ts";

const unavailable = "Engraving placement checking is temporarily unavailable.";
const changed = "This engraving setup is unavailable or has changed. Reload the setup to check the current ring.";
const soundwaveProblems = {
  RING_WAVECODE_RENDER_LIMIT_REACHED: "You’ve used all 20 tries for this ring version. You can review the saved engraving or try the recording’s original segment and style.",
  CONSENT_NOT_ACCEPTED: "Review your personalization consent in the order before trying again.",
  SOURCE_LOCKED_BY_RING: "This engraving is locked for review and can no longer be changed.",
  SOURCE_NOT_READY: "The recording is still being prepared. Check again in a moment.",
  VERSION_NOT_CURRENT: "Open the current ring version before trying again.",
  PLACEMENT_INVALID: "Choose another segment or style and try again.",
  ENGRAVING_SPEC_MISSING: "Engraving settings are missing for this ring. Contact Memora from your order.",
  COMMERCE_UNAVAILABLE: "Memora couldn’t load the engraving settings for this ring. Try again shortly.",
  PROCESSING_WORKER_UNAVAILABLE: "Engraving is temporarily busy. Your selection is still here. Try again shortly.",
} as const;
type SoundwaveProblem = keyof typeof soundwaveProblems;

function soundwaveReason(value: unknown): SoundwaveProblem | undefined {
  if (typeof value !== "string") return;
  const code = value.split(":", 1)[0];
  if (Object.hasOwn(soundwaveProblems, code)) return code as SoundwaveProblem;
}

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function savedPreview(payload: unknown, binding: { ringId: string; versionId: string; sourceId: string }) {
  try {
    const result = readDesignPlacement(payload, binding.ringId, binding.versionId);
    return result.sourceId === binding.sourceId ? result.preview : undefined;
  } catch { return undefined; }
}

async function handle(request: Request, operation: "read" | "validate" | "save") {
  const validating = operation !== "read";
  const config = getAccountConfig();
  if (!config) return respond({ error: unavailable }, 404);
  const url = new URL(request.url);
  if (validating && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: "Sign in to check engraving placement." }, 401);
  const { baseUrl, secret } = config;
  const { accessExpiresAt, accessToken } = session;
  const raw = validating ? await readBoundedJson(request, 2048) : undefined;
  const soundwaveCheck = soundwavePlacementCheckInput.safeParse(raw).data;
  const check = validating ? soundwaveCheck ?? placementCheckInput.safeParse(raw).data : undefined;
  const query = Object.fromEntries(url.searchParams);
  const soundwaveSelection = url.searchParams.size === 4 && soundwavePlacementCheckQuery.safeParse(query).data;
  const selection = validating
    ? check && { order: check.orderId, ring: check.ringId, version: check.versionId }
    : soundwaveSelection || (url.searchParams.size === 3 && placementCheckQuery.safeParse(query).data);
  if (!selection) return respond({ error: "Choose the current ring version and enter valid placement values." }, 400);
  const soundwave = Boolean(soundwaveCheck || soundwaveSelection);

  const { order: orderId, ring: ringId, version: versionId } = selection;
  const orderPath = `/orders/${orderId}`;
  const placementPath = `${orderPath}/items/${ringId}/placement`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(operation === "save" ? 22_000 : soundwave ? 17_000 : 12_000)]);
  let placementProblem: SoundwaveProblem | undefined;
  async function read(path: string, body?: object, method = body ? "POST" : "GET"): Promise<unknown> {
    signal.throwIfAborted();
    if (accessExpiresAt <= Date.now()) throw new AccountUpstreamError(401);
    const response = await fetchFromGateway(baseUrl + path, {
      method,
      headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}`,
        ...(body && { "Content-Type": "application/json" }) },
      ...(body && { body: JSON.stringify(body) }),
      credentials: "omit", redirect: "error", cache: "no-store", signal,
    });
    if (response.status !== 200) {
      if (soundwave && (path === placementPath || path === `${placementPath}/validate`) && [409, 422, 503].includes(response.status)) {
        const problem = await response.json().catch(() => undefined) as { code?: unknown; reason?: unknown; message?: unknown } | undefined;
        placementProblem = soundwaveReason(problem?.code) ?? soundwaveReason(problem?.reason) ?? soundwaveReason(problem?.message);
        if (method === "PUT" && response.status === 503) placementProblem ??= "PROCESSING_WORKER_UNAVAILABLE";
        if (method === "PUT" && response.status === 422) placementProblem ??= "PLACEMENT_INVALID";
      } else void response.body?.cancel().catch(() => undefined);
      throw new AccountUpstreamError(response.status);
    }
    return response.json();
  }

  async function loadFingerprintContext() {
    const order = await read(orderPath);
    const detail = readAccountOrderDetail(order, orderId);
    if (!detail) return null;
    const ring = readOrderRings(order).find(({ id }) => id === ringId);
    if (ring?.personalizationPackage !== "FINGERPRINT" || ring.currentVersionId !== versionId) return null;
    const evidence = await readActiveFingerprintEvidence(orderId, ringId, read);
    if (!evidence) return null;
    const binding = { ringId, versionId, sourceId: evidence.sourceId };
    const savedPayload = await read(placementPath);
    const placement = readPlacementCheckContext(savedPayload, binding, !validating);
    if (!placement) return null;
    const artwork = readFingerprintArtworkBinding(await read(`/personalization-sources/${evidence.sourceId}/artwork`));
    if (!artwork) return null;
    const revision = createHmac("sha256", secret).update(JSON.stringify({
      action: "fingerprint-placement-check-v2", orderId, ringId, versionId, evidence, placement, artwork,
    })).digest("hex");
    return { view: { ...placement.view, ring: { itemNo: ring.itemNo, templateName: ring.templateName }, revision,
      ...(ring.memoryEnabled && { memoryEnabled: true as const }),
      ...(placement.saved && { hasPlacement: true as const, arAdvice: readPlacementArAdvice(savedPayload, "FINGERPRINT") }),
      preview: placement.saved && artwork.accepted ? savedPreview(savedPayload, binding) : undefined,
      ...(artwork.accepted && placement.editable && placement.versionStatus === "DRAFT" && detail.order.status === "DESIGN_IN_PROGRESS" && { canSave: true as const }) },
      binding, placement, artwork };
  }

  async function loadSoundwaveContext() {
    const order = await read(orderPath);
    if (readAccountOrderDetail(order, orderId)?.order.status !== "DESIGN_IN_PROGRESS") return null;
    const rings = readOrderRings(order);
    const ring = rings.find(({ id }) => id === ringId);
    if (ring?.personalizationPackage !== "SOUNDWAVE" || ring.currentVersionId !== versionId) return null;
    const evidence = await readActivePersonalizationEvidence(orderId, ringId, read, "SOUNDWAVE");
    if (!evidence || !soundwaveSourceScope(evidence, rings)) return null;
    const binding = { ringId, versionId, sourceId: evidence.sourceId };
    const [savedPayload, sourcePayload] = await Promise.all([
      read(placementPath), read(`/personalization-sources/${evidence.sourceId}/wavecode`),
    ]);
    const placement = readSoundwavePlacementCheckContext(savedPayload, binding);
    const source = readSoundwaveSourceSummary(sourcePayload);
    if (!placement || source.state !== "ready") return null;
    const revision = createHmac("sha256", secret).update(JSON.stringify({
      action: "soundwave-placement-check", orderId, ringId, versionId, evidence, placement, source,
    })).digest("hex");
    const stored = placement.placement;
    const preview = stored ? savedPreview(savedPayload, binding) : undefined;
    const recording = readPrivateRecording(sourcePayload, orderId, evidence.sourceId, getSoundwaveStorageOrigin());
    const view = soundwavePlacementCheckViewSchema.safeParse({
      durationMs: source.durationMs, ring: { itemNo: ring.itemNo, templateName: ring.templateName }, revision,
      segmentStartMs: stored?.segmentStartMs ?? source.segmentStartMs, waveStyle: stored?.waveStyle ?? source.style,
      ...(ring.memoryEnabled && { memoryEnabled: true }),
      ...((placement.versionStatus === "DRAFT" || placement.versionStatus === "READY_FOR_REVIEW") && { canSave: true }),
      ...(stored && { hasPlacement: true, arAdvice: readPlacementArAdvice(savedPayload, "SOUNDWAVE"),
        arVerdict: readPlacementArVerdict(savedPayload) }), recording, preview,
    }).data;
    return view ? { view, binding, placement } : null;
  }

  try {
    if (soundwave) {
      const context = await loadSoundwaveContext();
      if (!context) return respond({ error: changed }, 409);
      if (!soundwaveCheck) return respond(context.view);
      if (!timingSafeEqual(Buffer.from(soundwaveCheck.revision, "hex"), Buffer.from(context.view.revision, "hex"))) {
        return respond({ error: changed }, 409);
      }
      if (soundwaveCheck.segmentStartMs + 3000 > context.view.durationMs) {
        if (operation === "save") return respond({ error: "Choose a three-second segment within the recording." }, 422);
        return respond({ valid: false, violations: ["Choose a three-second segment within the recording."] });
      }
      const settings = { segmentStartMs: soundwaveCheck.segmentStartMs, waveStyle: soundwaveCheck.waveStyle };
      if (operation === "save") {
        if (!context.view.canSave) return respond({ error: changed }, 409);
        if (isSavedSoundwavePlacement(context.placement, settings)) return respond(context.view);
        try {
          const receipt = await read(placementPath, { ...settings, expectedVersionId: versionId }, "PUT");
          if (!isSavedSoundwavePlacement(readSoundwavePlacementCheckContext(receipt, context.binding), settings)) {
            throw new Error("Unexpected save receipt");
          }
        } catch (error) {
          if (placementProblem && error instanceof AccountUpstreamError) throw error;
          if (error instanceof AccountUpstreamError && [401, 403, 404, 409, 429].includes(error.status)) throw error;
        }
        const current = await loadSoundwaveContext().catch(() => null);
        if (!current?.view.canSave || current.binding.sourceId !== context.binding.sourceId || !isSavedSoundwavePlacement(current.placement, settings)) {
          return respond({ error: "The save could not be confirmed. Reload the ring settings before trying again." }, 502);
        }
        return respond(current.view);
      }
      const result = readPlacementCheckResult(await read(`${placementPath}/validate`, {
        ...settings,
      }));
      const current = await loadSoundwaveContext();
      return current?.view.revision === context.view.revision ? respond(result) : respond({ error: changed }, 409);
    }
    const context = await loadFingerprintContext();
    if (!context) return respond({ error: changed }, 409);
    if (!check) return respond(context.view);
    if (!("surfaceId" in check) || check.surfaceId !== context.view.surface.id ||
        !timingSafeEqual(Buffer.from(check.revision, "hex"), Buffer.from(context.view.revision, "hex"))) {
      return respond({ error: changed }, 409);
    }

    const settings = {
      surfaceId: context.view.surface.id,
      ...(context.view.surface.type === "PLANE" ? { centerUMm: check.center } : { centerAngleDeg: check.center }),
      centerVMm: check.heightMm, sizeMm: check.sizeMm, rotationDeg: check.rotationDeg,
    };
    if (operation === "save") {
      if (!context.view.canSave) return respond({ error: changed }, 409);
      if (isSavedFingerprintPlacement(context.placement, check)) return respond(context.view);
      try {
        const receipt = await read(placementPath, { ...settings, expectedVersionId: versionId }, "PUT");
        if (!isSavedFingerprintPlacement(readPlacementCheckContext(receipt, context.binding), check)) {
          throw new Error("Unexpected save receipt");
        }
      } catch (error) {
        if (error instanceof AccountUpstreamError && [401, 403, 404, 409, 429].includes(error.status)) throw error;
      }
      const current = await loadFingerprintContext().catch(() => null);
      if (!current?.view.canSave || current.binding.sourceId !== context.binding.sourceId ||
          current.artwork.versionId !== context.artwork.versionId || current.artwork.createdAt !== context.artwork.createdAt ||
          current.artwork.accepted !== context.artwork.accepted || !isSavedFingerprintPlacement(current.placement, check)) {
        return respond({ error: "The save could not be confirmed. Reload the ring settings before trying again." }, 502);
      }
      return respond(current.view);
    }
    const result = readPlacementCheckResult(await read(`${placementPath}/validate`, settings));
    const current = await loadFingerprintContext();
    return current?.view.revision === context.view.revision ? respond(result) : respond({ error: changed }, 409);
  } catch (error) {
    if (error instanceof AccountUpstreamError) {
      if (placementProblem) return respond({ code: placementProblem, error: soundwaveProblems[placementProblem] }, error.status);
      if (error.status === 401) return respond({ error: "Sign in to check engraving placement." }, 401);
      if ([403, 404, 409].includes(error.status)) return respond({ error: changed }, 409);
      if (error.status === 429) return respond({ error: "Too many requests. Try again shortly." }, 429);
    }
    if (soundwave) return respond({ error: "SoundWave Studio couldn’t load the current engraving settings. Check again shortly." }, 502);
    return respond({ error: unavailable }, 502);
  }
}

export function GET(request: Request) { return handle(request, "read"); }
export function POST(request: Request) { return handle(request, "validate"); }
export function PUT(request: Request) { return handle(request, "save"); }
