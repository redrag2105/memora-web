import { hasFingerprint } from "../../../../../lib/orders/mainflow.ts";
import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { z } from "zod";
import { fingerprintStudioRing } from "../../../../../lib/account-fingerprint-ring.ts";
import { readAccountOrderDetail, readOrderRings, readPersonalizationStudioRingVersion } from "../../../../../lib/account-orders.ts";
import { listPublicRingTemplates } from "../../../../../lib/catalog/public-catalog.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";

const unavailable = "The fingerprint ring preview is unavailable.";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  const config = getAccountConfig();
  if (!config) return json({ error: unavailable }, 404);
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  const signIn = () => json({ error: "Sign in to view this ring." }, 401);
  if (!session || session.accessExpiresAt <= Date.now()) return signIn();
  const query = new URL(request.url).searchParams;
  const selection = z.strictObject({ order: z.uuid(), ring: z.uuid(), version: z.uuid() }).safeParse(Object.fromEntries(query)).data;
  if (!selection || query.size !== 3) return json({ error: "Choose the current ring version." }, 400);
  const { order: orderId } = selection;
  const { accessToken, accessExpiresAt } = session;
  const { baseUrl } = config;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(20_000)]);
  async function upstream(path: string, authenticated = true) {
    if (accessExpiresAt <= Date.now()) throw new Error("Session expired");
    const response = await fetchFromGateway(baseUrl + path, {
      method: "GET",
      headers: { Accept: "application/json", ...(authenticated && { Authorization: `Bearer ${accessToken}` }) },
      credentials: "omit", cache: "no-store", redirect: "error", signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw response;
    }
    return response.json() as Promise<unknown>;
  }

  try {
    const orderPath = `/orders/${orderId}`;
    const order = await upstream(orderPath);
    const ring = readOrderRings(order).find(({ id }) => id === selection.ring);
    if (!readAccountOrderDetail(order, orderId) || !ring || !hasFingerprint(ring.personalizationPackage) ||
        selection.version !== ring.currentVersionId) return json({ error: unavailable }, 409);
    const [versions, templates] = await Promise.all([
      upstream(`${orderPath}/items/${ring.id}/versions`),
      listPublicRingTemplates((path) => upstream(path, false)),
    ]);
    const version = readPersonalizationStudioRingVersion(versions, orderId, ring);
    const template = templates.find(({ templateCode }) => templateCode === version?.templateCode);
    if (!version || !template) return json({ error: "The 3D catalog model for this ring is unavailable." }, 404);
    return json(fingerprintStudioRing.parse({
      itemNo: ring.itemNo, versionId: ring.currentVersionId, templateId: template.id,
      templateCode: version.templateCode, variantId: version.templateVariantId, name: ring.templateName, material: version.materialName,
      gemstones: version.gemstones.map(({ slotNumber, gemstoneOptionId, optionName, certifiedGemstoneId, certificateNumber }) => ({
        slotNumber, optionId: gemstoneOptionId, name: optionName, certified: Boolean(certifiedGemstoneId || certificateNumber),
      })),
    }));
  } catch (error) {
    if (session.accessExpiresAt <= Date.now() || (error instanceof Response && error.status === 401)) return signIn();
    return json({ error: unavailable }, 502);
  }
}
