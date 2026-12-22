import { readAtelierReference } from "./atelier-reference-storage";
import { runShapeFixture, type ShapeAttempt } from "./original-shape-session";
import { generationResponse, referenceByteLimit, shapeAvailability, shapeAvailabilityPath, shapeGenerationPath, type GenerationResponse } from "./shape-generation";

export type ShapeGenerationProvider = {
  run(entry: ShapeAttempt, index: number, signal: AbortSignal, fail: boolean, submit: boolean,
    onPhase: (phase: GenerationResponse["phase"]) => void): Promise<ShapeAttempt>;
};
export const fixtureGenerationProvider: ShapeGenerationProvider = { run: runShapeFixture };
export class ShapeReferenceError extends Error {}

export async function checkShapeAvailability(designId: string, signal: AbortSignal) {
  try {
    const response = await fetch(shapeAvailabilityPath(designId), {
      signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]), cache: "no-store", redirect: "error",
    });
    const data: unknown = await response.json();
    if (response.ok) return shapeAvailability.parse(data);
    const message = (data as { message?: unknown } | null)?.message;
    return { available: false, message: typeof message === "string" ? message : "Generation is unavailable." };
  } catch {
    return { available: false, message: "Availability could not be checked. Try again." };
  }
}

async function generationReference(owner: string, id: string) {
  const file = await readAtelierReference(owner, id);
  if (!file || file.size > referenceByteLimit || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new ShapeReferenceError("A reference is missing or unsupported. Remove it or attach a JPG, PNG or WebP image up to 2 MB.");
  }
  return file;
}

export async function checkGenerationReferences(owner: string, ids: readonly string[]) {
  await Promise.all(ids.map((id) => generationReference(owner, id)));
}

function imageData(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Reference unavailable."));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function waitForPoll(seconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, seconds * 1000);
    signal.addEventListener("abort", abort, { once: true });
  });
}

export function meshyGenerationProvider(owner: string): ShapeGenerationProvider {
  return { async run(entry, _index, signal, _fail, submit, onPhase) {
    const path = shapeGenerationPath(entry);
    async function read(body?: string, close = false): Promise<GenerationResponse> {
      const response = await fetch(close ? `${path}?close=unsubmitted` : path, { method: body || close ? "POST" : "GET", body,
        headers: body ? { "Content-Type": "application/json" } : undefined, cache: "no-store", redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(50_000)]),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const message = (data as { message?: unknown } | null)?.message;
        if (!body && !close && response.status === 404 && message === "There is no submitted task for this attempt.") {
          // Close an abandoned preparation atomically. If the original POST is still in flight,
          // this either returns its reservation or prevents it from issuing a paid request.
          return read(undefined, true);
        }
        if (body && (response.status >= 400 && response.status < 500 || response.status === 503 &&
          typeof message === "string" && message.startsWith("Generation is not configured"))) {
          return { phase: "failed", message: typeof message === "string" ? message : "Generation could not start." } as const;
        }
        throw new Error(typeof message === "string" ? message : "Generation status is unavailable.");
      }
      return generationResponse.parse(data);
    }
    let payload: string | undefined;
    if (submit) {
      onPhase("submitting");
      const images = await Promise.all(entry.referenceIds.map(async (id) =>
        imageData(await generationReference(owner, id)))).catch(() => undefined);
      if (!images) throw new ShapeReferenceError("A reference is missing or unsupported. Edit the review and attach JPG, PNG or WebP images up to 2 MB each.");
      const { id, designId, parentId, prompt, referenceIds } = entry;
      payload = JSON.stringify({ job: { id, designId, parentId, prompt, referenceIds }, images, confirmed: true });
    }
    let current: GenerationResponse;
    try { current = await read(payload); }
    catch (error) {
      if (!submit) throw error;
      // Resolve uncertainty using the original ID. Never replay a paid POST.
      await waitForPoll(3, signal);
      current = await read();
    }
    for (let i = 0; ; i++) {
      signal.throwIfAborted();
      onPhase(current.phase);
      if (current.phase === "succeeded") {
        if (current.artifact?.assetId !== entry.id) throw new Error("The returned shape could not be matched to this attempt. Check the existing attempt again.");
        return { ...entry, status: "succeeded", artifact: current.artifact };
      }
      if (current.phase === "failed" || current.phase === "cancelled") return { ...entry, status: current.phase, failureNote: current.message };
      if (current.phase === "uncertain" || i >= 120) throw new Error(current.message ?? "Check the existing attempt again to resume waiting.");
      await waitForPoll(current.retryAfter ?? 5, signal);
      current = await read();
    }
  } };
}
