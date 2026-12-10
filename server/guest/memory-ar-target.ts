import { createHash } from "node:crypto";
import { z } from "zod";
import type { memoryArReadiness } from "../../lib/memory-recipient.ts";
import type { memoryArTarget } from "../../lib/memory-templates.ts";
import { signedMemoraStorageAssetUrl } from "../account/memory-photo-storage.ts";
import { readRasterImage } from "../account/raster-image.ts";

const bucket = "/memora-personalization/";
const id = "[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}";
const targetPath = new RegExp(`^${bucket}(personalization/ar/(${id})/(${id}))/target\\.png$`);
const manifestSchema = z.object({
  scheme: z.literal("MEMORA_AR_TARGET_v1"), kind: z.enum(["SOUNDWAVE", "FINGERPRINT"]),
  orderId: z.uuid(), ringItemId: z.uuid(),
  reference: z.object({ key: z.string(), sha256: z.string().regex(/^[a-f0-9]{64}$/),
    widthPx: z.int().min(16).max(2048), heightPx: z.int().min(16).max(2048) }),
  arCheck: z.object({ verdict: z.enum(["TOT", "DAT", "YEU", "KHONG_QUET_DUOC", "PENDING"]) }).optional(),
});

export function memoryArStoragePair(target: z.infer<typeof memoryArTarget> | null | undefined) {
  if (!target) return;
  const expiresAt = Date.parse(target.expiresAt);
  const now = Date.now();
  if (expiresAt <= now || expiresAt > now + 910_000) return;
  const path = targetPath.exec(URL.parse(target.imageUrl)?.pathname ?? "");
  if (!path) return;
  const [, prefix, orderId, ringItemId] = path;
  const image = signedMemoraStorageAssetUrl(target.imageUrl, `${bucket}${prefix}/target.png`);
  const manifest = signedMemoraStorageAssetUrl(target.manifestUrl, `${bucket}${prefix}/target.json`);
  if (image && manifest) return { image, manifest, key: `${prefix}/target.png`, orderId, ringItemId, expiresAt };
}

async function readManifest(response: Response) {
  if (response.status !== 200 || !response.body) {
    await response.body?.cancel();
    return;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.length;
      if (length > 64 * 1024) return;
      chunks.push(chunk.value);
    }
    try { return manifestSchema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8"))).data; }
    catch { return; }
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

type Target = NonNullable<ReturnType<typeof memoryArStoragePair>>;
const privateRead = { cache: "no-store", credentials: "omit", redirect: "error" } as const;
type Manifest = z.output<typeof manifestSchema>;
type Readiness = z.output<typeof memoryArReadiness>;

async function readTargetManifest(target: Target, signal: AbortSignal): Promise<{ status: Readiness; manifest?: Manifest }> {
  if (target.expiresAt <= Date.now()) return { status: "expired" };
  const response = await fetch(target.manifest.href, { ...privateRead, signal });
  if (!response.ok) {
    void response.body?.cancel().catch(() => undefined);
    return { status: response.status === 404 ? "missing" : response.status === 429 || response.status >= 500 ? "pending" : "invalid" };
  }
  const manifest = await readManifest(response);
  if (!manifest || manifest.reference.key !== target.key || manifest.orderId !== target.orderId || manifest.ringItemId !== target.ringItemId) {
    return { status: "invalid" };
  }
  return { status: target.expiresAt <= Date.now() ? "expired" : manifestReadiness(manifest), manifest };
}

function manifestReadiness(manifest: Manifest): Readiness {
  // The schema allowlists both customer engraving packages.
  const verdict = manifest.arCheck?.verdict;
  if (verdict === "YEU" || verdict === "KHONG_QUET_DUOC") return "quality";
  return verdict === "PENDING" ? "pending" : "ready";
}

export async function memoryArTargetStatus(target: Target, signal: AbortSignal) {
  return (await readTargetManifest(target, signal)).status;
}

export async function readMemoryArImage(target: Target, signal: AbortSignal) {
  const { status, manifest } = await readTargetManifest(target, signal);
  if (status !== "ready" || !manifest) return;
  const response = await fetch(target.image.href, { ...privateRead, signal });
  const image = response.status === 200 && !response.headers.has("Content-Encoding")
    ? await readRasterImage(response, 2 * 1024 * 1024) : undefined;
  if (!response.bodyUsed) void response.body?.cancel().catch(() => undefined);
  if (target.expiresAt <= Date.now() || image?.contentType !== "image/png" || image.bytes.readUInt32BE(16) !== manifest.reference.widthPx ||
      image.bytes.readUInt32BE(20) !== manifest.reference.heightPx ||
      createHash("sha256").update(image.bytes).digest("hex") !== manifest.reference.sha256) return;
  return image;
}
