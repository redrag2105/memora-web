import { z } from "zod";
import { maxMemoryPhotoBytes, memoryPhotoKeyType } from "../../lib/memory-photo.ts";
import type { readMemoryContents } from "../../lib/memory-notes.ts";
import { readRasterImage } from "./raster-image.ts";

const origin = "https://storage.memora.style";
const storageBucket = "memora-memory";
const keyPrefix = (cardId: string) => `memories/${cardId}/`;
export const memoryPhotoNames = { "image/jpeg": "photo.jpg", "image/png": "photo.png", "image/webp": "photo.webp" } as const;
const envelope = z.object({ statusCode: z.literal(200), data: z.object({
  assetKey: z.string(), uploadUrl: z.string().max(2048), expiresAt: z.iso.datetime({ offset: true }),
}) });

function isPhotoKey(assetKey: unknown, cardId: string): assetKey is string {
  const prefix = keyPrefix(cardId);
  return typeof assetKey === "string" && assetKey.startsWith(prefix) &&
    /^\d{13}-[a-f0-9]{8}\/photo\.(jpg|png|webp)$/.test(assetKey.slice(prefix.length));
}

function signedPhotoUrl(value: unknown, assetKey: string) {
  const url = typeof value === "string" && value.length <= 2048 ? URL.parse(value) : null;
  if (!url || url.origin !== origin || url.pathname !== `/${storageBucket}/${assetKey}` ||
      url.hash || url.username || url.password) return;
  const query = url.searchParams;
  const fields = ["X-Amz-Algorithm", "X-Amz-Signature", "X-Amz-Date", "X-Amz-Expires"];
  if (fields.some((key) => query.getAll(key).length !== 1) || query.get("X-Amz-Algorithm") !== "AWS4-HMAC-SHA256" ||
      !/^[a-f0-9]{64}$/.test(query.get("X-Amz-Signature") ?? "")) return;
  const stamp = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(query.get("X-Amz-Date") ?? "");
  const expires = query.get("X-Amz-Expires") ?? "";
  if (!stamp || !/^[1-9]\d{0,2}$/.test(expires) || Number(expires) > 900) return;
  const [, year, month, day, hour, minute, second] = stamp;
  const signedAt = Date.parse(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`);
  const now = Date.now();
  if (!Number.isFinite(signedAt) || signedAt > now + 10_000 || signedAt + Number(expires) * 1000 <= now) return;
  return url;
}

export function memoryPhotoUploadOffer(payload: unknown, cardId: string, filename: string) {
  const { data } = envelope.parse(payload);
  const ttl = Date.parse(data.expiresAt) - Date.now();
  const url = isPhotoKey(data.assetKey, cardId) && data.assetKey.endsWith("/" + filename) &&
    ttl > 0 && ttl <= 910_000 ? signedPhotoUrl(data.uploadUrl, data.assetKey) : undefined;
  if (!url) throw new Error("Unexpected Memory photo upload offer");
  return { assetKey: data.assetKey, url };
}

export function singleMemoryPhoto(contents: ReturnType<typeof readMemoryContents>, cardId: string) {
  const [item] = contents.items;
  if (contents.items.length !== 1 || item.contentType !== "IMAGE" || item.status !== "ACTIVE" || item.sortOrder !== 0 ||
      !isPhotoKey(item.assetKey, cardId)) return;
  return { id: item.id, key: item.assetKey, url: signedPhotoUrl(item.assetUrl, item.assetKey) };
}

export function sharedMemoryPhoto(
  item: ReturnType<typeof readMemoryContents>["items"][number],
  cardId: string,
) {
  if (item.contentType !== "IMAGE" || item.status !== "ACTIVE" || typeof item.assetKey !== "string") return;
  const contentType = memoryPhotoKeyType(item.assetKey, cardId);
  if (!contentType) return;
  const url = signedPhotoUrl(item.assetUrl, item.assetKey);
  if (!url) return;
  return { key: item.assetKey, url, contentType };
}

export function memoryPhotoItems(contents: ReturnType<typeof readMemoryContents>, cardId: string) {
  return contents.items.filter((item) => sharedMemoryPhoto(item, cardId))
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map(({ id, title }) => ({ id, title: typeof title === "string" && title.length <= 400 && title.trim() ? title : undefined }));
}

export async function readPrivateMemoryPhoto(photo: NonNullable<ReturnType<typeof sharedMemoryPhoto>>, signal: AbortSignal) {
  const image = await fetch(photo.url.href, { cache: "no-store", credentials: "omit", redirect: "error", signal });
  const raster = image.status === 200 && !image.headers.has("Content-Encoding")
    ? await readRasterImage(image, maxMemoryPhotoBytes) : null;
  if (raster?.contentType === photo.contentType) return raster;
  if (!image.bodyUsed) void image.body?.cancel().catch(() => undefined);
}

export function privateMemoryPhotoResponse(raster: NonNullable<Awaited<ReturnType<typeof readPrivateMemoryPhoto>>>) {
  return new Response(raster.bytes as Uint8Array<ArrayBuffer>, { headers: {
    "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "Content-Type": raster.contentType,
    "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin",
  } });
}
