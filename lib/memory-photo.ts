import { z } from "zod";

const id = z.uuid().transform((value) => value.toLowerCase());
export const memoryPhotoReview = z.string().regex(/^[a-f0-9]{64}$/);
export const memoryPhotoQuery = z.strictObject({ card: id, image: id.optional() });
export const memoryPhotoView = z.discriminatedUnion("state", [
  z.object({ state: z.literal("ready"), cardId: id, snapshot: memoryPhotoReview, existingPhotos: z.int().nonnegative() }),
  z.object({ state: z.literal("photo"), cardId: id, photoId: id }),
  z.object({ state: z.literal("unavailable"), cardId: id }),
]);
export const maxMemoryPhotoBytes = 8 * 1024 * 1024;

export function memoryPhotoContentType(bytes: Uint8Array) {
  if ([0xff, 0xd8, 0xff].every((byte, index) => bytes[index] === byte)) return "image/jpeg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return "image/png";
  const text = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "image/webp";
}

export const memoryMediaViewToken = z.string().regex(/^[A-Za-z0-9_-]{30,650}$/);
export const memoryPhotoGallery = z.object({
  view: memoryMediaViewToken,
  items: z.array(z.object({ id: z.uuid(), title: z.string().max(400).optional() })).min(1).max(200),
});

export function memoryPhotoKeyType(assetKey: unknown, cardId: string) {
  const prefix = `memories/${cardId}/`;
  if (typeof assetKey !== "string" || assetKey.length > 1024 || !assetKey.startsWith(prefix) ||
      assetKey.slice(prefix.length).split("/").some((part) => !/^[A-Za-z0-9._-]+$/.test(part) || part === "." || part === "..")) return;
  const extension = /\.(jpg|jpeg|png|webp)$/i.exec(assetKey)?.[1].toLowerCase();
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (extension === "png") return "image/png";
  if (extension === "webp") return "image/webp";
}
