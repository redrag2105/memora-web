"use client";

import Link from "next/link";
import { useRef, type CSSProperties } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { CollectionSlide } from "@/components/collection/collection-data";
import { DesignCoverflowCarousel } from "@/components/collection/product/design-coverflow-carousel";
import { useCollectionDetailAnimations } from "@/components/collection/product/use-collection-detail-animations";
import { PublicRingTemplateList } from "@/components/collection/public-ring-template-list";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { LocalImage } from "@/components/ui/local-image";
import { SiteFooter } from "@/components/ui/site-footer";
import { formatVND } from "@/lib/formatters";
import type { PublishedCollectionPieces } from "@/lib/catalog/published-collection";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

type CollectionDetailPageProps = {
  slide: CollectionSlide;
  published?: PublishedCollectionPieces;
};

export function CollectionDetailPage({ slide, published }: CollectionDetailPageProps) {
  const rootRef = useRef<HTMLElement>(null);
  useCollectionDetailAnimations(rootRef);

  const fromPrice = slide.products.reduce((lowest, product) => {
    const value = product.basePrice;
    if (!value || value <= 0) return lowest;
    return lowest === 0 || value < lowest ? value : lowest;
  }, 0);
  const designCount = published ? published.state === "ready" && published.uncheckedCount === 0
    ? published.matches.length : null : slide.products.length;

  return (
    <main
      ref={rootRef}
      className={cn(tw.silkShell, "w-full text-ring-primary")}
      style={{ backgroundColor: slide.tone }}
      aria-label={`${slide.title} collection`}
    >
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between px-[clamp(1.25rem,4vw,3.5rem)] py-5 md:py-7">
        <Link href="/" className="group pointer-events-auto">
          <MemoraLogo size="md" />
        </Link>
        <Link
          href="/collection"
          className={cn(
            tw.label,
            "pointer-events-auto inline-flex items-center gap-2 text-ring-primary/55 transition-colors duration-300 hover:text-ring-primary",
          )}
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.6} aria-hidden />
          All collections
        </Link>
      </header>

      {/* —— Hero —— */}
      <section className={cn(tw.silkContent, "min-h-svh overflow-hidden")}>
        {/*
          Hero washes fade out before the section end so the page silk shell
          shows through — no hard tone plate cutting into the story below.
        */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            maskImage:
              "linear-gradient(180deg, #000 0%, #000 58%, rgba(0,0,0,0.45) 78%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(180deg, #000 0%, #000 58%, rgba(0,0,0,0.45) 78%, transparent 100%)",
          }}
        >
          <LocalImage
            src={slide.leftImage}
            alt=""
            fill
            priority
            sizes="100vw"
            className={cn("object-cover opacity-[0.22]", slide.leftObject)}
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, ${slide.tone}f2 0%, ${slide.tone}c7 48%, ${slide.tone}66 100%)`,
            }}
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_70%_20%,rgba(255,255,255,0.55),transparent_70%)]" />
        </div>

        <div className="relative z-10 mx-auto grid min-h-svh w-full max-w-[94rem] grid-cols-1 items-end gap-10 px-[clamp(1.25rem,5vw,4.5rem)] pt-28 pb-16 md:grid-cols-[minmax(0,1.05fr)_minmax(16rem,0.7fr)] md:items-center md:gap-16 md:pb-20">
          <div className="max-w-[36rem]">
            <p data-hero-reveal className={cn(tw.label, slide.accent, "mb-5")}>
              Chapter {slide.chapter} · {slide.eyebrow}
            </p>
            <h1
              data-hero-reveal
              className="max-w-[10.5ch] px-[0.04em] font-serif text-[clamp(3.4rem,10vw,7.4rem)] leading-[0.86] font-medium tracking-normal whitespace-nowrap text-ring-primary"
            >
              {slide.title}
            </h1>
            <p
              data-hero-reveal
              className="mt-6 max-w-[28rem] font-serif text-[clamp(1.15rem,1.7vw,1.45rem)] leading-[1.5] font-normal text-ring-primary/62 italic"
            >
              {slide.subtitle}
            </p>
            <div
              data-hero-reveal
              className="mt-9 flex flex-wrap items-center gap-5"
            >
              <a
                href="#pieces"
                className={cn(
                  tw.btnPrimary,
                  "inline-flex items-center justify-center gap-2.5 px-7 py-3.5",
                )}
              >
                View pieces
                <ArrowUpRight
                  className="size-4"
                  strokeWidth={1.7}
                  aria-hidden
                />
              </a>
              {designCount !== null && (
                <p className={cn(tw.label, "text-ring-primary/40")}>
                  {designCount} {designCount === 1 ? "design" : "designs"}
                  {fromPrice > 0 ? ` · from ${formatVND(fromPrice)}` : null}
                </p>
              )}
            </div>
          </div>

          <div className="mx-auto flex w-full max-w-[18rem] justify-center md:max-w-[20rem] md:justify-end">
            <div className="relative aspect-[0.72] w-full">
              <div
                data-hero-frame
                className={cn(
                  "pointer-events-none absolute inset-0 rounded-t-full border border-ring-primary/28 will-change-[transform,opacity,clip-path]",
                  slide.frameOffset,
                )}
                aria-hidden
              />
              <div
                data-hero-media
                className="relative h-full w-full overflow-hidden rounded-t-full bg-white/20 will-change-[transform,opacity,clip-path]"
              >
                <LocalImage
                  src={slide.productImage}
                  alt={`${slide.title} collection`}
                  fill
                  priority
                  sizes="(min-width: 768px) 20rem, 70vw"
                  className={cn("object-cover", slide.productObject)}
                />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.2)_0%,transparent_42%,rgba(10,21,25,0.16)_100%)]" />
              </div>
            </div>
          </div>
        </div>
      </section>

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
        className={tw.silkContent}
        aria-label={`${slide.title} pieces`}
        style={
          {
            ["--cover-tone"]: slide.tone,
          } as CSSProperties
        }
      >
        <div className="mx-auto w-full max-w-[94rem] px-[clamp(1.25rem,5vw,4.5rem)] pt-[clamp(3rem,8vw,5rem)]">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-6 md:mb-10">
            <div>
              <p
                data-products-head
                className={cn(tw.label, slide.accent, "mb-4")}
              >
                {published ? "Ring catalog" : `Pieces in ${slide.title}`}
              </p>
              <h2
                data-products-head
                className="font-serif text-[clamp(2rem,3.6vw,3.1rem)] leading-[0.96] font-medium"
              >
                {published?.state === "ready" ? `Designs in ${published.material.name}` : "Choose a design"}
              </h2>
            </div>
            {!published && (
              <p
                data-products-head
                className="max-w-[22rem] font-serif text-[1.05rem] leading-relaxed text-ring-primary/55 italic"
              >
                One flick, one design — each piece snaps through the frame. Open
                any design for the dossier and Ring Studio.
              </p>
            )}
          </div>
          {published && <PublishedPieces chapterId={slide.id} published={published} />}
        </div>

        {!published && (
          <DesignCoverflowCarousel
            products={slide.products}
            collectionId={slide.id}
            accentClassName={slide.accent}
          />
        )}
      </section>

      <SiteFooter curveFill={slide.tone} curveSilk ambientGlow={false} />
    </main>
  );
}

function PublishedPieces({ chapterId, published }: { chapterId: string; published: PublishedCollectionPieces }) {
  const ready = published.state === "ready";
  const incomplete = ready && published.uncheckedCount > 0;

  return (
    <div className="space-y-4 pb-14">
      {(published.state === "unavailable" || incomplete) && (
        <p role="status" className="max-w-prose text-sm leading-relaxed">
          {ready && published.matches.length > 0
            ? "Some designs could not be checked. Only confirmed designs are shown."
            : "Design availability is temporarily unavailable."}{" "}
          <a href={`/collection/${chapterId}#pieces`} className="font-semibold underline underline-offset-4">Try again</a>
        </p>
      )}
      {ready && published.matches.length > 0 ? (
        <PublicRingTemplateList templates={published.matches} materialCode={published.material.materialCode} heading="h3" />
      ) : ready && !incomplete && (
        <p className="text-sm">No published designs are available in this material.</p>
      )}
      <Link href="/collection/catalog" prefetch={false} className="inline-flex pt-2 text-sm font-semibold underline underline-offset-4">
        Browse all rings
      </Link>
    </div>
  );
}
