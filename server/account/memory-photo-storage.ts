import { z } from "zod";
import type { readMemoryContents } from "../../lib/memory-notes.ts";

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
