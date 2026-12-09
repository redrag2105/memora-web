import { listPublicRingTemplates, publicRingGallery } from "@/lib/catalog/public-catalog";
import { readCachedMemoraCatalog } from "@/lib/memora-public-api";
import { loadPublishedRing } from "@/server/catalog/published-ring";

export async function GET() {
  try {
    const rings = await listPublicRingTemplates(readCachedMemoraCatalog);
    const entries = await Promise.all(rings.map(async (ring) => {
      const image = publicRingGallery(ring)[0] ??
        await loadPublishedRing(ring.id).then((detail) => detail && publicRingGallery(detail)[0]).catch(() => undefined);
      return image ? [[ring.templateCode, image]] : [];
    }));
    return Response.json(Object.fromEntries(entries.flat()), {
      headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=300" },
    });
  } catch {
    return Response.json({}, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
