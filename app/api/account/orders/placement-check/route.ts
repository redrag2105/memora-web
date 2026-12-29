import { hasFingerprint } from "../../../../../lib/orders/mainflow.ts";
import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readAccountOrderDetail, readOrderRings } from "../../../../../lib/account-orders.ts";
import {
  isSavedFingerprintPlacement, placementCheckInput, placementCheckQuery, readPlacementArAdvice, readPlacementCheckContext, readPlacementCheckResult,
} from "../../../../../lib/account-placement-check.ts";
import { readActiveFingerprintEvidence } from "../../../../../lib/account-ring-constraints.ts";
import { readDesignPlacement } from "../../../../../lib/account-design-review.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readFingerprintArtworkBinding } from "../../../../../server/account/fingerprint-artwork.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { AccountUpstreamError } from "../../../../../server/account/upstream.ts";
import { readGuestOrdersBody as readBoundedJson } from "../../../../../server/guest/orders-http.ts";

const unavailable = "Engraving placement checking is temporarily unavailable.";
const changed = "This engraving setup is unavailable or has changed. Reload the setup to check the current ring.";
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
  const check = validating ? placementCheckInput.safeParse(raw).data : undefined;
  const query = Object.fromEntries(url.searchParams);
  const selection = validating
    ? check && { order: check.orderId, ring: check.ringId, version: check.versionId }
    : (url.searchParams.size === 3 && placementCheckQuery.safeParse(query).data);
  if (!selection) return respond({ error: "Choose the current ring version and enter valid placement values." }, 400);

  const { order: orderId, ring: ringId, version: versionId } = selection;
  const orderPath = `/orders/${orderId}`;
  const placementPath = `${orderPath}/items/${ringId}/placement`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(operation === "save" ? 22_000 : 12_000)]);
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
      void response.body?.cancel().catch(() => undefined);
      throw new AccountUpstreamError(response.status);
    }
    return response.json();
  }

  async function loadFingerprintContext() {
    const order = await read(orderPath);
    const detail = readAccountOrderDetail(order, orderId);
    if (!detail) return null;
    const ring = readOrderRings(order).find(({ id }) => id === ringId);
    if (!ring || !hasFingerprint(ring.personalizationPackage) || ring.currentVersionId !== versionId) return null;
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
  try {
    const context = await loadFingerprintContext();
    if (!context) return respond({ error: changed }, 409);
    if (!check) return respond(context.view);
    if (!("surfaceId" in check) || check.surfaceId !== context.view.surface.id ||
        check.center !== context.view.initial.center || check.heightMm !== context.view.initial.heightMm ||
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
      if (error.status === 401) return respond({ error: "Sign in to check engraving placement." }, 401);
      if ([403, 404, 409].includes(error.status)) return respond({ error: changed }, 409);
      if (error.status === 429) return respond({ error: "Too many requests. Try again shortly." }, 429);
    }
    return respond({ error: unavailable }, 502);
  }
}

export function GET(request: Request) { return handle(request, "read"); }
export function POST(request: Request) { return handle(request, "validate"); }
export function PUT(request: Request) { return handle(request, "save"); }
