"use client";

import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { getCollectionChapterById } from "./collection-data";
import { StudioConfiguration, StudioHeader, StudioPreviewCaption, studioActionsFrame, studioCanvas, studioGrid, studioStage, studioViewport, studioWorkspace } from "@/components/shop/designer/editorial/studio-layout";
import { StudioNavigation } from "@/components/shop/designer/editorial/studio-navigation";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";
import { CollectionDetailHero } from "./product/collection-detail-hero";
import { PublicRingPreviewLoading } from "./public-ring-preview";
import { tw } from "@/lib/ui/memora-tw";
import { studioCartEditBack } from "@/lib/catalog/studio-retail";

export function CatalogRouteLoading({ page, path, studioCollection, studioFrom }: {
  page: "collection" | "piece" | "studio" | "shared"; path?: string; studioCollection?: string | null; studioFrom?: string | null;
}) {
  const pathname = usePathname();
  const destination = path ?? pathname;
  const collection = page === "collection";
  const shared = page === "shared";
  const chapter = destination.startsWith("/collection/") ? getCollectionChapterById(destination.split("/")[2]) : undefined;
  const collectionLink = chapter ? `/collection/${chapter.id}#pieces` : "/collection";
  const editing = destination.startsWith("/design/edit/");
  const action = buttonVariants({ variant: "customer-tertiary", size: "customer" });
  if (page === "studio") {
    const studioChapter = studioCollection ? getCollectionChapterById(studioCollection) : undefined;
    return <StudioRouteLoading editing={editing} back={editing ? studioCartEditBack(studioFrom) : {
      href: studioChapter ? `/collection/${studioChapter.id}#pieces` : "/collection", label: "Collection",
    }} />;
  }
  return (
    <main
      className={cn("relative min-h-svh bg-ring-background text-ring-primary", chapter && tw.silkShell)}
      style={chapter ? { backgroundColor: chapter.tone } : undefined}
      data-catalog-loading={page}
    >
      <span className="sr-only" role="status">
        {collection ? "Loading collection…" : shared ? "Loading shared design…" : "Loading ring details…"}
      </span>
      {collection ? (chapter && <CollectionDetailHero slide={chapter} loading count={
        <span data-loading-region><Skeleton className="h-3 w-20" /></span>
      } />) : <section className={cn(tw.silkContent, "mx-auto grid w-full max-w-[100rem] grid-cols-1",
        shared ? "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]" : "lg:grid-cols-[minmax(0,1.08fr)_minmax(26rem,0.92fr)]")}>
        {shared ? <PublicRingPreviewLoading /> : <div className={cn(tw.silkOverlay, "relative isolate h-[65svh] min-h-[23rem] overflow-hidden lg:h-svh lg:min-h-[28rem]")}
          style={chapter ? { backgroundColor: chapter.tone } : undefined}>
          {chapter && <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_42%,rgba(255,255,255,0.55),transparent_72%),linear-gradient(180deg,rgba(255,255,255,0.2)_0%,transparent_40%,rgba(10,21,25,0.06)_100%)]" />}
          <ModelPreviewSkeleton small />
          <div className="absolute inset-x-4 bottom-5 z-10 flex flex-wrap justify-center gap-2 sm:bottom-8">
            {[1, 2, 3, 4, 5].map((slot) => <Skeleton key={slot} className="h-9 w-24 rounded-full" />)}
          </div>
        </div>}
        <div className={cn("border-t border-ring-primary/10 px-[clamp(1.5rem,5vw,3.75rem)] pb-20 lg:border-t-0 lg:border-l lg:pt-28", shared ? "pt-10" : "pt-4")}>
          {shared ? <p className="mb-7 text-sm text-shop-muted">Shared ring design</p> :
            <StorefrontLink href={collectionLink} className={cn(action, "mb-4")}><ArrowLeft aria-hidden />{chapter ? `${chapter.title} collection` : "Back to collection"}</StorefrontLink>}
          {chapter && <p data-loading-heading className={cn(tw.label, chapter.accent, "mb-7")}>{chapter.eyebrow}</p>}
          <Skeleton className="h-[clamp(2.6rem,5.4vw,4.5rem)] w-11/12" />
          <Skeleton className="mt-3 h-[clamp(2.6rem,5.4vw,4.5rem)] w-3/4" />
          <div className="mt-10 border-y border-ring-primary/12 py-6"><Skeleton className="h-3 w-32" /></div>
          <Skeleton className="mt-10 h-4 w-full" />
          <Skeleton className="mt-3 h-4 w-4/5" />
          {shared ? <StorefrontLink href="/collection" className={cn(action, "mt-8")}>Browse the collection</StorefrontLink> :
            <button type="button" disabled className={buttonVariants({ variant: "editorial-midnight", size: "customer-lg", className: "mt-8" })}>Design this piece</button>}
        </div>
      </section>}
    </main>
  );
}

function StudioRouteLoading({ editing, back }: { editing: boolean; back: { href: string; label: string } }) {
  return <main data-catalog-loading="studio" className={cn("studio-interactive flex flex-col bg-ring-background text-ring-primary", studioViewport)}>
    <StudioHeader back={back}
      cart="/cart" count={0} activeId="ring" busy showRings={!editing} loading rings={[{ id: "ring", name: "", status: "", saved: false }]} />
    <div className={cn("flex-1", studioGrid, studioWorkspace)}>
      <StudioNavigation current="material" locked={false} busy />
      <figure className={studioStage}>
        <div className={studioCanvas}><ModelPreviewSkeleton /></div>
        <StudioPreviewCaption title={<span data-loading-region className="grid justify-items-center gap-[.28em] py-[.12em]">
          <Skeleton className="h-[.73em] w-4/5 rounded-full" />
          <Skeleton className="h-[.73em] w-3/5 rounded-full" />
        </span>}>Base ring preview</StudioPreviewCaption>
      </figure>
      <StudioConfiguration step="material" ringId="ring" loading actions={<div className={studioActionsFrame}>
        <div className="flex min-h-7 items-center justify-between gap-3">
          <span className="text-sm text-shop-muted">Estimated price</span>
          <Skeleton className="h-5 w-22 rounded-full" />
        </div>
        <Button disabled variant="customer-primary" size="customer" className="mt-2.5 w-full">Continue</Button>
      </div>}>
        <div data-loading-region aria-hidden className="border-t border-ring-primary/15">
          {[1, 2, 3, 4, 5].map((row) => <div key={row} className="flex min-h-[3.25rem] items-center gap-3 rounded-b-lg border-b border-ring-primary/15 px-2 xl:min-h-13">
            <Skeleton className="size-7 shrink-0 rounded-full" />
            <Skeleton className={cn("h-3.5 rounded-full", row % 2 === 0 ? "w-26" : "w-32")} />
          </div>)}
        </div>
      </StudioConfiguration>
    </div>
  </main>;
}
