"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useRef, type CSSProperties, type ReactNode } from "react";
import type { CollectionChapter } from "@/components/collection/collection-data";
import { useCollectionDetailAnimations } from "@/components/collection/product/use-collection-detail-animations";
import { LocalImage } from "@/components/ui/local-image";
import { SiteFooter } from "@/components/ui/site-footer";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CollectionDetailHero } from "./collection-detail-hero";

type CollectionDetailPageProps = {
  slide: CollectionChapter;
  count: ReactNode;
  children: ReactNode;
};

export function CollectionDetailPage({ slide, count, children }: CollectionDetailPageProps) {
  const rootRef = useRef<HTMLElement>(null);
  useCollectionDetailAnimations(rootRef);

  return (
    <main
      ref={rootRef}
      className={cn(tw.silkShell, "w-full text-ring-primary")}
      style={{ backgroundColor: slide.tone }}
      aria-label={`${slide.title} collection`}
    >
      <CollectionDetailHero slide={slide} count={count} />

      {/* —— Story —— */}
      <section
        data-story
        className={cn(
          tw.silkContent,
          "px-[clamp(1.25rem,5vw,4.5rem)] py-[clamp(4.5rem,11vw,7.5rem)]",
        )}
        aria-label="Collection story"
      >
        <div className="mx-auto grid w-full max-w-[94rem] grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-20">
          <div className="relative aspect-[5/4] w-full overflow-hidden">
            <div
              data-story-media
              className="absolute inset-0 will-change-[transform,clip-path]"
            >
              <LocalImage
                src={slide.leftImage}
                alt=""
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className={cn("object-cover", slide.leftObject)}
              />
              <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.12)_0%,transparent_40%,rgba(10,21,25,0.22)_100%)]" />
            </div>
          </div>

          <div className="max-w-[32rem]">
            <p data-story-copy className={cn(tw.label, slide.accent, "mb-5")}>
              The collection
            </p>
            <h2
              data-story-copy
              className="font-serif text-[clamp(2.1rem,3.8vw,3.2rem)] leading-[0.96] font-medium tracking-normal"
            >
              One metal language,{" "}
              <em className="font-normal text-ring-primary/55 italic">
                several hands
              </em>
            </h2>
            <p
              data-story-copy
              className="mt-6 font-serif text-[clamp(1.05rem,1.4vw,1.25rem)] leading-[1.65] text-ring-primary/68 italic"
            >
              {slide.story[0]}
            </p>
            <p
              data-story-copy
              className="mt-4 font-serif text-[clamp(1.05rem,1.4vw,1.25rem)] leading-[1.65] text-ring-primary/68 italic"
            >
              {slide.story[1]}
            </p>
          </div>
        </div>
      </section>

      {/* —— Products: dual-track masked slider —— */}
      <section
        id="pieces"
        data-products
        className={cn(tw.silkContent, "scroll-mt-14 md:scroll-mt-[-3.5rem]")}
        aria-label={`${slide.title} pieces`}
        style={
          {
            ["--cover-tone"]: slide.tone,
          } as CSSProperties
        }
      >
        <div className="mx-auto w-full max-w-[94rem] px-[clamp(1.25rem,5vw,4.5rem)] pt-[clamp(3rem,8vw,5rem)]">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p
                data-products-head
                className={cn(tw.label, slide.accent, "mb-3")}
              >
                Pieces in {slide.title}
              </p>
              <h2
                data-products-head
                className="font-serif text-[clamp(2rem,3.6vw,3.1rem)] leading-[0.96] font-medium"
              >
                Choose a design
              </h2>
            </div>
          </div>
          <Link href="/collection" prefetch={false} className="inline-flex min-h-10 items-center text-sm font-semibold underline underline-offset-4">
            Browse collections
          </Link>
        </div>

        {children}
      </section>

      <SiteFooter curveFill={slide.tone} curveSilk ambientGlow={false} />
    </main>
  );
}
