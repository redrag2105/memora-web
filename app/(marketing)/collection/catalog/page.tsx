import { redirect } from "next/navigation";
import { publicCatalogMaterialCodeSchema, publicRingTemplateIdSchema } from "@/lib/catalog/public-catalog";
import { loadPublishedCollection } from "@/server/catalog/published-ring";

export default async function CatalogRedirect({ searchParams }: {
  searchParams: Promise<{ ring?: string | string[]; material?: string | string[] }>;
}) {
  const { ring, material } = await searchParams;
  const code = publicCatalogMaterialCodeSchema.safeParse(material).data;
  const chapter = code === "RG18K" ? "rose-memory" : "aurelia";
  if (typeof ring === "string") {
    const id = publicRingTemplateIdSchema.safeParse(ring.toLowerCase()).data;
    const collection = await loadPublishedCollection(chapter);
    const piece = collection.state === "ready" && collection.matches.find(
      ({ id: templateId, templateCode }) => templateId === id || templateCode === ring,
    );
    if (piece) {
      const query = code ? `?material=${code}` : "";
      redirect(`/collection/${chapter}/${piece.id}${query}`);
    }
  }
  redirect(code ? `/collection/${chapter}#pieces` : "/collection");
}
