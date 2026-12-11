import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { readAccountOrderDetail, readOrderRings, readRingHistory } from "../../../../../lib/account-orders.ts";
import { ringDraftQuery } from "../../../../../lib/account-ring-draft.ts";
import { readActivePersonalizationEvidence } from "../../../../../lib/account-ring-constraints.ts";
import { customerFingerprintAction, customerFingerprintArtwork, readCustomerFingerprintArtwork, readFingerprintFrames } from "../../../../../lib/customer-fingerprint-artwork.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { AccountUpstreamError } from "../../../../../server/account/upstream.ts";
import { readGuestOrdersBody } from "../../../../../server/guest/orders-http.ts";

const respond = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const unavailable = "Fingerprint artwork is unavailable. Check that your scan is ready and your consent is active.";
const changed = "This fingerprint or ring version changed. Reload the artwork before editing.";

async function artworkRoute(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: unavailable }, 503);
  const url = new URL(request.url);
  const writing = request.method === "POST";
  if (writing && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: "Sign in to edit your fingerprint." }, 401);
  const command = writing ? customerFingerprintAction.safeParse(await readGuestOrdersBody(request, 1024)).data : undefined;
  const target = writing ? command : ringDraftQuery.safeParse(Object.fromEntries(url.searchParams)).data;
  if (!target || (!writing && url.searchParams.size !== 3)) return respond({ error: "Choose a valid ring version and artwork." }, 400);

  const { baseUrl } = config;
  const { accessToken } = session;
  const { order, ring, version } = target;
  const orderPath = `/orders/${order}`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(22_000)]);
  async function call(path: string, body?: object, authenticated = true) {
    const response = await fetchFromGateway(baseUrl + path, { method: body ? "POST" : "GET", signal, cache: "no-store", redirect: "error",
      headers: { Accept: "application/json", ...(authenticated && { Authorization: `Bearer ${accessToken}` }),
        ...(body && { "Content-Type": "application/json" }) }, body: body && JSON.stringify(body),
    });
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      throw new AccountUpstreamError(response.status);
    }
    return response.json() as Promise<unknown>;
  }

  try {
    const payload = await call(orderPath);
    const detail = readAccountOrderDetail(payload, order);
    const items = readOrderRings(payload);
    const item = items.find(({ id }) => id === ring);
    if (!detail || !item || item.personalizationPackage !== "FINGERPRINT") return respond({ error: unavailable }, 404);
    if (item.currentVersionId !== version) return respond({ error: changed }, 409);
    const evidence = await readActivePersonalizationEvidence(order, ring, call, "FINGERPRINT");
    if (!evidence || evidence.ringItemIds.some((id) => !items.some((row) => row.id === id && row.personalizationPackage === "FINGERPRINT"))) {
      return respond({ error: unavailable }, 409);
    }
    const path = `/personalization-sources/${evidence.sourceId}/artwork`;
    const current = readCustomerFingerprintArtwork(await call(path));
    const { versions } = readRingHistory(await call(`${orderPath}/items/${ring}/versions`), order, item);
    const writable = detail.order.status === "DESIGN_IN_PROGRESS" && versions.some(({ isCurrent, status }) => isCurrent && status === "DRAFT");
    const shared = evidence.ringItemIds.length > 1;
    const canCrop = writable && !current.acceptedVersionId && Boolean(current.baseImageUrl) && current.versions.length < 10;
    const view = (data: typeof current, frames?: ReturnType<typeof readFingerprintFrames>) => respond(customerFingerprintArtwork.parse({
      ...data, shared, writable, baseImageUrl: canCrop && !data.acceptedVersionId ? data.baseImageUrl : undefined,
      canCrop: canCrop && !data.acceptedVersionId && data.versions.length < 10, frames,
    }));
    if (!command) {
      const frames = canCrop ? await call("/personalization/fingerprint/frames", undefined, false).then(readFingerprintFrames).catch(() => undefined) : undefined;
      return view(current, frames);
    }
    if (!writable || current.acceptedVersionId) return respond({ error: changed }, 409);
    if (command.action === "crop") {
      if (!canCrop) return respond({ error: changed }, 409);
      const data = readCustomerFingerprintArtwork(await call(path + "/crops", command.crop));
      const saved = data.versions.find(({ versionId }) => versionId === data.currentVersionId);
      if (!saved || current.versions.some(({ versionId }) => versionId === saved.versionId) ||
          saved.shape !== command.crop.shape || Math.abs(saved.zoom - command.crop.zoom) > 1e-5 ||
          Math.abs(saved.offsetX - command.crop.offsetX) > 1e-5 ||
          Math.abs(saved.offsetY - command.crop.offsetY) > 1e-5) throw new Error("Unexpected crop receipt");
      return view(data);
    }
    const active = current.versions.find(({ versionId }) => versionId === command.artworkVersionId);
    if ((!active?.previewPngUrl && !active?.previewSvgUrl) || active.createdAt !== command.createdAt) return respond({ error: changed }, 409);
    const data = readCustomerFingerprintArtwork(await call(path + "/accept", { versionId: active.versionId }));
    if (data.acceptedVersionId !== active.versionId) throw new Error("Unexpected artwork acceptance");
    return view(data);
  } catch (error) {
    if (error instanceof AccountUpstreamError) {
      if (error.status === 401) return respond({ error: "Sign in again to edit your fingerprint." }, 401);
      if ([403, 404, 409].includes(error.status)) return respond({ error: changed }, 409);
      if ([400, 422].includes(error.status)) return respond({ error: "This crop cannot be engraved. Try a different frame, position or zoom." }, 422);
      if (error.status === 429) return respond({ error: "Wait a moment and then try again." }, 429);
    }
    return respond({ error: writing ? "The update could not be confirmed. Reload the artwork to check its current version." : unavailable }, 502);
  }
}

export { artworkRoute as GET, artworkRoute as POST };
