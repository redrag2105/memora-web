import { z } from "zod";
import { soundwaveDuration } from "./account-soundwave.ts";

const style = z.enum(["CLASSIC", "HAIRLINE", "OSCILLOSCOPE"]);
const timing = z.object({
  durationMs: soundwaveDuration,
  segmentStartMs: z.int().nonnegative(),
  segmentDurationMs: z.literal(3000),
});
const fitsDuration = ({ durationMs, segmentStartMs, segmentDurationMs }: z.output<typeof timing>) =>
  segmentStartMs <= durationMs - segmentDurationMs;

const wavecodeResponse = z.object({
  statusCode: z.literal(200),
  data: timing.extend({
    status: z.literal("READY"),
    currentStyle: style,
    acceptedStyle: style.nullable(),
    rawAudioUrl: z.unknown().optional(),
    styles: z.array(z.object({ code: style, generated: z.boolean().default(false) })).min(1).max(3),
  }).refine(fitsDuration),
});
const sourceSummary = z.discriminatedUnion("state", [
  timing.extend({ state: z.literal("ready"), style, styleAccepted: z.boolean(), playbackUrl: z.url().optional() }).refine(fitsDuration),
  z.object({ state: z.literal("unavailable") }),
]);

export const accountSoundwaveSourceViewSchema = z.object({
  orderId: z.uuid(), ringId: z.uuid(), versionId: z.uuid(), source: sourceSummary, sharedSource: z.literal(true).optional(),
});

export function soundwaveSourceScope(
  { bindingMode, ringItemIds }: { bindingMode: "SHARED" | "SEPARATE" | "N/A"; ringItemIds: string[] },
  rings: readonly { id: string; personalizationPackage?: string }[],
) {
  if (bindingMode !== "SHARED") return ringItemIds.length === 1 ? "individual" : null;
  return ringItemIds.length === 2 && rings.length === 2 &&
    rings.every(({ id, personalizationPackage }) => personalizationPackage === "SOUNDWAVE" && ringItemIds.includes(id))
    ? "shared" : null;
}

export function readSoundwaveSourceSummary(payload: unknown, storageOrigin?: string | null): z.output<typeof sourceSummary> {
  const data = wavecodeResponse.safeParse(payload).data?.data;
  if (!data || new Set(data.styles.map(({ code }) => code)).size !== data.styles.length) return { state: "unavailable" };
  const selectedStyle = data.acceptedStyle ?? data.currentStyle;
  if (!data.styles.some(({ code, generated }) => code === selectedStyle && generated)) return { state: "unavailable" };
  const audio = storageOrigin && typeof data.rawAudioUrl === "string" ? URL.parse(data.rawAudioUrl) : null;
  const playbackUrl = audio && audio.origin === storageOrigin && !audio.username && !audio.password && !audio.hash ? audio.href : undefined;

  return {
    state: "ready",
    durationMs: data.durationMs,
    segmentStartMs: data.segmentStartMs,
    segmentDurationMs: data.segmentDurationMs,
    style: selectedStyle,
    styleAccepted: data.acceptedStyle !== null,
    ...(playbackUrl && { playbackUrl }),
  };
}
