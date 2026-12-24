import { createHash } from "node:crypto";
import { z } from "zod";
import { readDesignPlacement } from "../../../../../lib/account-design-review.ts";
import { readOrderRings } from "../../../../../lib/account-orders.ts";
import { isDigitalSignatureService } from "../../../../../lib/catalog/mf01-configuration.ts";
import { readOwnedMemoryCard } from "../../../../../lib/memory-cards.ts";
import { memoryLayout } from "../../../../../lib/memory-kit.ts";
import { matchesMemoryPosterChanges, memoryPosterChange, projectMemoryPoster, updateMemoryPosterRows, validatePosterChanges } from "../../../../../lib/memory-kit-contents.ts";
import { readMemoryContents } from "../../../../../lib/memory-notes.ts";
import { maxMemoryPhotoBytes } from "../../../../../lib/memory-photo.ts";
import { memoryPin } from "../../../../../lib/memory-pin-reset.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { reviewMemoryEditAccess } from "../../../../../server/account/memory-edit-access.ts";
import { memorySignatureAsset, privateMemorySignatureResponse, readMemorySignature } from "../../../../../server/account/memory-signature-storage.ts";
import { memoryPhotoItems, memoryPhotoNames, memoryPhotoUploadOffer, privateMemoryPhotoResponse, readPrivateMemoryPhoto, sharedMemoryPhoto } from "../../../../../server/account/memory-photo-storage.ts";
import { memoryPosterProof, memoryPosterViewScope as scope, openMemoryView, sealMemoryView } from "../../../../../server/account/memory-view-token.ts";
import { readRasterImage } from "../../../../../server/account/raster-image.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { GuestOrderUpstreamError, guestOrdersJson as json, readGuestOrdersBody } from "../../../../../server/guest/orders-http.ts";
import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";

const query = z.strictObject({ card: z.uuid(), order: z.uuid().optional(), photo: z.uuid().optional(), signature: z.literal("1").optional() })
  .refine(({ photo, signature }) => !(photo && signature));
const pinInput = z.strictObject({ pin: memoryPin });
const unlockResult = z.object({ data: z.object({ unlockToken: z.string().regex(/^[a-f0-9]{64}$/), expiresInSeconds: z.int().positive().max(900) }) });
const maxFormBytes = 2 * maxMemoryPhotoBytes + 32_768;
const changed = "The card or its design changed. Reload the editor before trying again.";

async function readForm(request: Request) {
  const type = request.headers.get("Content-Type");
  if (!type?.startsWith("multipart/form-data;") || !request.body || Number(request.headers.get("Content-Length")) > maxFormBytes) return;
  let length = 0;
  const stream = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      length += chunk.byteLength;
      if (length > maxFormBytes) controller.error(new Error("Photo upload is too large"));
      else controller.enqueue(chunk);
    },
  }));
  return new Response(stream, { headers: { "Content-Type": type } }).formData().catch(() => undefined);
}

async function handle(request: Request) {
  const config = getAccountConfig();
  if (!config) return json({ error: "Memory is unavailable." }, 503);
  const url = new URL(request.url);
  const reading = request.method === "GET";
  const unlocking = request.method === "POST";
  if (!reading && request.headers.get("Origin") !== (config.origin ?? url.origin)) return json({ error: "This request could not be verified." }, 403);
  const selection = query.safeParse(Object.fromEntries(url.searchParams)).data;
  const assetRequest = Boolean(selection?.photo || selection?.signature);
  if (!selection || url.searchParams.size !== 1 + Number(Boolean(selection.order)) + Number(assetRequest) || (!reading && assetRequest)) {
    return json({ error: "Select a valid Memory card." }, 400);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return json({ error: "Sign in to edit your Memory." }, 401);
  const { accessToken, accessExpiresAt } = session;
  const { secret } = config;
  const cardId = selection.card;
  const path = `${config.baseUrl}/memory/cards/${cardId}`;
  const sessionHash = createHash("sha256").update(accessToken).digest("hex");
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(45_000)]);
  const access = memoryPosterProof.safeParse(openMemoryView(request.headers.get("X-Memory-Poster-View"), secret, scope)).data;
  const supplied = access?.cardId === cardId && access.sessionHash === sessionHash && access.expiresAt > Date.now() ? access : undefined;
  let unlockToken = supplied?.unlockToken;
  let expiresAt = supplied?.expiresAt ?? Math.min(Date.now() + 900_000, accessExpiresAt);
  const readOrder = (endpoint: string) => fetchFromGateway(config.baseUrl + endpoint, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
    credentials: "omit", redirect: "error", cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });

  async function call(suffix = "", data?: object, method = data ? "POST" : "GET") {
    if (accessExpiresAt <= Date.now()) throw new GuestOrderUpstreamError(401);
    const response = await fetchFromGateway(path + suffix, {
      method, headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json",
        ...(data && { "Content-Type": "application/json" }),
        ...(unlockToken && suffix === "/contents" && { "X-Memory-Unlock": unlockToken }) },
      ...(data && { body: JSON.stringify(data) }), credentials: "omit", redirect: "error", cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(8_000)]),
    });
    const payload: unknown = await response.json().catch(() => undefined);
    if (response.status === 200) return payload;
    const problem = z.object({ message: z.string().optional() }).safeParse(payload).data;
    throw new GuestOrderUpstreamError(response.ok ? 502 : response.status, problem?.message);
  }

  let attemptedSave = false;
  try {
    const card = readOwnedMemoryCard(await call(), cardId);
    if (!card || card.isLocked || (card.status !== "PENDING" && card.status !== "ACTIVE")) return json({ error: "This Memory cannot be opened." }, 404);
    const orderId = selection.order;
    let orderPayload: unknown;
    let accessChecked = false;
    const checkEditAccess = async () => {
      const result = await reviewMemoryEditAccess(card, orderId, async (endpoint) => {
        const response = await readOrder(endpoint);
        if (endpoint === `/orders/${orderId}` && response.ok) orderPayload = await response.clone().json();
        return response;
      });
      accessChecked = result === "ready";
      return result;
    };
    // Photos require the scoped token from an already authorized editor. Opening or writing checks current order eligibility.
    if (!assetRequest) {
      const editAccess = await checkEditAccess();
      if (editAccess === "session-expired") return json({ error: "Sign in to edit your Memory." }, 401);
      if (editAccess !== "ready") return json({ error: "Open this ring from My Orders after its initial payment is confirmed." }, 409);
    }
    const layout = memoryLayout(card.template);
    if (!layout || !card.template) return json({ error: "Choose a supported poster template first." }, 409);
    const templateId = card.template.id;
    const templateVersion = layout.version;
    if (unlocking) {
      const input = pinInput.safeParse(await readGuestOrdersBody(request, 512)).data;
      if (!card.hasPin || !input) return json({ error: "Enter a valid Memory PIN." }, 422);
      const startedAt = Date.now();
      const { data } = unlockResult.parse(await call("/contents/unlock", input));
      unlockToken = data.unlockToken;
      expiresAt = Math.min(startedAt + data.expiresInSeconds * 1000, accessExpiresAt);
    }
    if ((assetRequest || (!reading && !unlocking)) && !supplied) return json({ code: "MEMORY_VIEW_EXPIRED", error: "Your poster access expired." }, 403);
    if (card.hasPin !== Boolean(unlockToken)) return reading && !assetRequest
      ? json({ state: "locked" }) : json({ code: "MEMORY_VIEW_EXPIRED", error: "Unlock this Memory first." }, 403);

    async function readCurrent() {
      const contents = readMemoryContents(await call("/contents"), cardId);
      if (contents.template?.id !== templateId || contents.template?.templateVersion !== templateVersion || !contents.revision) {
        throw new GuestOrderUpstreamError(409);
      }
      return contents;
    }
    async function resolveSignature(contents: Awaited<ReturnType<typeof readCurrent>>) {
      const official = memorySignatureAsset(contents.template, contents.signatureArtwork, expiresAt, "owner");
      if (official || card?.status !== "PENDING" || !orderId) return official;
      try {
        if (!accessChecked && await checkEditAccess() !== "ready") return;
        const ring = readOrderRings(orderPayload).find(({ id }) => id === card.ringItemId);
        const kind = ring?.personalizationPackage;
        if (!ring?.memoryEnabled || !isDigitalSignatureService(kind)) return;
        const startedAt = Date.now();
        const placement = await readOrder(`/orders/${orderId}/items/${ring.id}/placement`);
        if (!placement.ok) return;
        const { preview, sourceId } = readDesignPlacement(await placement.json(), ring.id, ring.currentVersionId);
        if (!preview) return;
        const base = `/memora-personalization/personalization/${kind.toLowerCase()}/${orderId}`;
        const pathname = new URL(preview.svgUrl).pathname;
        if (!pathname.startsWith(`${base}/rings/${ring.currentVersionId}/`) &&
            (!sourceId || !pathname.startsWith(`${base}/selected/${sourceId}/`))) return;
        const asset = memorySignatureAsset(contents.template, {
          kind, svgUrl: preview.svgUrl, expiresAt: new Date(startedAt + preview.expiresInSeconds * 1000).toISOString(),
        }, expiresAt, "owner");
        if (asset) return { ...asset, view: { ...asset.view, draft: true as const },
          binding: `${asset.binding}/${ring.currentVersionId}/${preview.placementHash}` };
      } catch { /* The poster remains usable while the owner-only engraving is unavailable. */ }
    }
    async function present(contents: Awaited<ReturnType<typeof readCurrent>>) {
      const signature = (await resolveSignature(contents))?.view;
      if (expiresAt <= Date.now()) return attemptedSave
        ? json({ code: "MEMORY_POSTER_SAVED", error: "Your poster was saved. Unlock to view it again." }, 403)
        : json({ code: "MEMORY_VIEW_EXPIRED", error: "Your poster access expired." }, 403);
      const photoIds = new Set(memoryPhotoItems(contents, cardId).map(({ id }) => id));
      return json({ state: "ready", poster: projectMemoryPoster(contents, photoIds), revision: contents.revision,
        template: contents.template, ...(signature && { signature }),
        view: sealMemoryView({ cardId, sessionHash, expiresAt, unlockToken }, secret, scope), expiresAt });
    }
    const contents = await readCurrent();
    if (selection.signature) {
      const asset = await resolveSignature(contents);
      if (!asset) return json({ error: "Signature unavailable." }, 404);
      const svg = await readMemorySignature(asset, signal);
      if (!svg) return json({ error: "Signature unavailable." }, 404);
      const latest = await readCurrent();
      const current = await resolveSignature(latest);
      if (current?.binding !== asset.binding || asset.view.expiresAt <= Date.now()) return json({ error: changed }, 409);
      return privateMemorySignatureResponse(svg);
    }
    if (selection.photo) {
      const row = contents.items.find(({ id }) => id === selection.photo);
      const photo = row && sharedMemoryPhoto(row, cardId);
      if (!photo) return json({ error: "This photo is unavailable." }, 404);
      const image = await readPrivateMemoryPhoto(photo, signal);
      const latest = await readCurrent();
      if (!image || latest.revision !== contents.revision || expiresAt <= Date.now()) return json({ error: changed }, 409);
      return privateMemoryPhotoResponse(image);
    }
    if (reading || unlocking) return present(contents);

    const form = await readForm(request);
    const meta = form?.get("changes");
    let raw: unknown;
    try { if (typeof meta === "string" && meta.length <= 20_000) raw = JSON.parse(meta); } catch { /* validation below */ }
    const change = memoryPosterChange.safeParse(raw).data;
    if (!form || !change) return json({ error: "Review the poster fields and photo sizes." }, 400);
    if (change.templateId !== templateId || change.templateVersion !== templateVersion || change.revision !== contents.revision) return json({ error: changed }, 409);
    const invalid = validatePosterChanges(change, layout);
    if (invalid) return json({ error: "Review the text length and photo positions.", field: invalid.field }, 400);
    const uploads = new Map<string, string>();
    for (const [slot, photo] of Object.entries(change.photos)) {
      if (!photo?.replace) continue;
      const file = form.get(slot);
      const image = file instanceof File ? await readRasterImage({
        body: file.stream(), headers: new Headers({ "Content-Type": file.type, "Content-Length": String(file.size) }),
      }, maxMemoryPhotoBytes, true) : null;
      if (!image) return json({ field: slot, error: "This photo could not be read. Export it again as JPG, PNG or WebP." }, 422);
      const fileName = memoryPhotoNames[image.contentType];
      const upload = memoryPhotoUploadOffer(await call("/media/initiate", { fileName, fileSize: image.bytes.length, contentType: image.contentType }), cardId, fileName);
      const stored = await fetch(upload.url.href, { method: "PUT", body: image.bytes as Uint8Array<ArrayBuffer>, headers: { "Content-Type": image.contentType },
        credentials: "omit", redirect: "error", cache: "no-store", signal });
      void stored.body?.cancel().catch(() => undefined);
      if (!stored.ok) return json({ error: "A photo could not be uploaded. Try again." }, 502);
      uploads.set(slot, upload.assetKey);
    }
    if (expiresAt <= Date.now() || (await readCurrent()).revision !== change.revision) return json({ error: changed }, 409);
    const items = updateMemoryPosterRows(contents, change, uploads);
    if (!items) return json({ error: "This change could not preserve the existing memories. Reload the editor before trying again." }, 409);
    if (!Object.keys(change.text).length && !Object.keys(change.photos).length) return present(contents);
    attemptedSave = true;
    try {
      await call("/contents", { items, expectedRevision: change.revision }, "PUT");
    } catch (cause) {
      if (cause instanceof GuestOrderUpstreamError && cause.status < 500) throw cause;
      // The write may have committed despite a lost response. Verify it without reissuing it.
    }
    const saved = await readCurrent();
    if (saved.revision === change.revision || !matchesMemoryPosterChanges(saved, change, items)) throw new Error("Unconfirmed poster save");
    return present(saved);
  } catch (error) {
    if (error instanceof GuestOrderUpstreamError) {
      if (error.status === 401) return json({ error: "Sign in again to continue." }, 401);
      if ([403, 404].includes(error.status)) return json({ error: "This Memory is unavailable or needs to be unlocked again." }, error.status);
      if (error.status === 409) return json({ error: changed }, 409);
      if (error.status === 429) return json({ error: "Please wait before trying again." }, 429);
      if (error.status === 400 && unlocking) return json({ error: "The PIN was rejected. Check it and try again." }, 422);
      const field = /^MEMORY_FIELD_TOO_LONG:([a-zA-Z][a-zA-Z0-9_]{0,63})$/.exec(error.code ?? "")?.[1];
      if (field && error.status === 400) return json({ error: "One field is too long for this template.", field }, 400);
    }
    return json({ ...(attemptedSave && { code: "MEMORY_POSTER_SAVE_UNVERIFIED" }),
      error: attemptedSave ? "The server could not verify the saved poster. Your edits are still here."
        : reading || unlocking ? "The poster could not be opened. Try again." : "The poster could not be saved. Your edits are still here." }, 502);
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
