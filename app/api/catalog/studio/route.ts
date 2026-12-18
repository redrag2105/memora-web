import { publicCatalogMaterialCodeSchema, publicRingGallery, publicRingTemplateIdSchema } from "@/lib/catalog/public-catalog";
import { studioChapterSchema } from "@/lib/catalog/studio-retail";
import { loadPublishedCollectionPieceMaterial, loadPublishedRing, loadPublishedRingAsset, loadStudioCollections, loadStudioRing, refreshPublishedRingAsset } from "@/server/catalog/published-ring";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const chapter = studioChapterSchema.safeParse(query.get("chapter")).data;
  const material = publicCatalogMaterialCodeSchema.safeParse(query.get("material")).data;
  const id = publicRingTemplateIdSchema.safeParse(query.get("ring")).data;
  const part = query.get("part");
  if (part && (!id || (part !== "model" && part !== "gemstones" && part !== "references"))) {
    return Response.json({ error: "Choose a published ring." }, { status: 400 });
  }
  if ((!id && query.has("ring")) || (!chapter && query.has("chapter")) || (!material && query.has("material"))) {
    return Response.json({ error: "Choose a published ring." }, { status: 400 });
  }

  try {
    if (!id) return Response.json(await loadStudioCollections(chapter));
    const ring = await loadPublishedRing(id);
    const collection = chapter && ring ? await loadPublishedCollectionPieceMaterial(chapter, ring) : null;
    if (collection?.state === "unavailable") throw new Error("Published collection unavailable");
    if (!ring || (collection && collection.state !== "ready")) {
      return Response.json({ error: "This ring is unavailable." }, { status: 404 });
    }
    if (part === "references") return Response.json({ templateId: ring.id, photos: publicRingGallery(ring).slice(0, 3) });
    if (part === "model") {
      const asset = await (query.get("fresh") === "1" ? refreshPublishedRingAsset(ring) : loadPublishedRingAsset(ring));
      return asset ? Response.json(asset, { headers: { "Cache-Control": "no-store" } })
        : Response.json({ error: "The 3D preview is temporarily unavailable." }, { status: 502 });
    }
    const selected = await loadStudioRing(ring, chapter, material ?? collection?.material.materialCode,
      { skipModel: part === "gemstones", fresh: part === "gemstones" });
    if (part === "gemstones" && selected.standardStones === undefined) {
      return Response.json({ error: "Gemstone options are temporarily unavailable." }, { status: 502 });
    }
    return Response.json(selected, part === "gemstones" ? { headers: { "Cache-Control": "no-store" } } : undefined);
  } catch {
    return Response.json({ error: "Ring details are temporarily unavailable." }, { status: 502 });
  }
}
