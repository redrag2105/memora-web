import { z } from "zod";
import { type ShapeAttempt, shapeArtifactSchema } from "./original-shape-session.ts";

export type ShapeGenerationMode = "disabled" | "fixture" | "meshy";
export const meshyPromptLimit = 800;
export const referenceByteLimit = 2 * 1024 * 1024;
export const generatedGlbByteLimit = 24 * 1024 * 1024;
export const shapeAvailability = z.object({ available: z.boolean(), message: z.string().optional() });
export const shapeAvailabilityPath = (designId: string) => `/api/studio/generation/${designId}/availability`;
export const generationResponse = z.strictObject({
  phase: z.enum(["submitting", "queued", "generating", "retrieving", "succeeded", "failed", "cancelled", "uncertain"]),
  retryAfter: z.number().int().min(2).max(60).optional(),
  artifact: shapeArtifactSchema.options[4].optional(),
  message: z.string().max(200).optional(),
});
export type GenerationResponse = z.infer<typeof generationResponse>;

export function shapeGenerationPath(entry: Pick<ShapeAttempt, "designId" | "id">) {
  return `/api/studio/generation/${entry.designId}/${entry.id}`;
}

export function originalShapeModelPath(entry: ShapeAttempt) {
  if (entry.artifact?.kind === "fixture-glb") return `/qa/geometry/model/${entry.artifact.fixture}`;
  if (entry.artifact?.kind === "generated-glb") return `${shapeGenerationPath(entry)}?artifact=1`;
}

export function originalShapeProvenance(entry: ShapeAttempt) {
  return entry.artifact?.kind === "fixture-glb" ? "Development fixture" :
    entry.artifact?.kind === "generated-glb" ? "Development provider" : undefined;
}
