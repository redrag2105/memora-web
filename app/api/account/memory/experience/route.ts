import { createHash } from "node:crypto";
import { z } from "zod";
import { readAccountOrderDetail, readOrderRings } from "../../../../../lib/account-orders.ts";
import { readActivePersonalizationEvidence } from "../../../../../lib/account-ring-constraints.ts";
import { maxSoundwaveBytes } from "../../../../../lib/account-soundwave.ts";
import { soundwaveSourceScope } from "../../../../../lib/account-soundwave-source.ts";
import { readOwnedMemoryCard } from "../../../../../lib/memory-cards.ts";
import { memoryPin } from "../../../../../lib/memory-pin-reset.ts";
import { memoryArTarget } from "../../../../../lib/memory-templates.ts";
import { isMemoryOrderAfterDeposit } from "../../../../../lib/orders/memory-design-context.ts";
import { readPrivateRecording } from "../../../../../lib/personalization-audio.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { findMemoryOrder, reviewMemoryEditAccess } from "../../../../../server/account/memory-edit-access.ts";
import { openPrivateMemoryMedia } from "../../../../../server/account/memory-media-storage.ts";
import { privateMemoryPhotoResponse } from "../../../../../server/account/memory-photo-storage.ts";
import { memoryPosterProof, memoryPosterViewScope, openMemoryView, sealMemoryView } from "../../../../../server/account/memory-view-token.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { getSoundwaveStorageOrigin } from "../../../../../server/account/soundwave.ts";
import { memoryArStoragePair, memoryArTargetStatus, readMemoryArImage } from "../../../../../server/guest/memory-ar-target.ts";
import { guestOrdersJson as json, readGuestOrdersBody } from "../../../../../server/guest/orders-http.ts";
import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";

const scope = "memora-memory-owner-experience:v1";
const querySchema = z.strictObject({ card: z.uuid(), order: z.uuid().optional(), view: z.enum(["audio", "ar-status", "ar-target", "ar-access"]).optional() });
const unlockToken = z.string().regex(/^[0-9a-f]{64}$/);
const proof = z.object({ cardId: z.uuid(), sessionHash: z.string(), expiresAt: z.int(), orderId: z.uuid().optional(), unlock: unlockToken.optional() });
const unlockReceipt = z.object({ data: z.object({ unlockToken, expiresInSeconds: z.int().positive().max(900) }) });
const rawAudioTypes = { wav: "audio/wav", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac" } as const;
const cardTarget = z.object({ data: z.object({ arTarget: z.unknown(), arTargetAssetKey: z.string().min(1).optional().catch(undefined) }) });
const unavailable = { error: "This Memory experience is unavailable." };

async function experience(request: Request) {
  const config = getAccountConfig();
  if (!config) return json(unavailable, 503);
  const url = new URL(request.url);
  const selection = querySchema.safeParse(Object.fromEntries(url.searchParams)).data;
  const unlocking = request.method === "POST";
  if (!selection || url.searchParams.size !== new Set(url.searchParams.keys()).size || (unlocking && selection.view)) return json(unavailable, 400);
  if (unlocking && request.headers.get("Origin") !== (config.origin ?? url.origin)) return json(unavailable, 403);
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return json(unavailable, 401);
  const cardId = selection.card;
  const sessionHash = createHash("sha256").update(session.accessToken).digest("hex");
  const supplied = proof.safeParse(openMemoryView(request.headers.get("X-Memory-AR-View"), config.secret, scope)).data;
  const access = supplied?.cardId === cardId && supplied.sessionHash === sessionHash && supplied.expiresAt > Date.now() ? supplied : undefined;
  if (selection.view && !access) return json(unavailable, 403);
  const posterProof = !selection.view && !unlocking
    ? memoryPosterProof.safeParse(openMemoryView(request.headers.get("X-Memory-Poster-View"), config.secret, memoryPosterViewScope)).data : undefined;
  const posterAccess = posterProof?.cardId === cardId && posterProof.sessionHash === sessionHash && posterProof.expiresAt > Date.now()
    ? posterProof : undefined;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(24_000)]);
  const path = `/memory/cards/${cardId}`;
  const read = (endpoint: string, pin?: string, unlock?: string) => fetchFromGateway(config.baseUrl + endpoint, {
    method: pin ? "POST" : "GET", body: pin ? JSON.stringify({ pin }) : undefined,
    headers: { Authorization: `Bearer ${session.accessToken}`, Accept: "application/json", ...(pin && { "Content-Type": "application/json" }),
      ...(unlock && { "X-Memory-Unlock": unlock }) },
    credentials: "omit", redirect: "error", cache: "no-store", signal,
  });
  async function payload(endpoint: string) {
    const response = await read(endpoint);
    if (response.ok) return response.json() as Promise<unknown>;
    void response.body?.cancel().catch(() => undefined);
    throw response.status;
  }

  try {
    const detail = await payload(path);
    const card = readOwnedMemoryCard(detail, cardId);
    if (!card || card.isLocked || !["ACTIVE", "PENDING"].includes(card.status)) return json(unavailable, 404);
    const rawTarget = cardTarget.safeParse(detail).data?.data;
    const target = card.status === "ACTIVE"
      ? memoryArStoragePair(memoryArTarget.safeParse(rawTarget?.arTarget).data) : undefined;
    const ar = target?.ringItemId === card.ringItemId && (!selection.order || selection.order === target.orderId) ? target : undefined;
    let orderId = access?.orderId ?? selection.order ?? ar?.orderId;
    if (selection.order && access?.orderId && selection.order !== access.orderId) return json(unavailable, 403);
    if (ar && orderId && ar.orderId !== orderId && selection.view?.startsWith("ar-")) return json(unavailable, 403);
    let unlock = access?.unlock ?? posterAccess?.unlockToken;
    let expiresAt = access?.expiresAt ?? Math.min(posterAccess?.expiresAt ?? Infinity, Date.now() + 900_000, session.accessExpiresAt);
    if (unlocking) {
      const pin = z.object({ pin: memoryPin }).safeParse(await readGuestOrdersBody(request, 512)).data?.pin;
      if (!card.hasPin || !pin) return json({ error: "Enter the PIN for this Memory." }, 422);
      const now = Date.now();
      const response = await read(`${path}/contents/unlock`, pin);
      if (!response.ok) {
        void response.body?.cancel().catch(() => undefined);
        return json({ error: response.status === 429 ? "Wait before trying another PIN." : "This Memory could not be unlocked. Check your PIN." },
          [400, 401, 403, 429].includes(response.status) ? response.status : 502);
      }
      const receipt = unlockReceipt.parse(await response.json()).data;
      unlock = receipt.unlockToken;
      expiresAt = Math.min(expiresAt, now + receipt.expiresInSeconds * 1000);
    }
    if (card.hasPin !== Boolean(unlock)) return selection.view ? json(unavailable, 403) : json({ state: "locked" });
    // This owner read enforces the current PIN, including PIN changes after proof issuance.
    const contents = await read(`${path}/contents`, undefined, unlock);
    void contents.body?.cancel().catch(() => undefined);
    if (!contents.ok) return selection.view ? json(unavailable, contents.status === 401 ? 401 : 403)
      : card.hasPin && !unlocking ? json({ state: "locked" }) : json(unavailable, 502);

    if (selection.view?.startsWith("ar-")) {
      if (!ar || !access || ar.expiresAt <= Date.now() || expiresAt <= Date.now()) return json(unavailable, 404);
      if (selection.view === "ar-access") return json({ status: "ready" });
      if (selection.view === "ar-status") return json({ status: await memoryArTargetStatus(ar, signal) });
      const image = await readMemoryArImage(ar, signal);
      return image && expiresAt > Date.now() ? privateMemoryPhotoResponse(image) : json(unavailable, 404);
    }

    async function recording() {
      const storage = getSoundwaveStorageOrigin();
      if (!storage || !card || !orderId) return;
      const order = await payload(`/orders/${orderId}`);
      const reference = readAccountOrderDetail(order, orderId);
      const rings = readOrderRings(order);
      const ring = rings.find(({ id }) => id === card.ringItemId);
      if (!reference || !isMemoryOrderAfterDeposit(reference.order.status) || !ring?.memoryEnabled || ring.personalizationPackage !== "SOUNDWAVE") return;
      if (card.status === "PENDING" && await reviewMemoryEditAccess(card, orderId, read, order) !== "ready") return;
      const evidence = await readActivePersonalizationEvidence(orderId, ring.id, payload, "SOUNDWAVE");
      if (!evidence || !soundwaveSourceScope(evidence, rings)) return;
      return readPrivateRecording(await payload(`/personalization-sources/${evidence.sourceId}/wavecode`), orderId, evidence.sourceId, storage);
    }
    if (selection.view === "audio") {
      if (!access?.orderId) return json(unavailable, 404);
      const audio = await recording();
      if (!audio || expiresAt <= Date.now()) return json(unavailable, 404);
      const signed = new URL(audio.url);
      const contentType = rawAudioTypes[signed.pathname.split(".").at(-1) as keyof typeof rawAudioTypes];
      const stream = await openPrivateMemoryMedia({ key: signed.pathname, url: signed, contentType, kind: "AUDIO" }, null, signal, maxSoundwaveBytes);
      if (stream && expiresAt > Date.now()) return stream;
      void stream?.body?.cancel().catch(() => undefined);
      return json(unavailable, 502);
    }
    if (!orderId) {
      const related = await findMemoryOrder(card.ringItemId, read, signal);
      if (related.state === "found") orderId = related.orderId;
    }
    const audio = await recording().catch(() => undefined);
    if (expiresAt <= Date.now()) return json(unavailable, 403);
    const view = sealMemoryView({ cardId, sessionHash, expiresAt, orderId, unlock }, config.secret, scope);
    const scan = ar && ar.expiresAt > Date.now() ? {
      view, expiresAt: Math.min(expiresAt, ar.expiresAt),
      model: card.hasPin ? { state: "enabled", ringId: ar.ringItemId } : { state: "pin-required" },
    } : undefined;
    const scanUnavailable = card.status !== "ACTIVE" ? "pending" :
      rawTarget?.arTarget || rawTarget?.arTargetAssetKey ? "unavailable" : "missing";
    return json({ state: "ready", audio: Boolean(audio), view: { view, expiresAt },
      ...(scan ? { scan } : { scanUnavailable }) });
  } catch (status) {
    return json(unavailable, status === 401 ? 401 : status === 403 || status === 404 ? 404 : 502);
  }
}

export { experience as GET, experience as POST };
