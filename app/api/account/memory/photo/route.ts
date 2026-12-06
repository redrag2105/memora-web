import { createHmac, timingSafeEqual } from "node:crypto";
import { maxMemoryPhotoBytes, memoryPhotoQuery, memoryPhotoReview } from "../../../../../lib/memory-photo.ts";
import { readOwnedMemoryCard } from "../../../../../lib/memory-cards.ts";
import { readMemoryContents, readMemoryNoteWrite } from "../../../../../lib/memory-notes.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { memoryPhotoNames, memoryPhotoUploadOffer, singleMemoryPhoto } from "../../../../../server/account/memory-photo-storage.ts";
import { readRasterImage } from "../../../../../server/account/raster-image.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { GuestOrderUpstreamError, guestOrdersJson as json } from "../../../../../server/guest/orders-http.ts";

const unavailable = "Photos are temporarily unavailable. Check the card again.";
const uncertain = "The photo could not be confirmed. Check the card before trying again.";
const changed = "This card or its contents changed. Refresh the card before adding a photo.";
const missing = "This Memory card or photo is unavailable.";
const signIn = "Sign in to view or add photos.";

async function handle(request: Request, write: boolean) {
  const config = getAccountConfig();
  if (!config) return json({ error: missing }, 404);
  const url = new URL(request.url);
  if (write && request.headers.get("Origin") !== (config.origin ?? url.origin)) return json({ error: "This request could not be verified." }, 403);
  const selection = memoryPhotoQuery.safeParse(Object.fromEntries(url.searchParams)).data;
  if (!selection || url.searchParams.size !== (selection.image ? 2 : 1) || (write && selection.image)) {
    return json({ error: "Select a valid Memory card." }, 400);
  }
  const review = memoryPhotoReview.safeParse(request.headers.get("X-Memory-Photo-Review")).data;
  if (write && !review) return json({ error: changed }, 400);
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return json({ error: signIn }, 401);
  const cardId = selection.card;
  const { secret, baseUrl } = config;
  const { accessToken, accessExpiresAt } = session;
  const base = `${baseUrl}/memory/cards/${cardId}`;
  const bearer = `Bearer ${accessToken}`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(38_000)]);
  async function call(suffix = "", method: "GET" | "POST" | "PUT" = "GET", body?: object) {
    if (accessExpiresAt <= Date.now()) throw new GuestOrderUpstreamError(401);
    const response = await fetch(base + suffix, {
      method, body: body && JSON.stringify(body),
      headers: { Accept: "application/json", Authorization: bearer, ...(body && { "Content-Type": "application/json" }) },
      credentials: "omit", redirect: "error", cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(7000)]),
    });
    if (response.status === 200) return response.json() as Promise<unknown>;
    void response.body?.cancel().catch(() => undefined);
    throw new GuestOrderUpstreamError(response.ok ? 502 : response.status);
  }
  async function verifyCard() {
    const card = readOwnedMemoryCard(await call(), cardId);
    if (!card) throw new GuestOrderUpstreamError(404);
    if (card.status !== "ACTIVE" || card.hasPin || card.isLocked) throw new GuestOrderUpstreamError(409);
  }
  async function contents() {
    return readMemoryContents(await call("/contents"), cardId);
  }
  function seal(revision: string) {
    return createHmac("sha256", secret).update(JSON.stringify(["memory-first-photo", bearer, cardId, revision])).digest();
  }
  const photoView = (photoId: string) => json({ state: "photo", cardId, photoId });

  try {
    await verifyCard();
    const current = await contents();
    if (!write) {
      const stored = singleMemoryPhoto(current, cardId);
      if (selection.image) {
        if (stored?.id !== selection.image || !stored.url) return json({ error: missing }, 404);
        const response = await fetch(stored.url.href, {
          credentials: "omit", redirect: "error", cache: "no-store",
          signal: AbortSignal.any([signal, AbortSignal.timeout(14_000)]),
        });
        if (response.status !== 200 || response.headers.has("Content-Encoding")) {
          void response.body?.cancel().catch(() => undefined);
          return json({ error: unavailable }, 502);
        }
        const raster = await readRasterImage(response, maxMemoryPhotoBytes);
        if (!raster || !stored.key.endsWith("/" + memoryPhotoNames[raster.contentType])) return json({ error: unavailable }, 502);
        const latest = await contents();
        await verifyCard();
        const photo = singleMemoryPhoto(latest, cardId);
        if (latest.revision !== current.revision || photo?.id !== stored.id || photo.key !== stored.key) return json({ error: changed }, 409);
        return new Response(raster.bytes as Uint8Array<ArrayBuffer>, { headers: {
          "Content-Type": raster.contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
          "Cross-Origin-Resource-Policy": "same-origin", "Referrer-Policy": "no-referrer",
        } });
      }
      if (stored) return photoView(stored.id);
      if (current.items.length) return json({ state: "unavailable", cardId });
      if (!current.revision) return json({ error: unavailable }, 502);
      return json({ state: "empty", cardId, snapshot: seal(current.revision).toString("hex") });
    }
    if (!review || current.items.length || !current.revision || !timingSafeEqual(Buffer.from(review, "hex"), seal(current.revision))) {
      return json({ error: changed }, 409);
    }
    const raster = await readRasterImage(request, maxMemoryPhotoBytes);
    if (!raster) return json({ error: "Select a JPG, PNG or WebP image up to 8 MB." }, 422);
    const filename = memoryPhotoNames[raster.contentType];
    const offer = memoryPhotoUploadOffer(await call("/media/initiate", "POST", {
      fileName: filename, fileSize: raster.bytes.length, contentType: raster.contentType,
    }), cardId, filename);
    const storage = await fetch(offer.url.href, {
      method: "PUT", headers: { "Content-Type": raster.contentType }, body: raster.bytes as Uint8Array<ArrayBuffer>,
      credentials: "omit", redirect: "error", cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(14_000)]),
    });
    void storage.body?.cancel().catch(() => undefined);
    if (!storage.ok) return json({ error: unavailable }, 502);
    const latest = await contents();
    await verifyCard();
    if (latest.revision !== current.revision || latest.items.length) return json({ error: changed }, 409);
    let receipt: unknown, status: number | undefined;
    try {
      receipt = await call("/contents", "PUT", {
        expectedRevision: current.revision, items: [{ contentType: "IMAGE", assetKey: offer.assetKey, sortOrder: 0 }],
      });
    } catch (error) {
      status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    }
    if (status === 401) return json({ error: signIn }, 401);
    if (status === 409) return json({ error: changed }, 409);
    if (status === 429) return json({ error: "Wait before checking the photo again." }, 429);
    const saved = await contents();
    await verifyCard();
    const photo = singleMemoryPhoto(saved, cardId);
    if (!saved.revision || saved.revision === current.revision || !photo?.url || photo.key !== offer.assetKey) return json({ error: uncertain }, 502);
    if (receipt !== undefined) {
      const result = readMemoryNoteWrite(receipt, cardId);
      const written = singleMemoryPhoto(result, cardId);
      if (result.revision !== saved.revision || written?.id !== photo.id || written.key !== photo.key) return json({ error: uncertain }, 502);
    }
    return photoView(photo.id);
  } catch (error) {
    const status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    if (status === 401) return json({ error: signIn }, 401);
    if (status === 403 || status === 404) return json({ error: missing }, 404);
    if (status === 409) return json({ error: changed }, 409);
    if (status === 429) return json({ error: "Wait before checking the photo again." }, 429);
    return json({ error: write ? uncertain : unavailable }, 502);
  }
}

export function GET(request: Request) {
  return handle(request, false);
}

export function POST(request: Request) {
  return handle(request, true);
}
