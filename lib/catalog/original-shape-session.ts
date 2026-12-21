import { z } from "zod";
import { customPlacementSchema, placementLimit, sameGeometry } from "../design-geometry/custom-placement.ts";
import { geometryFixtures } from "../design-geometry/fixture-models.ts";
import { isShapePrompt } from "./shape-guide.ts";

export const shapeAttemptLimit = 3;
const prompt = z.string().refine(isShapePrompt);
export const shapeArtifactSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("reference-image"), id: z.string(), src: z.string() }),
  z.strictObject({ kind: z.literal("concept-image"), id: z.string(), src: z.string() }),
  z.strictObject({ kind: z.literal("fixture-glb"), fixture: z.enum(["band", "sculptural"]) }),
  z.strictObject({ kind: z.literal("verified-glb"), assetId: z.string(), modelUrl: z.url() }),
]);
const fixtureArtifact = shapeArtifactSchema.options[2];
const job = z.strictObject({
  id: z.uuid(), designId: z.uuid(), parentId: z.uuid().optional(), prompt,
  referenceIds: z.array(z.uuid()).max(3),
});
const attempt = job.extend({
  status: z.enum(["pending", "succeeded", "failed", "cancelled"]), artifact: fixtureArtifact.optional(),
}).refine((entry) => (entry.status === "succeeded") === Boolean(entry.artifact));
const configuration = z.strictObject({
  metal: z.enum(["yellow", "white", "rose"]).optional(),
  size: z.string().max(12).optional(),
  engraving: z.enum(["NONE", "TEXT", "FINGERPRINT", "SOUNDWAVE"]).optional(),
  placements: z.array(customPlacementSchema).max(placementLimit),
});
export const shapeSessionSchema = z.strictObject({
  review: z.strictObject({ text: z.string().max(1200), confirmed: prompt.optional(), parentId: z.uuid().optional() }).optional(),
  attempts: z.array(attempt).max(shapeAttemptLimit), selectedId: z.uuid().optional(),
  configurations: z.record(z.uuid(), configuration),
  localBriefSaved: z.boolean().optional(),
}).refine(({ attempts, selectedId, configurations }) => {
  const seen = new Set<string>();
  const completed = new Map<string, ShapeAttempt>();
  let pending = 0;
  for (const entry of attempts) {
    if (seen.has(entry.id) || entry.parentId && !completed.has(entry.parentId)) return false;
    seen.add(entry.id);
    if (entry.status === "pending") pending++;
    if (entry.status === "succeeded") completed.set(entry.id, entry);
  }
  return pending <= 1 && (!selectedId || completed.has(selectedId)) &&
    Object.entries(configurations).every(([id, config]) => {
      const revision = completed.get(id);
      if (!revision?.artifact) return false;
      const ids = new Map(config.placements.map((placement) => [placement.id, placement]));
      return ids.size === config.placements.length && config.placements.every((placement) =>
        sameGeometry(shapeGeometry(revision), placement.revision) && (!placement.pairedWith ||
          placement.pairedWith !== placement.id && ids.get(placement.pairedWith)?.pairedWith === placement.id));
    });
});
export type ShapeSession = z.infer<typeof shapeSessionSchema>;
export type ShapeAttempt = z.infer<typeof attempt>;
export type ShapeArtifact = z.infer<typeof shapeArtifactSchema>;
export type ShapeConfiguration = z.infer<typeof configuration>;
export type ShapeJob = z.infer<typeof job>;
export const initialShapeSession: ShapeSession = { attempts: [], configurations: {} };
export const emptyShapeConfiguration: ShapeConfiguration = { placements: [] };

export function shapeGeometry(entry: ShapeAttempt) {
  return { designId: entry.designId, revisionId: entry.id, assetId: entry.artifact ? geometryFixtures[entry.artifact.fixture].assetId : "" };
}

export function queueShape(session: ShapeSession, designId: string, id: string, referenceIds: string[]) {
  const review = session.review;
  if (!review?.confirmed || review.confirmed !== review.text || session.attempts.length >= shapeAttemptLimit ||
    session.attempts.some((entry) => entry.status === "pending" || entry.id === id) ||
    (review.parentId && !session.attempts.some((entry) => entry.id === review.parentId && entry.status === "succeeded"))) return;
  const pending = job.safeParse({ id, designId, prompt: review.confirmed, parentId: review.parentId, referenceIds }).data;
  if (!pending) return;
  return { ...session, attempts: [...session.attempts, { ...pending, status: "pending" as const }] };
}

export function settleShape(session: ShapeSession, designId: string, result: ShapeAttempt) {
  const pending = session.attempts.find((item) => item.status === "pending" && item.id === result.id);
  if (!pending || pending.designId !== designId || result.designId !== designId || pending.parentId !== result.parentId ||
    pending.prompt !== result.prompt || pending.referenceIds.length !== result.referenceIds.length ||
    pending.referenceIds.some((id, index) => id !== result.referenceIds[index]) ||
    result.status === "pending" || !attempt.safeParse(result).success) return session;
  return { ...session, attempts: session.attempts.map((item) => item === pending ? { ...pending, status: result.status, artifact: result.artifact } : item) };
}

export function recoverShapeSession(session: ShapeSession) {
  return { ...session, attempts: session.attempts.map((entry) => entry.status === "pending" ? { ...entry, status: "cancelled" as const } : entry) };
}

export async function runShapeFixture(entry: ShapeAttempt, index: number, signal: AbortSignal, fail: boolean): Promise<ShapeAttempt> {
  if (process.env.NODE_ENV !== "development") throw new Error("Shape fixture unavailable.");
  await new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const cancel = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", cancel); resolve(); }, 1500);
    signal.addEventListener("abort", cancel, { once: true });
  });
  return fail ? { ...entry, status: "failed" } :
    { ...entry, status: "succeeded", artifact: { kind: "fixture-glb", fixture: index % 2 === 0 ? "band" : "sculptural" } };
}
