"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type {
  CollectionProduct,
  CollectionSlide,
} from "@/components/collection/collection-data";
import { collectionProductToStudioConfig } from "@/components/collection/product/collection-product-studio-config";
import { useProductDetailAnimations } from "@/components/collection/product/use-product-detail-animations";
import { StudioModelLoading } from "@/components/shop-3d/studio-model-loading";
import { BioringLogo } from "@/components/ui/bioring-logo";
import { SiteFooter } from "@/components/ui/site-footer";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

const RingEditorCanvas = dynamic(
  () =>
    import("@/components/shop-3d/ring-editor-canvas").then(
      (mod) => mod.RingEditorCanvas,
    ),
  {
    ssr: false,
    loading: () => <StudioModelLoading forceShow />,
  },
);

type ProductDetailPageProps = {
  slide: CollectionSlide;
  product: CollectionProduct;
  siblings: CollectionProduct[];
};

/**
 * Details block: sticky 3D (wheel = zoom) + page-scrolling dossier (wheel = scroll).
 * Product studies live in a separate section after the details block ends.
 */
export function ProductDetailPage({
  slide,
  product,
  siblings,
}: ProductDetailPageProps) {
  const rootRef = useRef<HTMLElement>(null);
  useProductDetailAnimations(rootRef);

  const gallery = product.gallery.length ? product.gallery : [product.image];
  const studioConfig = useMemo(
    () => collectionProductToStudioConfig(product),
    [product],
  );

  const studioHref = `/design/${product.studioProductId}`;
  const collectionHref = `/collection/${slide.id}`;

  const indexInCollection = slide.products.findIndex(
    (p) => p.id === product.id,
  );
  const prevProduct =
    indexInCollection > 0 ? slide.products[indexInCollection - 1] : null;
  const nextProduct =
    indexInCollection >= 0 && indexInCollection < slide.products.length - 1
      ? slide.products[indexInCollection + 1]
      : (siblings[0] ?? null);

  const specs = [
    { label: "Metal", value: product.metal },
    { label: "Stone", value: product.stoneLabel ?? "None" },
    { label: "Width", value: product.widthRange },
    { label: "Engraving", value: product.engraving },
    { label: "Finish", value: product.finish },
    { label: "Lead time", value: product.leadTime },
  ];

  return (
    <main
      ref={rootRef}
      className={cn(tw.silkShell, "w-full text-ring-primary")}
      style={{ backgroundColor: slide.tone }}
      aria-label={`${product.name} — product details`}
    >
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex items-center justify-between px-[clamp(1.25rem,4vw,3.5rem)] py-5 md:py-6">
        <Link href="/" className="group pointer-events-auto">
          <BioringLogo size="md" showMark={false} />
        </Link>
        <Link
          href={collectionHref}
          className={cn(
            tw.label,
            "pointer-events-auto inline-flex items-center gap-2 text-ring-primary/55 transition-colors duration-300 hover:text-ring-primary",
          )}
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.6} aria-hidden />
          {slide.title}
        </Link>
      </header>

      {/* —— Details only: 3D | dossier (studies come later) —— */}
      <section
        data-pdp-details
        className={cn(
          tw.silkContent,
          "mx-auto grid w-full max-w-[100rem] grid-cols-1 lg:grid-cols-[minmax(0,1.08fr)_minmax(26rem,0.92fr)]",
        )}
        aria-label="Product details"
      >
        <aside
          data-pdp-stage
          data-lenis-prevent-wheel
          className="relative z-20 h-[72svh] min-h-[28rem] touch-none contain-[layout_paint] lg:sticky lg:top-0 lg:h-svh lg:min-h-svh"
        >
          <div
            className={cn(
              "absolute inset-0 isolate overflow-hidden",
              tw.silkOverlay,
            )}
            style={{ backgroundColor: slide.tone }}
          >
            <div className="pointer-events-none absolute inset-0 z-1 bg-[radial-gradient(ellipse_60%_50%_at_50%_42%,rgba(255,255,255,0.55),transparent_72%),linear-gradient(180deg,rgba(255,255,255,0.2)_0%,transparent_40%,rgba(10,21,25,0.06)_100%)]" />
            <RingEditorCanvas
              config={studioConfig}
              offsetX={0.16}
              variant="preview"
              className="relative z-10 h-full! w-full!"
            />
          </div>
        </aside>

        <div
          className="relative border-t border-ring-primary/10 px-[clamp(1.5rem,5vw,3.75rem)] pt-14 pb-20 lg:border-t-0 lg:border-l lg:border-ring-primary/10 lg:pt-28 lg:pb-28"
          aria-label="Product information"
        >
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_40%_at_100%_0%,rgba(255,255,255,0.35),transparent_60%)]" />

          <div className="relative z-10 mx-auto w-full max-w-[40rem] lg:mx-0 lg:max-w-none">
            <p data-pdp-line className={cn(tw.label, slide.accent, "mb-7")}>
              {slide.eyebrow}
            </p>

            <h1
              data-pdp-line
              className="font-serif text-[clamp(3rem,6.2vw,5rem)] leading-[0.9] font-medium tracking-normal"
            >
              {product.name}
            </h1>

            <p
              data-pdp-line
              className="mt-6 font-serif text-[clamp(1.25rem,2vw,1.55rem)] leading-relaxed text-ring-primary/58 italic"
            >
              {product.subtitle}
            </p>

            <div
              data-pdp-line
              className="mt-10 flex flex-wrap items-baseline justify-between gap-4 border-y border-ring-primary/12 py-6"
            >
              <p className="font-serif text-[clamp(1.65rem,2.4vw,2.1rem)] tracking-tight">
                {product.priceLabel}
              </p>
              <p className={cn(tw.label, "text-ring-primary/38")}>
                {slide.title} collection
              </p>
            </div>

            <p
              data-pdp-line
              className="mt-10 font-serif text-[clamp(1.15rem,1.55vw,1.35rem)] leading-[1.75] text-ring-primary/74 italic"
            >
              {product.description}
            </p>

            <div
              data-pdp-line
              className="mt-11 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <Link
                href={studioHref}
                className={cn(
                  tw.btnPrimary,
                  "inline-flex items-center justify-center gap-2.5 px-8 py-4 text-[11px]",
                )}
              >
                Design this piece
                <ArrowUpRight
                  className="size-4"
                  strokeWidth={1.7}
                  aria-hidden
                />
              </Link>
              <Link
                href={collectionHref}
                className={cn(
                  tw.btnOutline,
                  "inline-flex items-center justify-center px-7 py-4 text-[11px]",
                )}
              >
                All {slide.title} pieces
              </Link>
            </div>

            <div className="mt-16">
              <p className={cn(tw.label, "mb-6 text-ring-primary/40")}>
                Specifications
              </p>
              <ul className="border-t border-ring-primary/12">
                {specs.map((spec) => (
                  <li
                    key={spec.label}
                    data-pdp-spec
                    className="grid grid-cols-[8.5rem_1fr] gap-5 border-b border-ring-primary/10 py-4 sm:grid-cols-[10rem_1fr]"
                  >
                    <span className={cn(tw.label, "pt-1 text-ring-primary/36")}>
                      {spec.label}
                    </span>
                    <span className="font-serif text-[clamp(1.12rem,1.4vw,1.28rem)] leading-snug text-ring-primary/88">
                      {spec.value}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-16 space-y-6">
              <p className={cn(tw.label, slide.accent)}>Atelier note</p>
              <p className="font-serif text-[clamp(1.18rem,1.6vw,1.4rem)] leading-[1.75] text-ring-primary/70 italic">
                {product.story[0]}
              </p>
              <p className="font-serif text-[clamp(1.18rem,1.6vw,1.4rem)] leading-[1.75] text-ring-primary/70 italic">
                {product.story[1]}
              </p>
            </div>

            <div className="mt-20">
              <p className={cn(tw.label, "mb-10 text-ring-primary/40")}>
                How it is made
              </p>
              <ol className="space-y-12">
                {product.craftBeats.map((beat) => (
                  <li
                    key={beat.label}
                    data-pdp-craft
                    className="grid grid-cols-[auto_1fr] gap-6"
                  >
                    <span
                      className={cn(
                        tw.label,
                        "pt-1.5 text-ring-primary/32 tabular-nums",
                      )}
                    >
                      {beat.label.split("—")[0]?.trim() ?? beat.label}
                    </span>
                    <div>
                      <h2 className="font-serif text-[clamp(1.65rem,2.5vw,2.15rem)] leading-[1.05] font-medium">
                        {beat.title}
                      </h2>
                      <p className="mt-4 font-serif text-[clamp(1.1rem,1.4vw,1.25rem)] leading-[1.7] text-ring-primary/62 italic">
                        {beat.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <aside className="mt-20 border border-ring-primary/12 bg-white/25 px-7 py-8 backdrop-blur-[2px] md:px-8 md:py-9">
              <p className={cn(tw.label, slide.accent, "mb-5")}>Memory card</p>
              <p className="font-serif text-[clamp(1.15rem,1.5vw,1.32rem)] leading-[1.7] text-ring-primary/70 italic">
                {product.memoryNote}
              </p>
            </aside>
          </div>
        </div>
      </section>

      {/* —— Product studies: only after details are fully past —— */}
      <section
        data-pdp-studies
        className={cn(
          tw.silkContent,
          "border-t border-ring-primary/10 px-[clamp(1.25rem,5vw,4.5rem)] py-[clamp(4rem,10vw,7rem)]",
        )}
        aria-label="Product studies"
      >
        <div className="mx-auto w-full max-w-[100rem]">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-6 md:mb-14">
            <div>
              <p className={cn(tw.label, slide.accent, "mb-4")}>Gallery</p>
              <h2 className="font-serif text-[clamp(2rem,3.6vw,3.1rem)] leading-[0.96] font-medium">
                Product studies
              </h2>
            </div>
            <p className="max-w-[24rem] font-serif text-[1.08rem] leading-relaxed text-ring-primary/52 italic">
              Still frames of {product.name} — the same metal language,
              different light.
            </p>
          </div>

          <ul className="columns-1 gap-x-8 [column-fill:balance] sm:columns-2 sm:gap-x-10 lg:columns-3 lg:gap-x-12">
            {gallery.map((src, index) => {
              const aspect = [
                "aspect-[4/5]",
                "aspect-[2/3]",
                "aspect-[1/1]",
                "aspect-[3/5]",
              ][index % 4];

              return (
                <li
                  key={src}
                  data-pdp-film
                  className="mb-8 break-inside-avoid will-change-[clip-path] sm:mb-10"
                >
                  <div
                    className={cn(
                      "relative w-full overflow-hidden bg-white/20",
                      aspect,
                    )}
                  >
                    <Image
                      src={src}
                      alt={`${product.name} study ${index + 1}`}
                      fill
                      sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
                      className={cn("object-cover", product.objectPosition)}
                    />
                    <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.08)_0%,transparent_40%,rgba(10,21,25,0.18)_100%)]" />
                    <span
                      className={cn(
                        tw.label,
                        "absolute top-4 left-4 text-txt-inverse/70",
                      )}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <nav
        data-pdp-nav
        className={cn(
          tw.silkContent,
          "border-t border-ring-primary/10 px-[clamp(1.25rem,4vw,3.5rem)] py-12 md:py-16",
        )}
        aria-label="Adjacent pieces"
      >
        <div className="mx-auto flex w-full max-w-[100rem] flex-col gap-8 sm:flex-row sm:items-stretch sm:justify-between">
          {prevProduct ? (
            <Link
              href={`/collection/${slide.id}/${prevProduct.id}`}
              className="group flex max-w-md items-start gap-4 text-left transition-opacity hover:opacity-80"
            >
              <ChevronLeft
                className="mt-1 size-4 shrink-0 text-ring-primary/40 transition-transform group-hover:-translate-x-0.5"
                strokeWidth={1.5}
              />
              <div>
                <p className={cn(tw.label, "text-ring-primary/35")}>Previous</p>
                <p className="mt-2 font-serif text-[clamp(1.35rem,2.2vw,1.75rem)] leading-tight">
                  {prevProduct.name}
                </p>
                <p className="mt-1 font-serif text-[1.05rem] text-ring-primary/50 italic">
                  {prevProduct.subtitle}
                </p>
              </div>
            </Link>
          ) : (
            <div />
          )}

          {nextProduct ? (
            <Link
              href={`/collection/${slide.id}/${nextProduct.id}`}
              className="group flex max-w-md items-start gap-4 text-right transition-opacity hover:opacity-80 sm:ml-auto sm:flex-row-reverse"
            >
              <ChevronRight
                className="mt-1 size-4 shrink-0 text-ring-primary/40 transition-transform group-hover:translate-x-0.5"
                strokeWidth={1.5}
              />
              <div>
                <p className={cn(tw.label, "text-ring-primary/35")}>Next</p>
                <p className="mt-2 font-serif text-[clamp(1.35rem,2.2vw,1.75rem)] leading-tight">
                  {nextProduct.name}
                </p>
                <p className="mt-1 font-serif text-[1.05rem] text-ring-primary/50 italic">
                  {nextProduct.subtitle}
                </p>
              </div>
            </Link>
          ) : null}
        </div>
      </nav>

      <div
        className={cn(
          tw.silkContent,
          "px-[clamp(1.25rem,4vw,3.5rem)] pt-10 pb-[clamp(3.5rem,8vw,5rem)] text-center",
        )}
      >
        <Link
          href={studioHref}
          className={cn(
            tw.btnPrimary,
            "inline-flex items-center justify-center gap-2.5 px-8 py-4 text-[11px]",
          )}
        >
          Begin in Ring Studio
          <ArrowUpRight className="size-4" strokeWidth={1.7} aria-hidden />
        </Link>
      </div>

      <SiteFooter curveFill={slide.tone} curveSilk ambientGlow={false} />
    </main>
  );
}
