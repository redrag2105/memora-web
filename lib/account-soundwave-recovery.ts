import { z } from "zod";
import { soundwavePlacementCheckQuery } from "./account-placement-check.ts";
import { soundwaveDuration } from "./account-soundwave.ts";
import { privateRecording } from "./personalization-audio.ts";

export const soundwaveRecoveryQuery = soundwavePlacementCheckQuery.omit({ package: true });
const segmentStartMs = z.int().min(0).max(27_000);
const revision = z.string().regex(/^[a-f0-9]{64}$/);
export const soundwaveRecoveryInput = soundwaveRecoveryQuery.extend({ revision, segmentStartMs });
export const soundwaveRecoveryContext = z.object({ durationMs: soundwaveDuration, segmentStartMs, revision, recording: privateRecording.optional() })
  .refine((value) => value.segmentStartMs + 3000 <= value.durationMs);

const processingStatus = z.enum(["PROCESSING_FAILED", "ACCEPTED", "PROCESSING", "READY"]);
const source = z.object({
  statusCode: z.literal(200),
  data: z.object({
    status: processingStatus, durationMs: soundwaveDuration, segmentStartMs, segmentDurationMs: z.literal(3000),
    acceptedStyle: z.null(),
  }).refine((value) => value.segmentStartMs + value.segmentDurationMs <= value.durationMs),
});

export function readSoundwaveRecoverySource(payload: unknown) {
  return source.safeParse(payload).data?.data;
}
