import { z } from "zod";
import { signatureBindingSchema } from "./mf01-configuration.ts";
import { isShapePrompt } from "./shape-guide.ts";

const id = signatureBindingSchema;
const text = z.string().trim().min(1).max(1200);
const preferences = z.strictObject({
  material: text.optional(), finish: text.optional(), gemstone: text.optional(), cut: text.optional(),
  dimensions: text.optional(), setting: text.optional(), placement: text.optional(), size: text.optional(),
  personalizationMentioned: z.boolean().optional(),
});
const question = z.strictObject({
  id, attribute: z.enum(["motif", "variation", "style", "silhouette", "band", "symmetry", "proportion", "detail", "reference", "refinement", "preserve"]),
  text, suggested: z.array(z.strictObject({ id, label: text, value: text })).max(8), acceptsCustom: z.boolean(),
});
const guideTurn = z.strictObject({
  turnId: id, reply: text, summary: text.optional(), deferred: preferences,
  shape: z.partialRecord(question.shape.attribute, text).optional(),
});
export const shapeGuidanceResult = z.discriminatedUnion("status", [
  guideTurn.extend({ status: z.literal("NEED_INFO"), questions: z.array(question).min(1).max(4) }),
  guideTurn.extend({ status: z.literal("READY"), prompt: text.refine(isShapePrompt) }),
  z.strictObject({ status: z.literal("error"), turnId: id, message: text, retryable: z.boolean() }),
]);
export type ShapeGuidanceResult = z.infer<typeof shapeGuidanceResult>;
export type ShapeGuidanceRequest = {
  ownerScope: string; designId: string; turnId: string; locale: "vi" | "en";
  shapeNote: string; answers: readonly { questionId: string; optionId?: string; text?: string }[];
  references: readonly { id: string; version: string }[];
  from?: { revisionId: string; artifactId: string };
};

export const studyView = z.enum(["front", "left", "right", "back", "top", "bottom", "inner", "hero"]);
const mediaRevision = z.strictObject({ id, version: id });
const imageStudy = mediaRevision.extend({ kind: z.enum(["reference", "concept", "view"]), view: studyView.optional() })
  .refine((image) => image.kind !== "view" || image.view !== undefined);
export type StudyImage = z.infer<typeof imageStudy>;
export type StudyTask =
  | { kind: "prepare-reference"; source: StudyImage; preparation: "bare-blank" }
  | { kind: "concept"; sources: readonly StudyImage[]; refinement?: { from: StudyImage; note: string } }
  | { kind: "views"; source: StudyImage; views: readonly z.infer<typeof studyView>[]; refinement?: { from: StudyImage; note: string } };
export type StudyMediaResult =
  | { phase: "queued" | "processing"; taskId: string }
  | { phase: "review"; taskId: string; images: readonly StudyImage[] }
  | { phase: "failed" | "uncertain"; taskId: string; message: string };

const approvedViews = z.strictObject({
  approvalId: id, promptRevision: id, front: id, media: z.array(imageStudy),
});

/** The adapter supplies approved policy. MNK fixture counts are not product policy. */
export function readApprovedStudyViews(value: unknown, policy: { minimum: number; maximum: number },
  promptRevision: string, current: readonly StudyImage[]) {
  if (!Number.isSafeInteger(policy.minimum) || !Number.isSafeInteger(policy.maximum) ||
      policy.minimum < 1 || policy.maximum < policy.minimum) return;
  const currentById = new Map(current.map((image) => [image.id, image]));
  if (currentById.size !== current.length) return;
  const set = approvedViews.safeParse(value).data;
  if (!set || set.promptRevision !== promptRevision || set.media.length < policy.minimum || set.media.length > policy.maximum ||
      set.media[0]?.id !== set.front || set.media[0]?.view !== "front" ||
      new Set(set.media.map(({ id }) => id)).size !== set.media.length ||
      new Set(set.media.map(({ view }) => view)).size !== set.media.length ||
      !set.media.every((selected) => {
        const image = currentById.get(selected.id);
        return selected.kind === "view" && image?.version === selected.version && image.view === selected.view && image.kind === selected.kind;
      })) return;
  return set;
}

// Server-backed ports require owner-scoped media and a confirmed prompt version before processing.
export type StudioProviderAdapters = {
  guidance?: { guide(request: ShapeGuidanceRequest, signal: AbortSignal): Promise<ShapeGuidanceResult> };
  study?: {
    start(scope: { ownerScope: string; designId: string; promptRevision: string; taskId: string },
      task: StudyTask, signal: AbortSignal): Promise<StudyMediaResult>;
    check(scope: { ownerScope: string; designId: string; taskId: string }, signal: AbortSignal): Promise<StudyMediaResult>;
  };
};
