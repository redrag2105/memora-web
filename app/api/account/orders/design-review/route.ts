import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { designAction, designSoundwaveSettings, readDesignPlacement, readDesignTransition } from "../../../../../lib/account-design-review.ts";
import { readAccountOrderDetail, readOrderRings, readRingHistory } from "../../../../../lib/account-orders.ts";
import { ringDraftQuery } from "../../../../../lib/account-ring-draft.ts";
import { readActivePersonalizationEvidence } from "../../../../../lib/account-ring-constraints.ts";
import { readSoundwaveSourceSummary, soundwaveSourceScope } from "../../../../../lib/account-soundwave-source.ts";
import { readGuestOrdersBody } from "../../../../../server/guest/orders-http.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { readPrivateRecording } from "../../../../../lib/personalization-audio.ts";
import { getSoundwaveStorageOrigin } from "../../../../../server/account/soundwave.ts";

const respond = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const unavailable = "The design review is temporarily unavailable.";
const changed = "The design changed. Refresh the ring and review its latest version.";
const renew = "Sign in again to review this ring.";

class GatewayError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(unavailable);
    this.status = status;
  }
}

async function designReview(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: unavailable }, 503);
  const url = new URL(request.url);
  const writing = request.method === "POST";
  if (writing && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: renew }, 401);
  const action = writing ? designAction.safeParse(await readGuestOrdersBody(request, 1024)).data : undefined;
  const query = new URLSearchParams(url.searchParams);
  const includeAudio = !writing && query.get("audio") === "1" && query.getAll("audio").length === 1;
  if (includeAudio) query.delete("audio");
  const target = writing ? action : ringDraftQuery.safeParse(Object.fromEntries(query)).data;
  if (!target || (!writing && query.size !== 3)) return respond({ error: "Choose a valid ring version." }, 400);

  const { order, ring, version } = target;
  const { baseUrl } = config;
  const { accessToken } = session;
  const orderPath = `/orders/${order}`;
  const ringPath = `${orderPath}/items/${ring}`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(20_000)]);
  let sent = false;
  async function call(path: string, method = "GET", body?: object) {
    if (method !== "GET") sent = true;
    const response = await fetchFromGateway(baseUrl + path, {
      method, cache: "no-store", redirect: "error", signal,
      headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}`,
        ...(body && { "Content-Type": "application/json" }) },
      body: body && JSON.stringify(body),
    });
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      throw new GatewayError(response.status);
    }
    return response.json() as Promise<unknown>;
  }

  try {
    const payload = await call(orderPath);
    const detail = readAccountOrderDetail(payload, order);
    const items = readOrderRings(payload);
    const item = items.find(({ id }) => id === ring);
    if (!detail || !item?.personalizationPackage || item.personalizationPackage === "NONE") return respond({ error: unavailable }, 404);
    if (item.currentVersionId !== version) return respond({ error: changed }, 409);
    if (!action) {
      const { preview, placement, sourceId } = readDesignPlacement(await call(`${ringPath}/placement`), ring, version);
      const soundwave = preview && item.personalizationPackage === "SOUNDWAVE" ? designSoundwaveSettings.safeParse(placement).data : undefined;
      const fingerprint = preview && item.personalizationPackage === "FINGERPRINT" && placement?.sizeMm
        ? { sizeMm: placement.sizeMm, rotationDeg: placement.rotationDeg } : undefined;
      if (!includeAudio || !soundwave || !sourceId) return respond({ preview, soundwave, fingerprint });
      const evidence = await readActivePersonalizationEvidence(order, ring, call, "SOUNDWAVE");
      if (!evidence || evidence.sourceId !== sourceId || !soundwaveSourceScope(evidence, items)) return respond({ error: changed }, 409);
      const waveform = await call(`/personalization-sources/${evidence.sourceId}/wavecode`);
      const source = readSoundwaveSourceSummary(waveform);
      if (source.state !== "ready" || soundwave.segmentStartMs + 3000 > source.durationMs) return respond({ error: changed }, 409);
      return respond({ preview, soundwave, durationMs: source.durationMs,
        recording: readPrivateRecording(waveform, order, evidence.sourceId, getSoundwaveStorageOrigin()) });
    }
    const { versions, designEdit: edit } = readRingHistory(await call(`${ringPath}/versions`), order, item);
    const current = versions.find(({ isCurrent }) => isCurrent);
    if (detail.order.status !== "DESIGN_IN_PROGRESS" || !current || !edit || edit.locked ||
        current.personalizationPackage !== item.personalizationPackage) return respond({ error: changed }, 409);

    if (action.action === "open" && (edit.canOpenCustomerEdit || edit.canOpenRequestedRevision)) {
      const result = await call(`${ringPath}/versions/draft`, "POST", { expectedVersionId: version });
      return respond({ version: readDesignTransition(result, target, "DRAFT") });
    }
    if (action.action === "discard" && edit.canDiscardDraft && current.parentVersionId) {
      const result = await call(`${ringPath}/versions/draft?expectedDraftVersionId=${version}`, "DELETE");
      return respond({ version: readDesignTransition(result, target, "DISCARDED", current.parentVersionId) });
    }
    const submit = action.action === "submit" && ["DRAFT", "READY_FOR_REVIEW"].includes(current.status ?? "");
    const confirm = action.action === "confirm" && edit.canConfirm;
    if ((!submit && !confirm) || !("placementHash" in action)) return respond({ error: changed }, 409);
    const { preview, placement, sourceId } = readDesignPlacement(await call(`${ringPath}/placement`), ring, version, current.status);
    if (!preview || preview.placementHash !== action.placementHash) return respond({ error: changed }, 409);
    if (confirm) {
      const result = await call(`${ringPath}/design-confirmation`, "POST", { expectedVersionId: version });
      return respond({ version: readDesignTransition(result, target, "CONFIRMED") });
    }
    if (current.status === "DRAFT" && current.personalizationPackage === "SOUNDWAVE") {
      const evidence = await readActivePersonalizationEvidence(order, ring, call, "SOUNDWAVE");
      if (!evidence || evidence.sourceId !== sourceId || !soundwaveSourceScope(evidence, items)) return respond({ error: changed }, 409);
      const path = `/personalization-sources/${sourceId}/wavecode`;
      const source = readSoundwaveSourceSummary(await call(path));
      if (source.state !== "ready") return respond({ error: changed }, 409);
      // A custom per-ring waveform bypasses source-style acceptance. The unchanged source
      // preview uses the shared source artwork and must be accepted before PERSO-018.
      if (!source.styleAccepted && placement?.segmentStartMs === source.segmentStartMs && placement.waveStyle === source.style) {
        const accepted = readSoundwaveSourceSummary(await call(path + "/accept", "POST", { style: source.style }));
        if (accepted.state !== "ready" || !accepted.styleAccepted || accepted.style !== source.style ||
            accepted.segmentStartMs !== source.segmentStartMs || accepted.durationMs !== source.durationMs) return respond({ error: changed }, 409);
      }
    }
    const approval = await call(`${ringPath}/customer-approvals`, "POST", {
      ringItemVersionId: version, placementHash: preview.placementHash,
    });
    readDesignTransition(approval, target, "READY_FOR_REVIEW");
    const result = await call(`${ringPath}/submit-review`, "POST", {
      ringItemVersionId: version, expectedPlacementHash: preview.placementHash,
    });
    return respond({ version: readDesignTransition(result, target, "SUBMITTED") });
  } catch (error) {
    if (error instanceof GatewayError) {
      if (error.status === 401) return respond({ error: renew }, 401);
      if ([403, 404].includes(error.status)) return respond({ error: unavailable }, 404);
      if ([400, 409, 412, 422].includes(error.status)) return respond({ error: changed }, 409);
      if (error.status === 429) return respond({ error: "Wait a moment and try again." }, 429);
    }
    return respond({ error: sent ? "We couldn’t verify the update. Refresh the ring to see its current status." : unavailable }, 502);
  }
}

export { designReview as GET, designReview as POST };
