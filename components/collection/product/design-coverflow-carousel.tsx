"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { CollectionLinkProgress } from "@/components/collection/collection-link-progress";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { reducedMotionQuery } from "@/lib/motion";

type CoverflowPiece = {
  id: string;
  name: string;
  image?: string;
};

export function DesignCoverflowCarousel({
  products,
  collectionId,
}: {
  products: CoverflowPiece[];
  collectionId: string;
}) {
  const railId = useId();
  const rail = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);

  const updateActive = () => {
    const list = rail.current;
    if (!list) return;
    const center = list.scrollLeft + list.clientWidth / 2;
    let closest = 0;
    let distance = Infinity;
    Array.from(list.children).forEach((node, index) => {
      const item = node as HTMLElement;
      const gap = Math.abs(item.offsetLeft + item.offsetWidth / 2 - center);
      if (gap < distance) {
        closest = index;
        distance = gap;
      }
    });
    setActive(closest);
  };

  const step = (direction: number) => {
    const list = rail.current;
    const item = list?.children[active + direction] as HTMLElement | undefined;
    if (!list || !item) return;
    list.scrollTo({
      left: item.offsetLeft + (item.offsetWidth - list.clientWidth) / 2,
      behavior: window.matchMedia(reducedMotionQuery).matches ? "instant" : "smooth",
    });
  };

  return (
    <div className="motion-design-gallery pb-8" role="region" aria-label="Design gallery">
      {products.length > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" aria-label="Previous design" aria-controls={railId}
            disabled={active === 0} onClick={() => step(-1)}
            className="motion-rail-control grid size-11 place-items-center rounded-full border border-ring-primary/25 disabled:opacity-35">
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <span className="min-w-12 text-center text-sm tabular-nums text-ring-primary/75" aria-live="polite">
            {active + 1} / {products.length}
          </span>
          <button type="button" aria-label="Next design" aria-controls={railId}
            disabled={active === products.length - 1} onClick={() => step(1)}
            className="motion-rail-control grid size-11 place-items-center rounded-full border border-ring-primary/25 disabled:opacity-35">
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      )}
      <ul id={railId} ref={rail} onScroll={updateActive} data-lenis-prevent-horizontal
        className="motion-design-rail relative flex snap-x snap-proximity gap-[clamp(1rem,3.5vw,2.75rem)] overflow-x-auto py-4">
        {products.map((product, index) => (
          <li key={product.id} className="motion-design-slide min-w-0 shrink-0 snap-center">
            <StorefrontLink href={`/collection/${collectionId}/${product.id}`}
              className="group block rounded-sm border border-ring-primary/15 bg-white/25 outline-offset-4 focus-visible:outline-2">
              <div className="relative aspect-3/4 overflow-hidden bg-linear-to-br from-white/70 to-ring-accent/30">
                {product.image ? (
                  <Image src={product.image} alt="" fill sizes="(min-width: 768px) 42vw, 70vw"
                    loading={index === 0 ? "eager" : undefined} className="motion-product-image object-cover" />
                ) : (
                  <h3 className="grid h-full place-items-center p-5 text-center font-serif text-2xl">
                    {product.name}
                  </h3>
                )}
              </div>
              <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
                {product.image ? <h3 className="font-serif text-lg leading-tight">{product.name}</h3> : <span>View piece</span>}
                <CollectionLinkProgress className="shrink-0"><ArrowUpRight className="size-4" aria-hidden /></CollectionLinkProgress>
              </div>
            </StorefrontLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
