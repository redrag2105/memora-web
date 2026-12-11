import { z } from "zod";
import { getPublicApiBaseUrl } from "@/lib/deployment-config";
import { memoryArModel, readMatchedMemoryRing, resolveMemoryRingGemstones } from "@/lib/memory-ar-model";
import { studioSampleLimit } from "@/lib/catalog/studio-engraving";
import { getAccountConfig } from "@/server/account/config";
import { signedMemoraStorageAssetUrl } from "@/server/account/memory-photo-storage";
import { readRasterImage } from "@/server/account/raster-image";
import { loadPublishedRing, loadPublishedRingAsset, loadStudioRing } from "@/server/catalog/published-ring";
import { guestOrdersJson as json } from "@/server/guest/orders-http";
import { fetchFromGateway } from "@/server/trusted-client-ip";

type Ring = NonNullable<ReturnType<typeof readMatchedMemoryRing>>;
const artworkPrefix = "/memora-personalization/personalization/";

async function fetchEngraving(ring: Ring, signal: AbortSignal) {
  const artwork = ring.engraving;
  if (!artwork || artwork.kind !== ring.personalizationPackage || artwork.surfaceType !== "PLANE" ||
      artwork.centerUMm === undefined || Date.parse(artwork.expiresAt) <= Date.now()) return;
  const pathname = new URL(artwork.svgUrl).pathname;
  const prefix = artworkPrefix + artwork.kind.toLowerCase() + "/";
  if (!pathname.startsWith(prefix) || !/^(?:[a-z\d_-]+\/)*[a-z\d_.-]+\.svg$/i.test(pathname.slice(prefix.length))) return;
  const url = signedMemoraStorageAssetUrl(artwork.svgUrl, pathname);
  if (!url) return;
  const response = await fetch(url, { signal, cache: "no-store", credentials: "omit", redirect: "error" });
  const reader = response.body?.getReader();
  if (!reader) return;
  try {
    if (response.status !== 200 || response.headers.get("Content-Type")?.split(";")[0] !== "image/svg+xml" ||
        Number(response.headers.get("Content-Length")) > studioSampleLimit) return;
    const utf8 = new TextDecoder("utf-8", { fatal: true });
    let total = 0;
    let sampleSvg = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > studioSampleLimit) return;
      sampleSvg += utf8.decode(value, { stream: true });
    }
    sampleSvg += utf8.decode();
    if (!sampleSvg) return;
    const { centerUMm, centerVMm, widthMm, heightMm, rotationDeg } = artwork;
    return { sampleSvg, placement: { centerUMm, centerVMm, widthMm, heightMm, rotationDeg } };
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const baseUrl = getPublicApiBaseUrl();
  if (!baseUrl) return json({}, 503);
  const origin = getAccountConfig()?.origin ?? new URL(request.url).origin;
  if (request.headers.get("Origin") !== origin) return json({}, 403);
  const ringId = z.uuid().safeParse(request.headers.get("X-Memory-Ring")).data?.toLowerCase();
  if (!ringId || request.headers.get("Content-Type") !== "image/jpeg") return json({}, 400);

  const frame = await readRasterImage(request, 3 * 1024 * 1024);
  if (!frame) return json({}, 400);
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]);
  const form = new FormData();
  form.append("frame", new Blob([new Uint8Array(frame.bytes)], { type: frame.contentType }), "frame.jpg");
  try {
    const response = await fetchFromGateway(`${baseUrl}/memory/ar-scan`, {
      method: "POST", body: form, headers: { Accept: "application/json" },
      signal, cache: "no-store", credentials: "omit", redirect: "error",
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return json({}, response.status === 429 ? 429 : 502);
    }
    const ring = readMatchedMemoryRing(await response.json(), ringId);
    if (!ring) return json({}, 404);
    const template = await loadPublishedRing(ring.ringTemplateId);
    if (!template || (ring.templateCode && template.templateCode !== ring.templateCode)) return json({}, 404);
    const [asset, catalog, engraving] = await Promise.all([
      loadPublishedRingAsset(template),
      ring.gemstones.length || !ring.materialName ? loadStudioRing(template, undefined, undefined, { skipModel: true }) : undefined,
      fetchEngraving(ring, signal).catch(() => undefined),
    ]);
    signal.throwIfAborted();
    if (!asset?.modelUrl) return json({}, 502);
    const material = ring.materialName ?? catalog?.variants.find(({ id }) => id === ring.templateVariantId)?.materialName;
    if (!material) return json({}, 502);
    const stones = ring.gemstones.length && catalog ? resolveMemoryRingGemstones(ring, catalog) : [];
    const artwork = asset.engravingAnchor?.surfaceType === "PLANE" &&
      ring.engraving?.mappingVersion === asset.mappingVersion ? engraving : undefined;
    return json(memoryArModel.parse({
      modelUrl: asset.modelUrl, templateCode: template.templateCode, ringId, size: ring.targetSize,
      material, name: ring.templateName ?? template.name, kind: ring.personalizationPackage,
      gemstoneAnchorMetadata: asset.gemstoneAnchorMetadata, gemstones: stones ?? [], hasUnmappedGemstones: !stones,
      engravingAnchor: asset.engravingAnchor, artwork,
    }));
  } catch {
    return json({}, 502);
  }
}
