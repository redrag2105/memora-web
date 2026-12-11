import { listPublicRingTemplates, publicRingTemplateIdSchema, storefrontTemplateCodeSchema } from "@/lib/catalog/public-catalog";
import { readCachedMemoraCatalog } from "@/lib/memora-public-api";
import { loadPublishedRing, loadStudioRing } from "@/server/catalog/published-ring";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const code = storefrontTemplateCodeSchema.safeParse(query.get("template")).data;
  const id = publicRingTemplateIdSchema.safeParse(query.get("ring")).data;
  if ((!code && !id) || query.size !== 1) return Response.json({}, { status: 400 });
  try {
    const ring = id ? await loadPublishedRing(id) : (await listPublicRingTemplates(readCachedMemoraCatalog)).find(({ templateCode }) => templateCode === code);
    if (!ring) return Response.json({}, { status: 404 });
    const catalog = await loadStudioRing(ring);
    if (!catalog.modelUrl) return Response.json({}, { status: 503 });
    return Response.json(catalog, {
      headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=300" },
    });
  } catch {
    return Response.json({}, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
