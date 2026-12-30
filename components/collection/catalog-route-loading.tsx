"use client";

import { usePathname } from "next/navigation";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { getCollectionChapterById } from "./collection-data";
import { AtelierLoading } from "@/components/shop/designer/atelier-shell";
import { DesignsReserve, Salon } from "./collection-exhibition";
import { PublicRingPreviewLoading } from "./public-ring-preview";
import { tw } from "@/lib/ui/memora-tw";
import { studioCartEditBack } from "@/lib/catalog/studio-retail";

export function CatalogRouteLoading({ page, path, studioCollection, studioFrom }: {
  page: "collection" | "studio" | "shared"; path?: string; studioCollection?: string | null; studioFrom?: string | null;
}) {
  const pathname = usePathname();
  const destination = path ?? pathname;
  const chapter = destination.startsWith("/collection/") ? getCollectionChapterById(destination.split("/")[2]) : undefined;
  if (page === "collection") return <Salon chapter={chapter} pieces={<DesignsReserve />} loading />;
  const editing = destination.startsWith("/design/edit/");
  const action = buttonVariants({ variant: "customer-tertiary", size: "customer" });
  if (page === "studio") {
    const studioChapter = studioCollection ? getCollectionChapterById(studioCollection) : undefined;
    return <AtelierLoading editing={editing} back={editing ? studioCartEditBack(studioFrom) : {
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
        Loading shared design…
      </span>
      <section className={cn(tw.silkContent, "mx-auto grid w-full max-w-[100rem] grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]")}>
        <PublicRingPreviewLoading />
        <div className="border-t border-ring-primary/10 px-[clamp(1.5rem,5vw,3.75rem)] pt-10 pb-20 lg:border-t-0 lg:border-l lg:pt-28">
          <p className="mb-7 text-sm text-shop-muted">Shared ring design</p>
          <Skeleton className="h-[clamp(2.6rem,5.4vw,4.5rem)] w-11/12" />
          <Skeleton className="mt-3 h-[clamp(2.6rem,5.4vw,4.5rem)] w-3/4" />
          <div className="mt-10 border-y border-ring-primary/12 py-6"><Skeleton className="h-3 w-32" /></div>
          <Skeleton className="mt-10 h-4 w-full" />
          <Skeleton className="mt-3 h-4 w-4/5" />
          <StorefrontLink href="/collection" className={cn(action, "mt-8")}>Browse the collection</StorefrontLink>
        </div>
      </section>
    </main>
  );
}
