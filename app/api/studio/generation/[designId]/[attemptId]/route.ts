import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { z } from "zod";
import { shapeJobSchema } from "@/lib/catalog/original-shape-session";
import { isShapePrompt } from "@/lib/catalog/shape-guide";
import { generationResponse, meshyPromptLimit, referenceByteLimit } from "@/lib/catalog/shape-generation";
import { inspectStudioGlb } from "@/lib/design-geometry/inspect-studio-glb";
import { getAccountConfig } from "@/server/account/config";
import { readAccountSessionCookie } from "@/server/account/session";
import { createAccountUpstream } from "@/server/account/upstream";
import { meshyDemoConfig, studioGenerationMode } from "@/server/studio-generation/config";
import { createMeshyProvider, MeshyResponseError, readBoundedBytes } from "@/server/studio-generation/meshy";
import { findShapeJob, persistShapeAsset, reserveShapeJob, shapeAssetPath, shapeSubmissionBlock, updateShapeJob } from "@/server/studio-generation/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const json = (data: unknown, status = 200) => Response.json(data, { status, headers });
const bad = (message: string, status: number) => json({ message }, status);
const input = z.strictObject({ job: shapeJobSchema, confirmed: z.literal(true),
  images: z.array(z.string().max(Math.ceil(referenceByteLimit / 3) * 4 + 48)).max(3) });
type Context = { params: Promise<{ designId: string; attemptId: string }> };

async function authorize(request: Request, context: Context, submit: boolean) {
  if (studioGenerationMode() !== "meshy") return bad("Generation is unavailable.", 404);
  const accountConfig = getAccountConfig();
  if (!accountConfig) return bad("Account verification is unavailable.", 503);
  if (submit && request.headers.get("Origin") !== (accountConfig.origin ?? new URL(request.url).origin)) return bad("Request could not be verified.", 403);
  const { designId, attemptId } = await context.params;
  const checkingAvailability = !submit && attemptId === "availability";
  if (!z.uuid().safeParse(designId).success || (!checkingAvailability && !z.uuid().safeParse(attemptId).success)) {
    return bad("Invalid generation identifier.", 400);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), accountConfig.secret);
  if (!session) return bad("Sign in to access this design.", 401);
  const account = await createAccountUpstream(accountConfig).getMe(session).catch(() => null);
  if (!account) return bad("Account could not be verified.", 401);
  const config = meshyDemoConfig();
  if (!config.storageAllowed || !config.accounts.includes(account.id)) return bad("Generation is unavailable for this account.", 403);
  return { config, designId: designId.toLowerCase(), attemptId: attemptId.toLowerCase(),
    owner: createHash("sha256").update(account.id).digest("hex") };
}

async function normalizeReference(data: string) {
  const match = /^data:image\/(jpeg|png|webp);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(data);
  if (!match) throw new Error("Unsupported reference.");
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > referenceByteLimit) throw new Error("Reference too large.");
  const image = sharp(bytes, { limitInputPixels: 16_000_000 });
  const metadata = await image.metadata();
  if (metadata.format !== match[1] || (metadata.width ?? 0) < 32 || (metadata.height ?? 0) < 32 || (metadata.pages ?? 1) !== 1) {
    throw new Error("Unsupported reference.");
  }
  const normalized = await image.rotate().resize(1024, 1024, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  return `data:image/webp;base64,${normalized.toString("base64")}`;
}

export async function POST(request: Request, context: Context) {
  try {
    const access = await authorize(request, context, true);
    if (access instanceof Response) return access;
    const { config, owner, designId, attemptId } = access;
    if (new URL(request.url).searchParams.get("close") === "unsubmitted") {
      const result = await reserveShapeJob(config.root, owner, designId, attemptId, config.budget, true);
      const job = result.existing ?? result.job;
      return job ? json(publicJob(job)) : bad(result.error ?? "Generation is unavailable.", 409);
    }
    if (!config.key || !config.canSubmit) return bad("Generation is not configured or the demo has no budget.", 503);
    if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") return bad("Unsupported request.", 415);
    let body: z.infer<typeof input>;
    let references: string[];
    try {
      body = input.parse(JSON.parse((await readBoundedBytes(request, 9 * 1024 * 1024)).toString("utf8")));
      if (body.job.id !== attemptId || body.job.designId !== designId || body.job.prompt.length > meshyPromptLimit ||
          !isShapePrompt(body.job.prompt) || body.job.referenceIds.length !== body.images.length ||
          new Set(body.job.referenceIds).size !== body.images.length) throw new Error("Invalid review.");
      references = await Promise.all(body.images.map(normalizeReference));
    } catch { return bad("Review the shape and provide supported JPG, PNG or WebP references up to 2 MB each.", 400); }
    const inputFingerprint = createHash("sha256").update(JSON.stringify({
      job: body.job, references: references.map(value => createHash("sha256").update(value).digest("hex")), model: config.model,
    })).digest("hex");
    const reservation = await reserveShapeJob(config.root, owner, designId, attemptId, config.budget, false, inputFingerprint);
    if (reservation.existing) return json(generationResponse.parse(publicJob(reservation.existing)));
    if (!reservation.job) return bad(reservation.error ?? "Generation is unavailable.", 409);
    const job = reservation.job;
    let accepted;
    try {
      accepted = await createMeshyProvider(config.key, config.model).submit(body.job.prompt, references);
    } catch (e) {
      const definitive = e instanceof MeshyResponseError && [400, 401, 402, 403, 422, 429].includes(e.status);
      const phase = definitive ? "failed" : "uncertain";
      const message = definitive ? "The provider declined the attempt. Check availability or demo quota."
        : "Submission could not be confirmed. This attempt will not be resent automatically.";
      return json(publicJob(await updateShapeJob(config.root, job, { phase, message })));
    }
    return json(publicJob(await updateShapeJob(config.root, job, { taskId: accepted.taskId, phase: "queued",
      retryAfter: accepted.retryAfter, nextPoll: Date.now() + accepted.retryAfter * 1000 })));
  } catch { return bad("Generation could not be confirmed. Check the existing attempt before continuing.", 503); }
}

function publicJob(job: NonNullable<Awaited<ReturnType<typeof findShapeJob>>>) {
  const { phase, retryAfter, artifact, message } = job;
  return { phase, retryAfter, artifact, message };
}

export async function GET(request: Request, context: Context) {
  try {
    const access = await authorize(request, context, false);
    if (access instanceof Response) return access;
    const { config, owner, designId, attemptId } = access;
    if (attemptId === "availability") {
      if (!config.key || !config.canSubmit) return json({ available: false, message: "Shape generation is not configured for this demo." });
      const blocked = await shapeSubmissionBlock(config.root, owner, designId, config.budget);
      if (blocked) return json({ available: false, message: blocked });
      try {
        return await createMeshyProvider(config.key, config.model).hasCredits()
          ? json({ available: true }) : json({ available: false, message: "The provider has insufficient credits for a shape study." });
      } catch {
        return json({ available: false, message: "The provider could not confirm availability. Try checking again." });
      }
    }
    const query = new URL(request.url).searchParams;
    const job = await findShapeJob(config.root, owner, designId, attemptId);
    if (!job) return bad("There is no submitted task for this attempt.", 404);
    if (query.get("artifact") === "1") {
      if (job.phase !== "succeeded" || job.artifact?.assetId !== attemptId) return bad("Shape is unavailable.", 404);
      const file = await readFile(shapeAssetPath(config.root, attemptId));
      if (job.assetDigest && createHash("sha256").update(file).digest("hex") !== job.assetDigest) return bad("The saved shape could not be verified.", 409);
      if (!job.assetDigest) {
        try { inspectStudioGlb(file); }
        catch { return bad("The saved shape could not be verified.", 409); }
      }
      return new Response(new Uint8Array(file), { headers: { ...headers,
        "Content-Type": "model/gltf-binary", "Cross-Origin-Resource-Policy": "same-origin" } });
    }
    if (job.phase === "submitting" && !job.taskId && Date.now() - job.createdAt > 45_000) {
      return json(publicJob(await updateShapeJob(config.root, job, { phase: "uncertain", message: "The provider did not return a task receipt. Contact the demo operator to reconcile this attempt." })));
    }
    if (!job.taskId || !["queued", "generating", "retrieving"].includes(job.phase) || (job.nextPoll ?? 0) > Date.now()) return json(publicJob(job));
    if (!config.key) return bad("Generation status is temporarily unavailable.", 503);
    const provider = createMeshyProvider(config.key, config.model);
    const pollToken = randomUUID();
    const claimed = await updateShapeJob(config.root, job, { pollToken, nextPoll: Date.now() + 60_000 });
    if (claimed.pollToken !== pollToken) return json(publicJob(claimed));
    const taskId = job.taskId;
    try {
      const task = await provider.read(taskId);
      if (task.status === "SUCCEEDED" && job.phase !== "retrieving") {
        return json(publicJob(await updateShapeJob(config.root, claimed, { phase: "retrieving", nextPoll: Date.now(), retryAfter: 2 })));
      }
      if (task.status === "SUCCEEDED") {
        if (!task.url) return json(publicJob(await updateShapeJob(config.root, claimed, { phase: "failed", message: "The provider returned no GLB file." })));
        const model = await provider.download(taskId, task.url);
        await persistShapeAsset(config.root, attemptId, model.bytes);
        return json(publicJob(await updateShapeJob(config.root, claimed, { phase: "succeeded",
          assetDigest: createHash("sha256").update(model.bytes).digest("hex"),
          artifact: { kind: "generated-glb", assetId: attemptId, version: 1, meshCount: model.meshCount } })));
      }
      const phase = task.status === "PENDING" ? "queued" : task.status === "IN_PROGRESS" ? "generating"
        : task.status === "CANCELED" || task.status === "CANCELLED" ? "cancelled" : "failed";
      return json(publicJob(await updateShapeJob(config.root, claimed, { phase, retryAfter: task.retryAfter,
        nextPoll: Date.now() + task.retryAfter * 1000 })));
    } catch (e) {
      const terminal = e instanceof MeshyResponseError ? e.status === 404 : job.phase === "retrieving" && e instanceof Error &&
        (e.name === "ZodError" || /GLB|Model |asset destination/.test(e.message));
      return json(publicJob(await updateShapeJob(config.root, claimed, terminal ? {
        phase: "failed", message: "The generated shape could not be validated or retrieved.",
      } : { nextPoll: Date.now() + 8_000, retryAfter: 8 })));
    }
  } catch { return bad("Generation status could not be checked. Try checking again.", 503); }
}
