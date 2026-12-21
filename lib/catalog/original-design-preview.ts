import { z } from "zod";
import { atelierCreativeSchema } from "./atelier-creative-state.ts";

export const previewRevisionLimit = 12;
const briefSnapshot = z.strictObject({
  creative: atelierCreativeSchema,
  legacy: z.record(z.string(), z.string().max(180)),
});
export const previewJobSchema = z.strictObject({
  designId: z.uuid(),
  id: z.uuid(),
  parentId: z.uuid().optional(),
  brief: briefSnapshot,
  refinements: z.array(z.uuid()).max(16).optional(),
});
const previewRevision = previewJobSchema.extend({
  status: z.literal("succeeded"),
  artifact: z.strictObject({ kind: z.literal("demo-image"), id: z.literal("atelier-sketch") }),
});
export const originalPreviewSchema = z.strictObject({
  revisions: z.array(previewRevision).max(previewRevisionLimit),
  selectedId: z.uuid().optional(),
}).refine(({ revisions, selectedId }) => {
  const seen = new Set<string>();
  for (const { id, parentId } of revisions) {
    if (seen.has(id) || (parentId && !seen.has(parentId))) return false;
    seen.add(id);
  }
  return !selectedId || seen.has(selectedId);
});

export type PreviewJob = z.infer<typeof previewJobSchema>;
export type PreviewRevision = z.infer<typeof previewRevision>;
export type OriginalPreview = z.infer<typeof originalPreviewSchema>;
export type AtelierArtifact =
  | { kind: "reference-image"; id: string; src: string }
  | { kind: "demo-image"; id: "atelier-sketch" }
  | { kind: "concept-image"; id: string; src: string }
  | { kind: "generated-glb" | "catalog-model"; id: string; modelUrl: string };

export function finishPreview(previews: OriginalPreview, job: PreviewJob, result: PreviewRevision, activeDesign: string): OriginalPreview {
  if (job.designId !== activeDesign || result.designId !== job.designId || result.id !== job.id ||
    result.parentId !== job.parentId || job.parentId !== previews.selectedId || previews.revisions.length >= previewRevisionLimit ||
    previews.revisions.some(({ id }) => id === job.id)) return previews;
  return { revisions: [...previews.revisions, { ...job, status: result.status, artifact: result.artifact }], selectedId: job.id };
}

export async function simulateDesignPreview(job: PreviewJob, signal: AbortSignal, fail: boolean): Promise<PreviewRevision> {
  if (process.env.NODE_ENV !== "development") throw new Error("Preview generation is unavailable.");
  await new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const cancel = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", cancel); resolve(); }, 1200);
    signal.addEventListener("abort", cancel, { once: true });
  });
  if (fail) throw new Error("The preview simulation was interrupted.");
  return { ...job, status: "succeeded", artifact: { kind: "demo-image", id: "atelier-sketch" } };
}
