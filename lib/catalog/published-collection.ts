import { z } from "zod";
import {
  listPublicCatalogMaterials,
  listPublicRingTemplates,
  readPublicRingVariants,
  type PublicCatalogMaterial,
  type PublicRingTemplate,
} from "./public-catalog.ts";

const codeByChapter = {
  aurelia: "AURELIA",
  "rose-memory": "ROSERAIE",
  nocturne: "NOCTURNE",
  lavender: null,
} as const;
const collections = z.object({ statusCode: z.literal(200), data: z.array(z.object({ code: z.string() })) });
const detail = z.object({ statusCode: z.literal(200), data: z.object({
  code: z.string(),
  templates: z.array(z.object({ templateId: z.uuid(), templateCode: z.string(), variantIds: z.array(z.uuid()).min(1) })),
}) });

export function isCollectionChapter(id: string): id is keyof typeof codeByChapter {
  return Object.hasOwn(codeByChapter, id);
}

export type PublishedCollectionPieces =
  | { state: "ready"; material: PublicCatalogMaterial; matches: PublicRingTemplate[]; uncheckedCount: number }
  | { state: "unmapped" }
  | { state: "unavailable"; reason?: "no-published-designs" };

export async function readPublishedCollectionPieceMaterial(
  id: string, ring: PublicRingTemplate, read: (path: string) => Promise<unknown>,
  expected?: { variantId: string; materialCode: PublicCatalogMaterial["materialCode"] },
) {
  const code = isCollectionChapter(id) && codeByChapter[id];
  if (!code) return { state: "unmapped" as const };
  try {
    const collection = detail.parse(await read(`/catalog/collections/${code}`)).data;
    if (collection.code !== code ||
        new Set(collection.templates.map(({ templateId }) => templateId)).size !== collection.templates.length) {
      return { state: "unavailable" as const };
    }
    const member = collection.templates.find(({ templateId, templateCode }) => templateId === ring.id && templateCode === ring.templateCode);
    if (!member) return { state: "unmapped" as const };
    const [variants, materials] = await Promise.all([readPublicRingVariants(ring.id, read), listPublicCatalogMaterials(read)]);
    const material = materials.find(({ id, materialCode }) =>
      (!expected || expected.materialCode === materialCode) &&
      variants.some((variant) => variant.materialId === id && member.variantIds.includes(variant.id) &&
        (!expected || variant.id === expected.variantId)));
    return material ? { state: "ready" as const, material } : { state: "unmapped" as const };
  } catch (error) {
    return error instanceof Error && "status" in error && error.status === 404 ? { state: "unmapped" as const }
      : { state: "unavailable" as const };
  }
}

export async function readPublishedCollectionPieces(
  id: string,
  read: (path: string) => Promise<unknown>,
): Promise<PublishedCollectionPieces> {
  const code = isCollectionChapter(id) && codeByChapter[id];
  if (!code) return { state: "unmapped" };

  try {
    const { data } = collections.parse(await read("/catalog/collections"));
    const listed = data.filter((entry) => entry.code === code);
    if (!listed.length) return { state: "unmapped" };
    if (listed.length !== 1) return { state: "unavailable" };
    const [response, allMaterials, templates] = await Promise.all([
      read(`/catalog/collections/${code}`), listPublicCatalogMaterials(read), listPublicRingTemplates(read),
    ]);
    const collection = detail.parse(response).data;
    if (collection.code !== code || new Set(collection.templates.map(({ templateId }) => templateId)).size !== collection.templates.length) {
      return { state: "unavailable" };
    }
    if (!collection.templates.length) return { state: "unavailable", reason: "no-published-designs" };
    const outcomes = await Promise.allSettled(templates.flatMap((ring) => {
      const member = collection.templates.find(({ templateId, templateCode }) => templateId === ring.id && templateCode === ring.templateCode);
      if (!member) return [];
      return [readPublicRingVariants(ring.id, read).then((variants) => ({
        ring, variants: variants.filter((variant) => member.variantIds.includes(variant.id)),
      }))];
    }));
    const verified = outcomes.flatMap((entry) => entry.status === "fulfilled" ? [entry.value] : []);
    const variants = verified.flatMap((entry) => entry.variants);
    const materials = allMaterials.filter(({ id }) => variants.some(({ materialId }) => materialId === id));
    const material = materials[0];
    if (!material) return { state: "unavailable" };
    return { state: "ready", material,
      matches: verified.filter((entry) => entry.variants.some(({ materialId }) => allMaterials.some(({ id }) => id === materialId))).map(({ ring }) => ring),
      uncheckedCount: outcomes.length - verified.length };
  } catch {
    return { state: "unavailable" };
  }
}
