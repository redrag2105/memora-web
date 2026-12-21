import { z } from "zod";
import { generatedGlbByteLimit } from "../../lib/catalog/shape-generation.ts";
import { inspectStudioGlb } from "../../lib/design-geometry/inspect-studio-glb.ts";

const base = "https://api.meshy.ai/openapi/v2";
const id = z.string().regex(/^[A-Za-z0-9_-]{8,100}$/);
const ticket = z.object({ id: id.optional(), result: id.optional() });
const task = z.object({
  id, status: z.enum(["PENDING", "IN_PROGRESS", "SUCCEEDED", "FAILED", "CANCELED", "CANCELLED", "EXPIRED"]),
  output: z.object({ model_urls: z.object({ glb: z.string().max(4096).optional() }).optional() }).nullish(),
  model_urls: z.object({ glb: z.string().max(4096).optional() }).nullish(),
});

export class MeshyResponseError extends Error {
  readonly status: number;
  constructor(status: number) {
    super("Meshy request failed.");
    this.status = status;
  }
}

export async function readBoundedBytes(response: Request | Response, max: number) {
  if (Number(response.headers.get("content-length")) > max || !response.body) throw new Error("Unsupported payload size.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > max) {
        await reader.cancel();
        throw new Error("Unsupported payload size.");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks, length);
}

export function createMeshyProvider(key: string, model: string, fetcher: typeof fetch = fetch) {
  const options = { ai_model: model, should_texture: false, target_formats: ["glb"],
    should_remesh: true, topology: "triangle", target_polycount: 30000 };

  async function request(path: string, body?: object, timeout = 15_000) {
    const response = await fetcher(base + path, {
      method: body ? "POST" : "GET", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(timeout),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      ...(body && { body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new MeshyResponseError(response.status);
    return { data: JSON.parse((await readBoundedBytes(response, 128 * 1024)).toString("utf8")) as unknown,
      retryAfter: Math.max(2, Math.min(60, Math.ceil(Number(response.headers.get("retry-after")) || 5))) };
  }

  return {
    async hasCredits() {
      const { data } = await request("/balance", undefined, 5_000);
      const { balance } = z.object({ balance: z.number().int().nonnegative() }).parse(data);
      return balance >= (model === "meshy-6-lite" ? 5 : 20);
    },
    async submit(prompt: string, images: string[]) {
      const result = !images.length ? await request("/text-to-3d", { ...options, prompt })
        : images.length === 1 ? await request("/image-to-3d", { ...options, image_url: images[0] })
          : await request("/multi-image-to-3d", { ...options, image_urls: images });
      const accepted = ticket.parse(result.data);
      return { taskId: id.parse(accepted.id ?? accepted.result), retryAfter: result.retryAfter };
    },
    async read(taskId: string) {
      const result = await request(`/tasks/${id.parse(taskId)}`);
      const value = task.parse(result.data);
      if (value.id !== taskId) throw new Error("Mismatched Meshy task.");
      return { status: value.status, url: value.output?.model_urls?.glb ?? value.model_urls?.glb,
        retryAfter: result.retryAfter };
    },
    async download(taskId: string, destination: string) {
      const url = new URL(destination);
      if (url.origin !== "https://assets.meshy.ai" || url.username || url.password ||
          !url.pathname.split("/").some((part, index, segments) => part === id.parse(taskId) && segments[index - 1] === "tasks")) {
        throw new Error("Unsupported Meshy asset destination.");
      }
      const response = await fetcher(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new MeshyResponseError(response.status);
      const bytes = await readBoundedBytes(response, generatedGlbByteLimit);
      return { bytes, ...inspectStudioGlb(bytes) };
    },
  };
}
