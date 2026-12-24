import "server-only";
import { cache } from "react";
import { collectionChapters } from "@/components/collection/collection-data";
import { collectionPortraits } from "@/lib/catalog/collection-presentation";
import { publicCatalogMaterialCodeSchema, publicRingGallery, readPublicRingModel, type PublicRingTemplate } from "@/lib/catalog/public-catalog";
import { readPublishedCollectionPieceMaterial } from "@/lib/catalog/published-collection";
import galleryRenders from "@/lib/catalog/cabinet-gallery-renders.json";
import { loadPublishedCollection, readPublishedCatalog } from "./published-ring";

export type ExhibitionPortrait = {
  src: string;
  alt: string;
  ringId: string;
  kind: "render" | "photo";
  cabinetSrc?: string;
  salonSrc?: string;
};

async function readRender(id: string, ring: PublicRingTemplate, candidate: {
  variantId: string; material: string; assetKey: string; mappingVersion: string; poster: string;
}): Promise<ExhibitionPortrait | undefined> {
  const materialCode = publicCatalogMaterialCodeSchema.safeParse(candidate.material).data;
  if (!materialCode) return undefined;
  const [selection, asset] = await Promise.all([
    readPublishedCollectionPieceMaterial(id, ring, readPublishedCatalog, { variantId: candidate.variantId, materialCode }),
    readPublicRingModel(ring, readPublishedCatalog, candidate.assetKey).catch(() => undefined),
  ]);
  if (selection.state !== "ready" || asset?.mappingVersion !== candidate.mappingVersion) return undefined;
  return { src: candidate.poster, alt: `${ring.name} in ${selection.material.name}`, ringId: ring.id, kind: "render" };
}

export const loadCollectionExhibition = cache(async (id: string) => {
  const collection = await loadPublishedCollection(id);
  if (collection.state !== "ready") return { collection };

  const campaign = collectionPortraits.find(({ chapter }) => chapter === id);
  const curated = campaign && collection.matches.find(({ id, templateCode }) =>
    id === campaign.templateId && templateCode === campaign.templateCode);
  if (curated && campaign) {
    const portrait = await readRender(id, curated, campaign);
    if (portrait) return {
      collection,
      portrait: {
        ...portrait,
        cabinetSrc: `/showcase/cabinet/${campaign.slug}-podium.webp`,
        salonSrc: `/showcase/cabinet/${campaign.slug}-salon.webp`,
      },
    };
  }

  const candidates = [...collection.matches].sort((first, second) =>
    first.templateCode.localeCompare(second.templateCode) || first.id.localeCompare(second.id));
  for (const ring of curated ? [curated, ...candidates.filter(({ id }) => id !== curated.id)] : candidates) {
    const src = publicRingGallery(ring)[0];
    if (src) {
      const portrait: ExhibitionPortrait = { src, alt: ring.name, ringId: ring.id, kind: "photo" };
      return { collection, portrait };
    }
  }
  return { collection };
});

export async function loadDesignRender(id: string, ring: PublicRingTemplate) {
  const campaign = collectionPortraits.find(({ chapter, templateId, templateCode }) =>
    chapter === id && templateId === ring.id && templateCode === ring.templateCode);
  if (campaign) {
    const { portrait } = await loadCollectionExhibition(id);
    return portrait?.ringId === ring.id && portrait.kind === "render" ? portrait : undefined;
  }
  if (publicRingGallery(ring).length) return undefined;
  const render = galleryRenders.find(({ chapter, templateId, templateCode }) =>
    chapter === id && templateId === ring.id && templateCode === ring.templateCode);
  return render && readRender(id, ring, { ...render, poster: `/showcase/cabinet/${render.image}` });
}

export async function loadCabinetExhibitions() {
  return Promise.all(collectionChapters.map(async (chapter) => ({
    chapter, ...(await loadCollectionExhibition(chapter.id)),
  })));
}

export type ChapterImage = { src: string; alt: string; fallback?: string; isolated?: boolean };

export async function loadChapterImages(id: string, rings: PublicRingTemplate[], portrait?: ExhibitionPortrait) {
  const images: ChapterImage[] = [];
  const campaign = collectionPortraits.find(({ chapter, templateId }) => chapter === id && templateId === portrait?.ringId);
  if (portrait) {
    images.push(campaign && portrait.kind === "render" ? {
      src: `/showcase/cabinet/${campaign.slug}-podium-exhibition.webp`, fallback: portrait.src, alt: portrait.alt,
    } : { src: portrait.src, alt: portrait.alt, isolated: portrait.kind === "render" });
  }

  const remaining = rings.filter(({ id }) => id !== portrait?.ringId);
  const prepared = galleryRenders.filter((render) => render.chapter === id && remaining.some(({ id }) => id === render.templateId))
    .slice(0, 2);
  const renders = await Promise.all(prepared.map((candidate) => {
    const ring = remaining.find(({ id }) => id === candidate.templateId);
    return ring && loadDesignRender(id, ring);
  }));
  const used = new Set([portrait?.ringId]);
  for (const render of renders) {
    if (!render) continue;
    used.add(render.ringId);
    images.push({ src: render.src, alt: render.alt, isolated: true });
  }
  if (images.length === 2 && campaign && portrait?.kind === "render") {
    images.push({ src: `/showcase/gallery/${campaign.slug}-detail.webp`, alt: `Detail of ${portrait.alt}` });
  }
  for (const ring of remaining) {
    if (images.length >= 3) break;
    const src = !used.has(ring.id) && publicRingGallery(ring)[0];
    if (src) images.push({ src, alt: ring.name });
  }
  if (images.length === 1 && campaign && portrait?.kind === "render") {
    images.push({ src: `/showcase/gallery/${campaign.slug}-detail.webp`, alt: `Detail of ${portrait.alt}` });
  }
  return images;
}
