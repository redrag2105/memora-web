import { hasFingerprint } from "../../../../../lib/orders/mainflow.ts";
import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { readAccountOrderDetail, readOrderRings } from "../../../../../lib/account-orders.ts";
import { ringDraftQuery } from "../../../../../lib/account-ring-draft.ts";
import { readActivePersonalizationEvidence } from "../../../../../lib/account-ring-constraints.ts";
import { customerFingerprintArtwork, readCustomerFingerprintArtwork } from "../../../../../lib/customer-fingerprint-artwork.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { AccountUpstreamError } from "../../../../../server/account/upstream.ts";

const respond = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const unavailable = "Fingerprint artwork is unavailable. Check that your scan is ready and your consent is active.";
const changed = "This fingerprint or ring version changed. Reload the artwork to continue.";

async function artworkRoute(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: unavailable }, 503);
  const url = new URL(request.url);
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: "Sign in to view your fingerprint." }, 401);
  const target = ringDraftQuery.safeParse(Object.fromEntries(url.searchParams)).data;
  if (!target || url.searchParams.size !== 3) return respond({ error: "Choose a valid ring version and artwork." }, 400);

  const { baseUrl } = config;
  const { accessToken } = session;
  const { order, ring, version } = target;
  const orderPath = `/orders/${order}`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(22_000)]);
  async function call(path: string) {
    const response = await fetchFromGateway(baseUrl + path, { method: "GET", signal, cache: "no-store", redirect: "error",
      headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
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
    if (!detail || !item || !hasFingerprint(item.personalizationPackage)) return respond({ error: unavailable }, 404);
    if (item.currentVersionId !== version) return respond({ error: changed }, 409);
    const evidence = await readActivePersonalizationEvidence(order, ring, call, "FINGERPRINT");
    if (!evidence || evidence.ringItemIds.some((id) => !items.some((row) => row.id === id && hasFingerprint(row.personalizationPackage)))) {
      return respond({ error: unavailable }, 409);
    }
    const path = `/personalization-sources/${evidence.sourceId}/artwork`;
    const current = readCustomerFingerprintArtwork(await call(path));
    const accepted = current.versions.find(v => v.versionId === current.acceptedVersionId);
    if (!accepted) return respond({ error: "Visit Memora to choose your fingerprint with our staff." }, 409);
    return respond(customerFingerprintArtwork.parse({
      shared: evidence.ringItemIds.length > 1, writable: false, canCrop: false,
      currentVersionId: accepted.versionId, acceptedVersionId: accepted.versionId, versions: [accepted],
    }));
  } catch (error) {
    if (error instanceof AccountUpstreamError) {
      if (error.status === 401) return respond({ error: "Sign in again to edit your fingerprint." }, 401);
      if ([403, 404, 409].includes(error.status)) return respond({ error: changed }, 409);
      if (error.status === 429) return respond({ error: "Wait a moment and then try again." }, 429);
    }
    return respond({ error: unavailable }, 502);
  }
}

export { artworkRoute as GET };
export async function POST() {
  return respond({ error: "Your fingerprint is selected in store." }, 410);
}
