import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCollectionChapterById } from "@/components/collection/collection-data";
import { CollectionDetailPage } from "@/components/collection/product/collection-detail-page";
import { loadPublishedCollection } from "@/server/catalog/published-ring";
import { DesignCoverflowCarousel } from "@/components/collection/product/design-coverflow-carousel";
import { Skeleton } from "@/components/ui/skeleton";
import { publicRingGallery } from "@/lib/catalog/public-catalog";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const slide = getCollectionChapterById(id);
  if (!slide) {
    return { title: "Collection — Memora" };
  }

  return {
    title: `${slide.title} Collection — Memora`,
    description: slide.description,
  };
}

export default async function CollectionDetailRoute({ params }: PageProps) {
  const { id } = await params;
  const chapter = getCollectionChapterById(id);
  if (!chapter) notFound();

  const published = loadPublishedCollection(id);
  return <CollectionDetailPage slide={chapter} count={
    <Suspense fallback={<span data-loading-region="collection-count"><Skeleton className="h-3 w-20" /></span>}>
      <CollectionCount published={published} />
    </Suspense>
  }>
    <Suspense fallback={
      <div data-loading-region="collection-pieces" className="motion-design-gallery grid justify-items-center pb-12" role="status">
        <span className="sr-only">Loading ring designs…</span>
        <Skeleton className="mb-4 h-11 w-36 rounded-full" />
        <div className="motion-design-slide">
          <Skeleton className="aspect-3/4 rounded-none" />
          <Skeleton className="h-14 rounded-none" />
        </div>
      </div>
    }>
      <PublishedPieces chapterId={id} published={published} />
    </Suspense>
  </CollectionDetailPage>;
}

type PublishedRead = ReturnType<typeof loadPublishedCollection>;

async function CollectionCount({ published }: { published: PublishedRead }) {
  const collection = await published;
  if (collection.state !== "ready" || collection.uncheckedCount > 0) return null;
  const count = collection.matches.length;
  return <p data-loaded-region="collection-count" className={cn(tw.label, "text-ring-primary/40")}>{count} {count === 1 ? "design" : "designs"}</p>;
}

async function PublishedPieces({ chapterId, published }: { chapterId: string; published: PublishedRead }) {
  const collection = await published;
  const matches = collection.state === "ready" ? collection.matches : [];
  const incomplete = collection.state === "ready" && collection.uncheckedCount > 0;
  const issue = collection.state === "unavailable" || incomplete;
  return <div data-loaded-region="collection-pieces">
    {(issue || !matches.length) && <div className="mx-auto w-full max-w-[94rem] px-[clamp(1.25rem,5vw,4.5rem)] pb-12">
      <p role={issue ? "status" : undefined} className="max-w-prose text-sm leading-relaxed">
        {issue ? <>
          {matches.length ? "Some designs could not be checked. Only confirmed designs are shown."
            : "Design availability is temporarily unavailable."}{" "}
          <a href={`/collection/${chapterId}#pieces`} className="font-semibold underline underline-offset-4">Try again</a>
        </> : matches.length === 0 && (collection.state === "unmapped" ? "This collection has no published designs yet." :
          "No published designs are available in this collection.")}
      </p>
    </div>}
    {matches.length > 0 && <DesignCoverflowCarousel collectionId={chapterId}
      products={matches.map((ring) => ({ id: ring.id, name: ring.name, image: publicRingGallery(ring)[0] }))} />}
  </div>;
}
