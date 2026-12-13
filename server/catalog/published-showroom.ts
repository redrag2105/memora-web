import "server-only";

import { cache } from "react";
import { publicRingGallery, readPublicRingModel } from "@/lib/catalog/public-catalog";
import { readPublishedCollectionPieceMaterial, readPublishedCollectionPieces } from "@/lib/catalog/published-collection";
import { showroomCampaign } from "@/lib/catalog/showroom-campaign";
import { readCachedMemoraCatalog } from "@/lib/memora-public-api";
import { collectionSlides } from "@/components/collection/collection-data";

export type PublishedExhibition = {
  name: string;
  href: string;
  tone: string;
  description?: string;
  story?: string;
  image?: string;
  mobile?: string;
  journey?: string;
  alt?: string;
};

type ExhibitionRead = { exhibition?: PublishedExhibition; unavailable: boolean };

export const loadPublishedShowroom = cache(async () => {
  const pending = new Map<string, Promise<unknown>>();
  function read(path: string) {
    const request = pending.get(path) ?? readCachedMemoraCatalog(path);
    pending.set(path, request);
    return request;
  }

  const outcomes: ExhibitionRead[] = [];
  const reads = collectionSlides.map(async (chapter, index) => {
    outcomes[index] = await readExhibition(chapter).catch(() => ({ unavailable: true }));
  });
  async function readExhibition(chapter: (typeof collectionSlides)[number]): Promise<ExhibitionRead> {
    const result = await readPublishedCollectionPieces(chapter.id, read);
    const campaign = showroomCampaign.find(({ chapter: id }) => id === chapter.id);
    if (result.state !== "ready" || !result.matches.length) {
      return { unavailable: result.state === "unavailable" && result.reason !== "no-published-designs" ||
        (result.state === "ready" && result.uncheckedCount > 0) };
    }

    const exhibition: PublishedExhibition = {
      name: campaign?.name ?? chapter.title,
      href: "/collection/" + chapter.id,
      tone: campaign?.slug ?? "porcelain",
    };
    const ring = campaign && result.matches.find(({ id, templateCode }) =>
      id === campaign.templateId && templateCode === campaign.templateCode);
    if (ring && campaign) {
      const [selection, model] = await Promise.all([
        readPublishedCollectionPieceMaterial(chapter.id, ring, read, { variantId: campaign.variantId, materialCode: campaign.material }),
        readPublicRingModel(ring, read, campaign.assetKey).catch(() => undefined),
      ]);
      if (selection.state === "ready" && model?.mappingVersion === campaign.mappingVersion) {
        const base = "/showcase/gallery/" + campaign.slug;
        return {
          exhibition: { ...exhibition, description: campaign.line, story: campaign.story, image: base + "-exhibition.webp",
            mobile: base + "-exhibition-mobile.webp", journey: base + "-view.webp",
            alt: ring.name + " in " + selection.material.name },
          unavailable: result.uncheckedCount > 0,
        };
      }
    }

    const photographed = result.matches.find((candidate) => publicRingGallery(candidate).length);
    if (photographed) {
      exhibition.image = publicRingGallery(photographed)[0];
      exhibition.alt = photographed.name + ", catalog photograph";
    }
    return { exhibition, unavailable: result.uncheckedCount > 0 };
  }

  // A short server-side budget keeps the gallery in the initial HTML and lets the
  // photograph lead the page even when the public catalog stalls.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fallback = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, 1400);
  });
  try {
    await Promise.race([Promise.all(reads), fallback]);
  } finally {
    clearTimeout(timer);
  }
  const complete = outcomes.filter(Boolean);
  return {
    exhibitions: complete.flatMap(({ exhibition }) => exhibition ? [exhibition] : []),
    unavailable: complete.length < collectionSlides.length || complete.some(({ unavailable }) => unavailable),
  };
});
