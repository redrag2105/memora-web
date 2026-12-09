"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { Suspense, use, useMemo, useRef, useState } from "react";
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
import { CollectionLinkProgress } from "@/components/collection/collection-link-progress";
import { useProductDetailAnimations } from "@/components/collection/product/use-product-detail-animations";
import { StudioModelLoading } from "@/components/shop-3d/studio-model-loading";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { SiteFooter } from "@/components/ui/site-footer";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import type { PublicCatalogMaterial } from "@/lib/catalog/public-catalog";
import { tw } from "@/lib/ui/memora-tw";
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

type PieceMaterial = {
  code: PublicCatalogMaterial["materialCode"];
  name: string;
  sizes?: string;
  resize?: string;
};

function previewColor(material: PieceMaterial) {
  return metalPreviewColor(material.name, material.code);
}

function ProductModel({ model, config }: {
  model: Promise<string | undefined>;
  config: ReturnType<typeof collectionProductToStudioConfig>;
}) {
  const modelUrl = use(model);
  return modelUrl ? <RingCanvasErrorBoundary key={modelUrl} fallback={<UnavailablePreview />}>
    <RingEditorCanvas config={{ ...config, modelUrl }} showEngravingControls={false} offsetX={0.16}
      variant="preview" className="relative z-10 h-full! w-full!" />
  </RingCanvasErrorBoundary> : <UnavailablePreview />;
}

type ProductDetailPageProps = {
  slide: CollectionSlide;
  product: CollectionProduct;
  siblings: CollectionProduct[];
  model: Promise<string | undefined>;
  published: {
    initialMaterial: PieceMaterial;
    materials: PieceMaterial[];
    specs: { label: string; value: string }[];
  };
};

/**
 * Details block: sticky 3D (wheel = zoom) + page-scrolling dossier (wheel = scroll).
 * Product studies live in a separate section after the details block ends.
 */
export function ProductDetailPage({
  slide,
  product,
  siblings,
  model,
  published,
}: ProductDetailPageProps) {
  const rootRef = useRef<HTMLElement>(null);
  useProductDetailAnimations(rootRef);
  const [material, setMaterial] = useState(published.initialMaterial);

  const gallery = product.gallery.length ? product.gallery : product.image ? [product.image] : [];
  const studioConfig = useMemo(
    () => ({
      ...collectionProductToStudioConfig({ ...product, metal: material.name, metalColor: previewColor(material) }),
      engraving: "none" as const,
    }),
    [product, material],
  );

  const studioHref = `/design/${product.id}?${new URLSearchParams({ collection: slide.id, material: material.code })}`;
  const collectionHref = `/collection/${slide.id}#pieces`;
  const specs = [
    { label: "Metal", value: material.name },
    ...(material.sizes ? [{ label: "Standard sizes", value: material.sizes }] : []),
    ...(material.resize ? [{ label: "Resize range", value: material.resize }] : []),
    ...published.specs,
  ];

  function selectMaterial(option: PieceMaterial) {
    if (option.code === material.code) return;
    setMaterial(option);
    const url = new URL(window.location.href);
    url.searchParams.set("material", option.code);
    window.history.replaceState(null, "", url);
  }

  const indexInCollection = slide.products.findIndex(
    (p) => p.id === product.id,
  );
  const prevProduct =
    indexInCollection > 0 ? slide.products[indexInCollection - 1] : null;
  const nextProduct =
    indexInCollection >= 0 && indexInCollection < slide.products.length - 1
      ? slide.products[indexInCollection + 1]
      : (siblings[0] ?? null);

  return (
    <main
      ref={rootRef}
      className={cn(tw.silkShell, "w-full text-ring-primary")}
      style={{ backgroundColor: slide.tone }}
      aria-label={`${product.name} — product details`}
    >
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
          className="relative z-20 h-[65svh] min-h-[23rem] touch-none contain-[layout_paint] lg:sticky lg:top-16 lg:h-[calc(100svh-4rem)] lg:min-h-[28rem]"
        >
          <div
            className={cn(
              "absolute inset-0 isolate overflow-hidden",
              tw.silkOverlay,
            )}
            style={{ backgroundColor: slide.tone }}
          >
            <div className="pointer-events-none absolute inset-0 z-1 bg-[radial-gradient(ellipse_60%_50%_at_50%_42%,rgba(255,255,255,0.55),transparent_72%),linear-gradient(180deg,rgba(255,255,255,0.2)_0%,transparent_40%,rgba(10,21,25,0.06)_100%)]" />
            <Suspense fallback={<StudioModelLoading forceShow />}>
              <ProductModel model={model} config={studioConfig} />
            </Suspense>
            {published.materials.length > 1 && (
              <fieldset className="absolute inset-x-3 bottom-5 z-20 mx-auto max-w-[38rem] touch-auto sm:bottom-8">
                <legend className={cn(tw.label, "mx-auto mb-2.5 text-ring-primary/75")}>Material</legend>
                <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
                  {published.materials.map((option) => (
                    <button
                      key={option.code}
                      type="button"
                      aria-pressed={material.code === option.code}
                      onClick={() => selectMaterial(option)}
                      className={cn(
                        "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium leading-tight text-ring-primary transition-[background-color,border-color,scale] duration-150 hover:border-ring-primary/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary motion-safe:active:scale-95 sm:min-h-10 sm:px-3",
                        material.code === option.code ? "border-ring-primary/75 bg-white" : "border-ring-primary/20 bg-ring-background/90 hover:bg-white",
                      )}
                    >
                      <span aria-hidden className="size-2.5 shrink-0 rounded-full border border-ring-primary/25" style={{ backgroundColor: previewColor(option) }} />
                      {option.name}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
          </div>
        </aside>

        <div
          className="relative border-t border-ring-primary/10 px-[clamp(1.5rem,5vw,3.75rem)] pt-4 pb-20 lg:border-t-0 lg:border-l lg:border-ring-primary/10 lg:pt-12 lg:pb-28"
          aria-label="Product information"
        >
          <Link href={collectionHref}
            className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2">
            <CollectionLinkProgress><ArrowLeft className="size-4" aria-hidden /></CollectionLinkProgress>
            {slide.title} collection
          </Link>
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

            {product.subtitle && <p
              data-pdp-line
              className="mt-6 font-serif text-[clamp(1.25rem,2vw,1.55rem)] leading-relaxed text-ring-primary/58 italic"
            >
              {product.subtitle}
            </p>}

            <div
              data-pdp-line
              className="mt-10 flex flex-wrap items-baseline justify-between gap-4 border-y border-ring-primary/12 py-6"
            >
              {product.priceLabel && <p className="font-serif text-[clamp(1.65rem,2.4vw,2.1rem)] tracking-tight">
                {product.priceLabel}
              </p>}
              <p className={cn(tw.label, "text-ring-primary/38")}>
                {slide.title} collection
              </p>
            </div>

            {product.description && <p
              data-pdp-line
              className="mt-10 font-serif text-[clamp(1.15rem,1.55vw,1.35rem)] leading-[1.75] text-ring-primary/74 italic"
            >
              {product.description}
            </p>}

            <div
              data-pdp-line
              className="mt-11 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <Link
                href={studioHref}
                className={cn(
                  tw.btnPrimary,
                  "inline-flex items-center justify-center gap-2.5 px-8 py-4 text-[11px] motion-safe:active:scale-[0.97]",
                )}
              >
                Design this piece
                <CollectionLinkProgress><ArrowUpRight className="size-4" strokeWidth={1.7} /></CollectionLinkProgress>
              </Link>
              <Link
                href={collectionHref}
                className={cn(
                  tw.btnOutline,
                  "relative inline-flex items-center justify-center px-7 py-4 text-[11px] motion-safe:active:scale-[0.97]",
                )}
              >
                All {slide.title} pieces
                <CollectionLinkProgress className="absolute right-2.5" />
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
                    className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 border-b border-ring-primary/10 py-4 sm:grid-cols-[10rem_1fr]"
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

            {(product.story[0] || product.story[1]) && <div className="mt-16 space-y-6">
              <p className={cn(tw.label, slide.accent)}>Atelier note</p>
              <p className="font-serif text-[clamp(1.18rem,1.6vw,1.4rem)] leading-[1.75] text-ring-primary/70 italic">
                {product.story[0]}
              </p>
              <p className="font-serif text-[clamp(1.18rem,1.6vw,1.4rem)] leading-[1.75] text-ring-primary/70 italic">
                {product.story[1]}
              </p>
            </div>}

            {product.craftBeats.length > 0 && <div className="mt-20">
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
            </div>}

            {product.memoryNote && <aside className="mt-20 border border-ring-primary/12 bg-white/25 px-7 py-8 backdrop-blur-[2px] md:px-8 md:py-9">
              <p className={cn(tw.label, slide.accent, "mb-5")}>Memory card</p>
              <p className="font-serif text-[clamp(1.15rem,1.5vw,1.32rem)] leading-[1.7] text-ring-primary/70 italic">
                {product.memoryNote}
              </p>
            </aside>}
          </div>
        </div>
      </section>

      {/* —— Product studies: only after details are fully past —— */}
      {gallery.length > 0 && <section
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
      </section>}

      {(prevProduct || nextProduct) && <nav
        data-pdp-nav
        className={cn(
          tw.silkContent,
          "border-t border-ring-primary/10 px-[clamp(1.25rem,4vw,3.5rem)] py-6 md:py-8",
        )}
        aria-label="Adjacent pieces"
      >
        <div className="mx-auto flex w-full max-w-[100rem] flex-col gap-8 sm:flex-row sm:items-stretch sm:justify-between">
          {prevProduct ? (
            <Link
              href={`/collection/${slide.id}/${prevProduct.id}`}
              className="group flex max-w-md items-start gap-3 py-2 text-left transition-[opacity,scale] hover:opacity-75 motion-safe:active:scale-[0.97]"
            >
              <CollectionLinkProgress className="mt-0.5"><ChevronLeft className="size-4 transition-transform motion-safe:group-hover:-translate-x-0.5" strokeWidth={1.5} /></CollectionLinkProgress>
              <div>
                <p className={cn(tw.label, "text-ring-primary/35")}>Previous</p>
                <p className="mt-1 font-serif text-[clamp(1.35rem,2.2vw,1.75rem)] leading-tight">
                  {prevProduct.name}
                </p>
              </div>
            </Link>
          ) : null}

          {nextProduct ? (
            <Link
              href={`/collection/${slide.id}/${nextProduct.id}`}
              className="group flex max-w-md items-start gap-3 py-2 text-left transition-[opacity,scale] hover:opacity-75 motion-safe:active:scale-[0.97] sm:ml-auto sm:flex-row-reverse sm:text-right"
            >
              <CollectionLinkProgress className="mt-0.5"><ChevronRight className="size-4 transition-transform motion-safe:group-hover:translate-x-0.5" strokeWidth={1.5} /></CollectionLinkProgress>
              <div>
                <p className={cn(tw.label, "text-ring-primary/35")}>Next</p>
                <p className="mt-1 font-serif text-[clamp(1.35rem,2.2vw,1.75rem)] leading-tight">
                  {nextProduct.name}
                </p>
              </div>
            </Link>
          ) : null}
        </div>
      </nav>}

      <SiteFooter curveFill={slide.tone} curveSilk ambientGlow={false} />
    </main>
  );
}

function UnavailablePreview() {
  return <p role="status" className="relative z-10 grid h-full place-items-center px-6 text-center text-sm">
    The 3D preview is temporarily unavailable.
  </p>;
}
