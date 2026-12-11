import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { collectionOpeningTone, collectionSplit } from "./collection-split-layout";
import Image from "next/image";
import { collectionSlides } from "./collection-data";

export function CollectionSplitLoading() {
  const firstSlide = collectionSlides[0];
  return (
    <main className={collectionSplit.frame} data-catalog-loading="slider" role="status">
      <span className="sr-only">Loading collections…</span>
      <section className={collectionSplit.grid} aria-hidden>
        <div className={cn(collectionSplit.left, "grid place-items-center bg-ring-secondary")}>
          <Image src={firstSlide.leftImage} alt="" priority fill sizes="(min-width: 768px) 50vw, 100vw"
            className={cn("object-cover", firstSlide.leftObject)} />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.64)_0%,rgba(0,0,0,0.14)_46%,rgba(0,0,0,0.56)_100%)]" />
          <Skeleton tone="inverse" className="relative h-[clamp(3rem,8vw,7rem)] w-[min(60%,27rem)]" />
          <Skeleton tone="inverse" className="absolute bottom-16 left-[clamp(1.25rem,4vw,3.5rem)] hidden h-2.5 w-28 md:block" />
        </div>
        <div className={collectionSplit.right} style={{ backgroundColor: collectionOpeningTone }}>
          <div className={collectionSplit.body}>
            <div className="relative mx-auto grid w-full max-w-[27rem] flex-1 place-items-center">
              <Skeleton className={cn(collectionSplit.art, "rounded-t-full rounded-b-none")} />
            </div>
            <div className="mx-auto mt-7 grid w-full max-w-[31rem] content-end gap-3 md:mt-10">
              <Skeleton className="h-2.5 w-28" />
              <Skeleton className="h-[clamp(1.85rem,3.8vw,3.65rem)] w-[min(84%,25rem)]" />
              <Skeleton className="mt-1 h-3.5 w-full" />
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="mt-6 h-13 w-36 rounded-(--radius-action)" />
            </div>
          </div>
          <div className="absolute inset-y-0 right-6 hidden items-center md:flex lg:right-12">
            <Skeleton className="h-28 w-px rounded-none" />
          </div>
        </div>
      </section>
    </main>
  );
}
