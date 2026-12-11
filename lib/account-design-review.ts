import { z } from "zod";
import { ringDraftQuery } from "./account-ring-draft.ts";
import { privateRecording } from "./personalization-audio.ts";
import { soundwaveDuration } from "./account-soundwave.ts";

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const version = z.uuid();
const approval = { placementHash: hash };
export const designAction = z.discriminatedUnion("action", [
  ringDraftQuery.extend({ action: z.literal("open") }),
  ringDraftQuery.extend({ action: z.literal("discard") }),
  ringDraftQuery.extend({ action: z.literal("submit"), ...approval }),
  ringDraftQuery.extend({ action: z.literal("confirm"), ...approval }),
]);
export type DesignAction = z.infer<typeof designAction>;

const storage = "https://storage.memora.style";
export function isPrivatePersonalizationImage(value: string, extension: ".png" | ".svg") {
  const url = URL.parse(value);
  return url?.origin === storage && !url.username && !url.password && !url.hash &&
    url.pathname.startsWith("/memora-personalization/") && url.pathname.endsWith(extension) &&
    url.searchParams.has("X-Amz-Signature");
}
const signedSvg = z.url().refine((url) => isPrivatePersonalizationImage(url, ".svg"));
export const designPreview = z.object({
  svgUrl: signedSvg, expiresInSeconds: z.int().positive().max(300), ringItemVersionId: version, placementHash: hash,
});
const placementResponse = z.object({ statusCode: z.literal(200), data: z.object({
  ringItemId: version, ringItemVersionId: version, versionStatus: z.string(),
  sourceId: version.optional(),
  placement: z.object({ placementHash: hash, segmentStartMs: z.int().nonnegative().optional(), waveStyle: z.string().optional(),
    sizeMm: z.number().positive().optional(), rotationDeg: z.number().optional(), surfaceType: z.string().optional(),
  }).nullish(),
  preview: designPreview.optional().catch(undefined),
}) });
export const designSoundwaveSettings = z.object({ segmentStartMs: z.int().min(0).max(27000), waveStyle: z.enum(["CLASSIC", "HAIRLINE", "OSCILLOSCOPE"]) });
export const designPreviewView = z.object({ preview: designPreview.optional(), soundwave: designSoundwaveSettings.optional(),
  fingerprint: z.object({ sizeMm: z.number().positive(), rotationDeg: z.number().optional() }).optional(),
  durationMs: soundwaveDuration.optional(), recording: privateRecording.optional(),
});
export const designActionResult = z.object({ version: version });

export function readDesignPlacement(payload: unknown, ring: string, expectedVersion: string, status?: string) {
  const { data } = placementResponse.parse(payload);
  if (data.ringItemId !== ring || data.ringItemVersionId !== expectedVersion ||
      (status !== undefined && data.versionStatus !== status)) throw new Error("Unexpected engraving placement");
  const { placement, preview, sourceId } = data;
  return {
    preview: preview?.ringItemVersionId === expectedVersion && preview.placementHash === placement?.placementHash ? preview : undefined,
    sourceId, placement,
  };
}

const transition = z.object({ statusCode: z.literal(200), data: z.object({
  ringItemId: version, ringItemVersionId: version, status: z.string().optional(),
  parentVersionId: version.optional(), confirmedAt: z.iso.datetime({ offset: true }).optional(),
}) });

export function readDesignTransition(payload: unknown, selection: { ring: string; version: string },
    expected: "DRAFT" | "DISCARDED" | "READY_FOR_REVIEW" | "SUBMITTED" | "CONFIRMED", parent?: string) {
  const { data } = transition.parse(payload);
  const { ringItemId, ringItemVersionId, parentVersionId } = data;
  const matchesStatus = expected === "CONFIRMED" ? Boolean(data.confirmedAt)
    : data.status === expected || (expected === "SUBMITTED" && data.status === "IN_REVIEW");
  if (ringItemId !== selection.ring || !matchesStatus ||
      (expected === "DRAFT" ? ringItemVersionId === selection.version || parentVersionId !== selection.version
        : ringItemVersionId !== selection.version) ||
      (expected === "DISCARDED" && (!parent || parent === selection.version || parentVersionId !== parent))) {
    throw new Error("Unexpected design transition");
  }
  return expected === "DISCARDED" ? parentVersionId! : ringItemVersionId;
}
