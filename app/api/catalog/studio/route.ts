import { publicCatalogMaterialCodeSchema, publicRingTemplateIdSchema } from "@/lib/catalog/public-catalog";
import { studioChapterSchema } from "@/lib/catalog/studio-retail";
import { loadPublishedCollection, loadPublishedRing, loadStudioCollections, loadStudioRing } from "@/server/catalog/published-ring";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const chapter = studioChapterSchema.safeParse(query.get("chapter")).data;
  const material = publicCatalogMaterialCodeSchema.safeParse(query.get("material")).data;
  const id = publicRingTemplateIdSchema.safeParse(query.get("ring")).data;
  if ((!id && query.has("ring")) || (!chapter && query.has("chapter")) || (!material && query.has("material"))) {
    return Response.json({ error: "Choose a published ring." }, { status: 400 });
  }

  try {
    if (!id) return Response.json(await loadStudioCollections(chapter));
    const [ring, collection] = await Promise.all([
      loadPublishedRing(id), chapter ? loadPublishedCollection(chapter) : null,
    ]);
    if (collection?.state === "unavailable") throw new Error("Published collection unavailable");
    if (!ring || (collection && (collection.state !== "ready" || !collection.matches.some((item) => item.id === ring.id)))) {
      return Response.json({ error: "This ring is unavailable." }, { status: 404 });
    }
    const selected = await loadStudioRing(ring, chapter, material ?? collection?.material.materialCode);
    return Response.json(selected);
  } catch {
    return Response.json({ error: "Ring details are temporarily unavailable." }, { status: 502 });
  }
}
