import {
  filterPublicRingTemplatesByMaterial,
  listPublicCatalogMaterials,
  listPublicRingTemplates,
  type PublicCatalogMaterial,
  type PublicRingTemplate,
} from "./public-catalog.ts";

const materialByChapter = {
  aurelia: "YG18K",
  "rose-memory": "RG18K",
  nocturne: null,
  lavender: null,
} as const;

export function isCollectionChapter(id: string): id is keyof typeof materialByChapter {
  return Object.hasOwn(materialByChapter, id);
}

export type PublishedCollectionPieces =
  | { state: "ready"; material: PublicCatalogMaterial; matches: PublicRingTemplate[]; uncheckedCount: number }
  | { state: "unmapped" }
  | { state: "unavailable" };

export async function readPublishedCollectionPieces(
  id: string,
  read: (path: string) => Promise<unknown>,
): Promise<PublishedCollectionPieces> {
  const code = isCollectionChapter(id) && materialByChapter[id];
  if (!code) return { state: "unmapped" };

  try {
    const [materials, templates] = await Promise.all([listPublicCatalogMaterials(read), listPublicRingTemplates(read)]);
    const material = materials.find(({ materialCode }) => materialCode === code);
    if (!material) return { state: "unavailable" };

    const match = await filterPublicRingTemplatesByMaterial(templates, material.id, read);
    return { state: "ready", material, ...match };
  } catch {
    return { state: "unavailable" };
  }
}
