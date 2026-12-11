import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { maxMemoryPhotoBytes, memoryPhotoQuery, memoryPhotoReview } from "../../../../../lib/memory-photo.ts";
import { readOwnedMemoryCard } from "../../../../../lib/memory-cards.ts";
import { readMemoryContents, readMemoryNoteWrite, readPreservableMemory } from "../../../../../lib/memory-notes.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { memoryPhotoNames, memoryPhotoUploadOffer, privateMemoryPhotoResponse, readPrivateMemoryPhoto, sharedMemoryPhoto } from "../../../../../server/account/memory-photo-storage.ts";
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
    const response = await fetchFromGateway(base + suffix, {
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
    return createHmac("sha256", secret).update(JSON.stringify(["memory-append-photo", bearer, cardId, revision])).digest();
  }
  const photoView = (photoId: string) => json({ state: "photo", cardId, photoId });

  try {
    await verifyCard();
    const current = await contents();
    if (selection.image) {
      const findPhoto = ({ items }: typeof current) => {
        const item = items.find(({ id }) => id === selection.image);
        return item && sharedMemoryPhoto(item, cardId);
      };
      const stored = findPhoto(current);
      if (!stored) return json({ error: missing }, 404);
      const raster = await readPrivateMemoryPhoto(stored, AbortSignal.any([signal, AbortSignal.timeout(14_000)]));
      if (!raster) return json({ error: unavailable }, 502);
      const latest = await contents();
      await verifyCard();
      if (latest.revision !== current.revision || findPhoto(latest)?.key !== stored.key) return json({ error: changed }, 409);
      return privateMemoryPhotoResponse(raster);
    }
    const preserved = readPreservableMemory(current);
    if (!write) {
      if (preserved?.appendOrder === undefined) return json({ state: "unavailable", cardId });
      return json({ state: "ready", cardId, snapshot: seal(preserved.revision).toString("hex"),
        existingPhotos: preserved.rows.filter(({ contentType, status }) => contentType === "IMAGE" && status === "ACTIVE").length });
    }
    if (!review || preserved?.appendOrder === undefined || !timingSafeEqual(Buffer.from(review, "hex"), seal(preserved.revision))) {
      return json({ error: changed }, 409);
    }
    const raster = await readRasterImage(request, maxMemoryPhotoBytes);
    if (!raster) return json({ error: "Select a JPG, PNG or WebP image up to 8 MB." }, 422);
    const filename = memoryPhotoNames[raster.contentType];
    const offer = memoryPhotoUploadOffer(await call("/media/initiate", "POST", {
      fileName: filename, fileSize: raster.bytes.length, contentType: raster.contentType,
    }), cardId, filename);
    if (preserved.rows.some((row) => row.contentType === "IMAGE" && row.assetKey === offer.assetKey)) {
      return json({ error: unavailable }, 502);
    }
    const storage = await fetch(offer.url.href, {
      method: "PUT", headers: { "Content-Type": raster.contentType }, body: raster.bytes as Uint8Array<ArrayBuffer>,
      credentials: "omit", redirect: "error", cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(14_000)]),
    });
    void storage.body?.cancel().catch(() => undefined);
    if (!storage.ok) return json({ error: unavailable }, 502);
    const latest = await contents();
    await verifyCard();
    const latestPreserved = readPreservableMemory(latest);
    if (latestPreserved?.revision !== preserved.revision || !isDeepStrictEqual(latestPreserved.rows, preserved.rows)) {
      return json({ error: changed }, 409);
    }
    const items = [...preserved.rows, { contentType: "IMAGE", status: "ACTIVE", title: undefined, textContent: undefined,
      sortOrder: preserved.appendOrder, assetKey: offer.assetKey }];
    let receipt: unknown, status: number | undefined;
    try {
      receipt = await call("/contents", "PUT", {
        expectedRevision: preserved.revision, items,
      });
    } catch (error) {
      status = error instanceof GuestOrderUpstreamError ? error.status : undefined;
    }
    if (status === 401) return json({ error: signIn }, 401);
    if (status === 409) return json({ error: changed }, 409);
    if (status === 429) return json({ error: "Wait before checking the photo again." }, 429);
    const saved = await contents();
    await verifyCard();
    const matches = (value: typeof current) => {
      const after = readPreservableMemory(value);
      return after && after.revision !== preserved.revision && isDeepStrictEqual(after.rows, items);
    };
    const photo = saved.items.find(({ assetKey }) => assetKey === offer.assetKey);
    if (!photo || !matches(saved) || !sharedMemoryPhoto(photo, cardId)) return json({ error: uncertain }, 502);
    if (receipt !== undefined) {
      const result = readMemoryNoteWrite(receipt, cardId);
      if (!matches(result) || result.revision !== saved.revision ||
          !result.items.some(({ id, assetKey }) => id === photo.id && assetKey === offer.assetKey)) return json({ error: uncertain }, 502);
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
