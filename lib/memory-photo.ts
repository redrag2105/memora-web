import { z } from "zod";

const id = z.uuid().transform((value) => value.toLowerCase());
export const memoryPhotoReview = z.string().regex(/^[a-f0-9]{64}$/);
export const memoryPhotoQuery = z.strictObject({ card: id, image: id.optional() });
export const memoryPhotoView = z.discriminatedUnion("state", [
  z.object({ state: z.literal("empty"), cardId: id, snapshot: memoryPhotoReview }),
  z.object({ state: z.literal("photo"), cardId: id, photoId: id }),
  z.object({ state: z.literal("unavailable"), cardId: id }),
]);
export const maxMemoryPhotoBytes = 8 * 1024 * 1024;
