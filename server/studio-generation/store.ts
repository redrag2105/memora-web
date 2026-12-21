import { randomUUID } from "node:crypto";
import { link, mkdir, open, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { z } from "zod";
import { generationResponse } from "../../lib/catalog/shape-generation.ts";
import { shapeAttemptLimit } from "../../lib/catalog/original-shape-session.ts";

const storedJob = generationResponse.extend({
  owner: z.string(), designId: z.uuid(), id: z.uuid(), taskId: z.string().optional(),
  createdAt: z.number(), nextPoll: z.number().optional(), pollToken: z.uuid().optional(), closedBeforeSubmit: z.literal(true).optional(),
  inputFingerprint: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  assetDigest: z.string().regex(/^[a-f0-9]{64}$/).optional(),
});
type StoredJob = z.infer<typeof storedJob>;
const ledger = z.array(storedJob).max(120);
const active = new Set(["submitting", "queued", "generating", "retrieving", "uncertain"]);

async function readJobs(root: string): Promise<StoredJob[]> {
  try { return ledger.parse(JSON.parse(await readFile(join(root, "jobs.json"), "utf8"))); }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}

async function atomicFile(path: string, data: string | Uint8Array) {
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, data, { flag: "wx", mode: 0o600, flush: true });
    await rename(temporary, path);
  } finally { await rm(temporary, { force: true }); }
}

async function transaction<T>(root: string, update: (jobs: StoredJob[]) => T) {
  await mkdir(root, { recursive: true, mode: 0o700 });
  const lock = join(root, "journal.lock");
  const handle = await acquireLock(lock);
  try {
    const jobs = await readJobs(root);
    const before = JSON.stringify(jobs);
    const result = update(jobs);
    const next = JSON.stringify(jobs);
    if (next !== before) await atomicFile(join(root, "jobs.json"), next);
    return result;
  } finally { await handle.close(); await rm(lock); }
}

async function acquireLock(path: string) {
  for (let attempt = 0; ; attempt++) {
    try { return await open(path, "wx", 0o600); }
    catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST" || attempt >= 15) throw e;
      await setTimeout(35);
    }
  }
}

function submissionBlock(jobs: StoredJob[], actor: string, designId: string, budget: number, closeUnsubmitted = false) {
  if (jobs.some(item => item.designId === designId && item.owner !== actor)) return "Unavailable.";
  if (jobs.filter(item => item.owner === actor && item.designId === designId).length >= shapeAttemptLimit) {
    return "This design has used all three generation attempts.";
  }
  if (!closeUnsubmitted && jobs.some(item => item.owner === actor && active.has(item.phase))) {
    return "An earlier generation still needs to be checked.";
  }
  if (jobs.length >= 120 || !closeUnsubmitted && jobs.filter(item => !item.closedBeforeSubmit).length >= budget) {
    return "The demo generation budget has been reached.";
  }
}

export async function shapeSubmissionBlock(root: string, actor: string, designId: string, budget: number) {
  return submissionBlock(await readJobs(root), actor, designId, budget);
}

export function reserveShapeJob(root: string, actor: string, designId: string, id: string, budget: number, closeUnsubmitted = false, inputFingerprint?: string) {
  return transaction(root, (jobs) => {
    const existing = jobs.find(item => item.id === id);
    if (existing) {
      if (existing.owner !== actor || existing.designId !== designId) return { error: "Unavailable." };
      if (inputFingerprint && !existing.closedBeforeSubmit && existing.inputFingerprint !== inputFingerprint) {
        return { error: "The attempt belongs to a different reviewed input. Check the original attempt." };
      }
      return { existing };
    }
    // One unresolved paid submission per account. Ambiguous submissions lock further spending until reviewed.
    const error = submissionBlock(jobs, actor, designId, budget, closeUnsubmitted);
    if (error) return { error };
    const job: StoredJob = { owner: actor, designId, id, createdAt: Date.now(),
      ...(closeUnsubmitted ? { phase: "cancelled" as const, closedBeforeSubmit: true as const } : { phase: "submitting" as const, inputFingerprint }) };
    jobs.push(job);
    return { job };
  });
}

export async function findShapeJob(root: string, owner: string, designId: string, id: string) {
  return (await readJobs(root)).find(job => job.owner === owner && job.designId === designId && job.id === id);
}

export function updateShapeJob(root: string, job: StoredJob, patch: Partial<StoredJob>) {
  return transaction(root, (jobs) => {
    const current = jobs.find(item => item.id === job.id);
    if (!current || current.owner !== job.owner || current.phase !== job.phase ||
        current.nextPoll !== job.nextPoll || current.pollToken !== job.pollToken) return current ?? job;
    Object.assign(current, patch);
    return current;
  });
}

export const shapeAssetPath = (root: string, id: string) => join(root, `${id}.glb`);
export async function persistShapeAsset(root: string, id: string, bytes: Uint8Array) {
  const path = shapeAssetPath(root, id);
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, bytes, { flag: "wx", mode: 0o600, flush: true });
    try { await link(temporary, path); }
    catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      if (!(await readFile(path)).equals(bytes)) throw new Error("The provider returned different bytes for this saved GLB.");
    }
  } finally { await rm(temporary, { force: true }); }
}
