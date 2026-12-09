import { z } from "zod";
import { ringDraftQuery } from "./account-ring-draft.ts";
import { isPrivatePersonalizationImage } from "./account-design-review.ts";

const versionId = z.string().regex(/^v\d{1,4}$/);
const shape = z.enum(["NATURAL", "CIRCLE", "HEART", "SQUARE"]);
const crop = z.object({ shape, offsetX: z.number().min(-1).max(1), offsetY: z.number().min(-1).max(1), zoom: z.number().min(1).max(3) });
const preview = z.url().refine((url) => isPrivatePersonalizationImage(url, ".png")).nullish().catch(undefined);
const artworkVersion = crop.extend({ versionId, createdAt: z.iso.datetime({ offset: true }), previewPngUrl: preview,
  previewSvgUrl: z.url().refine((url) => isPrivatePersonalizationImage(url, ".svg")).nullish().catch(undefined) });
const artwork = z.object({
  status: z.literal("READY"), currentVersionId: versionId, acceptedVersionId: versionId.nullish(),
  baseImageUrl: preview, versions: z.array(artworkVersion).min(1).max(10),
});
export const fingerprintFrames = z.array(z.object({
  code: shape, name: z.string().trim().min(1).max(100),
})).min(1).max(4);
export const customerFingerprintArtwork = artwork.omit({ baseImageUrl: true, status: true }).extend({
  frames: fingerprintFrames.optional(), canCrop: z.boolean(), writable: z.boolean(), shared: z.boolean(),
});
export const customerFingerprintAction = z.discriminatedUnion("action", [
  ringDraftQuery.extend({ action: z.literal("crop"), crop }),
  ringDraftQuery.extend({ action: z.literal("accept"), artworkVersionId: versionId, createdAt: artworkVersion.shape.createdAt }),
]);

export function readCustomerFingerprintArtwork(payload: unknown) {
  const { data } = z.object({ statusCode: z.literal(200), data: artwork }).parse(payload);
  const ids = new Set(data.versions.map(({ versionId }) => versionId));
  if (ids.size !== data.versions.length || !ids.has(data.currentVersionId) ||
      (data.acceptedVersionId && !ids.has(data.acceptedVersionId))) throw new Error("Unexpected artwork version");
  return data;
}

export function readFingerprintFrames(payload: unknown) {
  const { data } = z.object({ statusCode: z.literal(200), data: z.object({ shapes: fingerprintFrames }) }).parse(payload);
  if (new Set(data.shapes.map(({ code }) => code)).size !== data.shapes.length) throw new Error("Unexpected fingerprint frames");
  return data.shapes;
}
