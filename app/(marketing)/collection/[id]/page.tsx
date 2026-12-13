import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { collectionChapters, getCollectionChapterById } from "@/components/collection/collection-data";
import { DesignsReserve, DesignTile, RelatedCollections, Salon, SalonPortrait } from "@/components/collection/collection-exhibition";
import { DesignImage } from "@/components/collection/exhibition-image";
import { CatalogRetry } from "@/components/collection/exhibition-interaction";
import { collectionCopy, collectionPortraits } from "@/lib/catalog/collection-presentation";
import { publicRingGallery, type PublicRingTemplate } from "@/lib/catalog/public-catalog";
import { loadCollectionExhibition, loadDesignRender } from "@/server/catalog/collection-exhibition";
import { loadPublishedCollection } from "@/server/catalog/published-ring";
import styles from "@/components/collection/collection-exhibition.module.css";

type PageProps = { params: Promise<{ id: string }> };
type ExhibitionRead = ReturnType<typeof loadCollectionExhibition>;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const chapter = getCollectionChapterById(id);
  return chapter ? {
    title: `${chapter.title} Collection — Memora`,
    description: collectionCopy(id)?.portrait,
  } : { title: "Collection — Memora" };
}

export default async function CollectionDetailRoute({ params }: PageProps) {
  const { id } = await params;
  const chapter = getCollectionChapterById(id);
  if (!chapter) notFound();
  const exhibition = loadCollectionExhibition(id);

  return <Salon chapter={chapter} portrait={<Portrait exhibition={exhibition} />}
    pieces={<Suspense fallback={<DesignsReserve />}><PublishedDesigns chapterId={id} /></Suspense>}
    related={<Suspense><Related chapterId={id} /></Suspense>} />;
}

async function Portrait({ exhibition }: { exhibition: ExhibitionRead }) {
  return <SalonPortrait portrait={(await exhibition).portrait} />;
}

async function PublishedDesigns({ chapterId }: { chapterId: string }) {
  const collection = await loadPublishedCollection(chapterId);
  const preferred = collectionPortraits.find(({ chapter }) => chapter === chapterId);
  const matches = collection.state === "ready" ? [...collection.matches].sort((a, b) =>
    Number(b.id === preferred?.templateId) - Number(a.id === preferred?.templateId)) : [];
  const incomplete = collection.state === "ready" && collection.uncheckedCount > 0;
  const empty = collection.state === "unavailable" && collection.reason === "no-published-designs";
  const unavailable = collection.state === "unavailable" && !empty;
  const state = incomplete ? "partial" : empty ? "empty" : collection.state;
  const message = incomplete ? "Some designs could not be checked. Only confirmed designs are shown."
    : unavailable ? "Design availability is temporarily unavailable."
    : collection.state === "unmapped" && chapterId === "lavender" ? "This collection is an editorial study. No designs are published here."
    : !matches.length ? "There are no published designs in this collection." : undefined;

  return <div data-loaded-region="collection-pieces" data-design-state={state}>
    {message && <div className={styles.notice}>
      <p role={unavailable || incomplete ? "status" : undefined}>{message}</p>
      {(unavailable || incomplete) && <CatalogRetry />}
    </div>}
    {matches.length > 0 && <ul className={styles.designGrid} data-count={matches.length}>
      {matches.map((ring) => {
        const photo = publicRingGallery(ring)[0];
        return <DesignTile key={ring.id} chapterId={chapterId} id={ring.id} name={ring.name}
          media={<Suspense fallback={<DesignImage image={photo} />}>
            <DesignMedia chapterId={chapterId} ring={ring} photo={photo} />
          </Suspense>} />;
      })}
    </ul>}
  </div>;
}

async function DesignMedia({ chapterId, ring, photo }: { chapterId: string; ring: PublicRingTemplate; photo?: string }) {
  const poster = await loadDesignRender(chapterId, ring);
  return <DesignImage image={poster?.src ?? photo} fallback={poster && photo ? photo : undefined}
    render={Boolean(poster)} alt={poster?.alt} />;
}

async function Related({ chapterId }: { chapterId: string }) {
  const candidates = collectionChapters.filter(({ id }) => id !== chapterId);
  const checked = await Promise.all(candidates.map(async (chapter) => {
    const collection = await loadPublishedCollection(chapter.id);
    return collection.state === "ready" && collection.matches.length ? [chapter] : [];
  }));
  return <RelatedCollections collections={checked.flat()} />;
}
