import { createHmac, timingSafeEqual } from "node:crypto";
import { readAccountOrderDetail, readOrderRings } from "../../../../../lib/account-orders.ts";
import {
  placementCheckInput, placementCheckQuery, readPlacementCheckContext, readPlacementCheckResult,
} from "../../../../../lib/account-placement-check.ts";
import { readActiveFingerprintEvidence } from "../../../../../lib/account-ring-constraints.ts";
import { getAccountConfig, isFingerprintPlacementCheckEnabled } from "../../../../../server/account/config.ts";
import { readFingerprintArtworkBinding } from "../../../../../server/account/fingerprint-artwork.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { AccountUpstreamError } from "../../../../../server/account/upstream.ts";
import { readGuestOrdersBody as readBoundedJson } from "../../../../../server/guest/orders-http.ts";

const unavailable = "Engraving placement checking is temporarily unavailable.";
const changed = "This engraving setup is unavailable or has changed. Reload the setup to check the current ring.";

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function handle(request: Request, validating: boolean) {
  const config = getAccountConfig();
  if (!config || !isFingerprintPlacementCheckEnabled()) return respond({ error: unavailable }, 404);
  const url = new URL(request.url);
  if (validating && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: "Sign in to check engraving placement." }, 401);
  const { baseUrl, secret } = config;
  const { accessExpiresAt, accessToken } = session;
  const check = validating ? placementCheckInput.safeParse(await readBoundedJson(request, 2048)).data : undefined;
  const selection = validating
    ? check && { order: check.orderId, ring: check.ringId, version: check.versionId }
    : url.searchParams.size === 3 && placementCheckQuery.safeParse(Object.fromEntries(url.searchParams)).data;
  if (!selection) return respond({ error: "Choose the current ring version and enter valid placement values." }, 400);

  const { order: orderId, ring: ringId, version: versionId } = selection;
  const orderPath = `/orders/${orderId}`;
  const placementPath = `${orderPath}/items/${ringId}/placement`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]);
  async function read(path: string, body?: object): Promise<unknown> {
    signal.throwIfAborted();
    if (accessExpiresAt <= Date.now()) throw new AccountUpstreamError(401);
    const response = await fetch(baseUrl + path, {
      method: body ? "POST" : "GET",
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

  async function loadContext() {
    const order = await read(orderPath);
    if (!readAccountOrderDetail(order, orderId)) return null;
    const ring = readOrderRings(order).find(({ id }) => id === ringId);
    if (ring?.personalizationPackage !== "FINGERPRINT" || ring.currentVersionId !== versionId) return null;
    const evidence = await readActiveFingerprintEvidence(orderId, ringId, read);
    if (!evidence) return null;
    const placement = readPlacementCheckContext(await read(placementPath), { ringId, versionId, sourceId: evidence.sourceId });
    if (!placement) return null;
    const artwork = readFingerprintArtworkBinding(await read(`/personalization-sources/${evidence.sourceId}/artwork`));
    if (!artwork) return null;
    const revision = createHmac("sha256", secret).update(JSON.stringify({
      action: "fingerprint-placement-check-v2", orderId, ringId, versionId, evidence, placement, artwork,
    })).digest("hex");
    return { ...placement.view, revision };
  }

  try {
    const context = await loadContext();
    if (!context) return respond({ error: changed }, 409);
    if (!check) return respond(context);
    if (check.surfaceId !== context.surface.id ||
        !timingSafeEqual(Buffer.from(check.revision, "hex"), Buffer.from(context.revision, "hex"))) {
      return respond({ error: changed }, 409);
    }

    const result = readPlacementCheckResult(await read(`${placementPath}/validate`, {
      surfaceId: context.surface.id,
      ...(context.surface.type === "PLANE" ? { centerUMm: check.center } : { centerAngleDeg: check.center }),
      centerVMm: check.heightMm, sizeMm: check.sizeMm, rotationDeg: check.rotationDeg,
    }));
    const current = await loadContext();
    return current?.revision === context.revision ? respond(result) : respond({ error: changed }, 409);
  } catch (error) {
    if (error instanceof AccountUpstreamError) {
      if (error.status === 401) return respond({ error: "Sign in to check engraving placement." }, 401);
      if ([403, 404, 409].includes(error.status)) return respond({ error: changed }, 409);
      if (error.status === 429) return respond({ error: "Too many requests. Try again shortly." }, 429);
    }
    return respond({ error: unavailable }, 502);
  }
}

export function GET(request: Request) { return handle(request, false); }
export function POST(request: Request) { return handle(request, true); }
