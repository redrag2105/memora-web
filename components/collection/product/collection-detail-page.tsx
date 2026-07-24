"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { CollectionSlide } from "@/components/collection/collection-data";
import { useCollectionDetailAnimations } from "@/components/collection/product/use-collection-detail-animations";
import { BioringLogo } from "@/components/ui/bioring-logo";
import { SiteFooter } from "@/components/ui/site-footer";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

type CollectionDetailPageProps = {
  slide: CollectionSlide;
};

export function CollectionDetailPage({ slide }: CollectionDetailPageProps) {
  const rootRef = useRef<HTMLElement>(null);
  useCollectionDetailAnimations(rootRef);

  const fromPrice = slide.products.reduce((lowest, product) => {
    const match = product.priceLabel.match(/[\d,]+/);
    if (!match) return lowest;
    const value = Number(match[0].replace(/,/g, ""));
    return lowest === 0 || value < lowest ? value : lowest;
  }, 0);

  return (
    <main
      ref={rootRef}
      className="relative w-full overflow-x-clip text-ring-primary"
      style={{ backgroundColor: slide.tone }}
      aria-label={`${slide.title} collection`}
    >
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between px-[clamp(1.25rem,4vw,3.5rem)] py-5 md:py-7">
        <Link href="/" className="group pointer-events-auto">
          <BioringLogo size="md" />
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
      <section className="relative min-h-[100svh] overflow-hidden">
        <div className="pointer-events-none absolute inset-0">
          <Image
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
              background: `linear-gradient(180deg, ${slide.tone}ee 0%, ${slide.tone}cc 42%, ${slide.tone} 100%)`,
            }}
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_70%_20%,rgba(255,255,255,0.55),transparent_70%)]" />
        </div>

        <div className="relative z-10 mx-auto grid min-h-[100svh] w-full max-w-[94rem] grid-cols-1 items-end gap-10 px-[clamp(1.25rem,5vw,4.5rem)] pt-28 pb-16 md:grid-cols-[minmax(0,1.05fr)_minmax(16rem,0.7fr)] md:items-center md:gap-16 md:pb-20">
          <div className="max-w-[36rem]">
            <p data-hero-reveal className={cn(tw.label, slide.accent, "mb-5")}>
              Chapter {slide.chapter} · {slide.eyebrow}
            </p>
            <h1
              data-hero-reveal
              className="max-w-[10.5ch] whitespace-nowrap px-[0.04em] font-serif text-[clamp(3.4rem,10vw,7.4rem)] leading-[0.86] font-medium tracking-normal text-ring-primary"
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
                <ArrowUpRight className="size-4" strokeWidth={1.7} aria-hidden />
              </a>
              <p className={cn(tw.label, "text-ring-primary/40")}>
                {slide.products.length} designs
                {fromPrice > 0
                  ? ` · from $${fromPrice.toLocaleString("en-US")}`
                  : null}
              </p>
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
                <Image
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
        className="relative px-[clamp(1.25rem,5vw,4.5rem)] py-[clamp(4.5rem,11vw,7.5rem)]"
        aria-label="Collection story"
      >
        <div className="mx-auto grid w-full max-w-[94rem] grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-20">
          <div className="relative aspect-[5/4] w-full overflow-hidden">
            <div
              data-story-media
              className="absolute inset-0 will-change-[transform,clip-path]"
            >
              <Image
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

      {/* —— Products —— */}
      <section
        id="pieces"
        data-products
        className="relative px-[clamp(1.25rem,5vw,4.5rem)] pb-[clamp(5rem,12vw,8rem)]"
        aria-label={`${slide.title} pieces`}
      >
        <div className="mx-auto w-full max-w-[94rem]">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-6 md:mb-14">
            <div>
              <p
                data-products-head
                className={cn(tw.label, slide.accent, "mb-4")}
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
            <p
              data-products-head
              className="max-w-[22rem] font-serif text-[1.05rem] leading-relaxed text-ring-primary/55 italic"
            >
              Open any piece for the full dossier — materials, craft notes, and
              a path into Ring Studio.
            </p>
          </div>

          <ul className="columns-1 gap-x-8 sm:columns-2 sm:gap-x-10 lg:gap-x-12 [column-fill:balance]">
            {slide.products.map((product, index) => {
              const aspectByRhythm = [
                "aspect-[4/5]",
                "aspect-[2/3]",
                "aspect-[1/1]",
                "aspect-[3/5]",
              ][index % 4];

              return (
                <li
                  key={product.id}
                  data-product-card
                  className="mb-8 break-inside-avoid will-change-[transform,clip-path] sm:mb-10 lg:mb-12"
                >
                  <Link
                    href={`/collection/${slide.id}/${product.id}`}
                    className="group relative block cursor-pointer overflow-hidden bg-white/25 outline-none transition-transform duration-500 ease-out hover:-translate-y-0.5 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
                  >
                    <div className={cn("relative w-full", aspectByRhythm)}>
                      <Image
                        src={product.image}
                        alt={product.name}
                        fill
                        sizes="(min-width: 640px) 45vw, 100vw"
                        className={cn(
                          "object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]",
                          product.objectPosition,
                        )}
                      />
                      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.1)_0%,transparent_42%,rgba(10,21,25,0.18)_100%)] transition-opacity duration-500 group-hover:opacity-40 group-focus-visible:opacity-40" />

                      <span
                        className={cn(
                          tw.label,
                          "absolute top-4 left-4 z-10 text-txt-inverse/78 drop-shadow-sm md:top-5 md:left-5",
                        )}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>

                      {/* Footer overlay — slides up from bottom edge on hover/focus */}
                      <div className="absolute inset-x-0 bottom-0 z-20 translate-y-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-focus-visible:translate-y-0">
                        <div className="bg-[linear-gradient(180deg,transparent_0%,rgba(8,14,16,0.55)_28%,rgba(8,14,16,0.88)_100%)] px-5 pt-12 pb-5 md:px-6 md:pb-6">
                          <div className="flex items-end justify-between gap-4">
                            <div className="min-w-0">
                              <h3 className="font-serif text-[clamp(1.4rem,2.1vw,1.85rem)] leading-[1.05] font-medium tracking-normal text-txt-inverse">
                                {product.name}
                              </h3>
                              <p className="mt-1.5 truncate font-serif text-[1.02rem] leading-snug text-txt-inverse/68 italic">
                                {product.subtitle}
                              </p>
                              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                                <p
                                  className={cn(
                                    tw.label,
                                    "text-txt-inverse/45",
                                  )}
                                >
                                  {product.metal}
                                </p>
                                <span
                                  className="text-txt-inverse/25"
                                  aria-hidden
                                >
                                  ·
                                </span>
                                <p
                                  className={cn(
                                    tw.label,
                                    "text-txt-inverse/55",
                                  )}
                                >
                                  {product.priceLabel}
                                </p>
                              </div>
                            </div>
                            <ArrowUpRight
                              className="mb-0.5 size-4 shrink-0 text-txt-inverse/85"
                              strokeWidth={1.6}
                              aria-hidden
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* —— Coda —— */}
      <section
        data-coda
        className="relative px-[clamp(1.25rem,5vw,4.5rem)] py-[clamp(4.5rem,12vw,7.5rem)] pb-[clamp(5rem,13vw,8.5rem)]"
        aria-label="Continue"
      >
        <div className="relative z-10 mx-auto max-w-[28rem] text-center">
          <p data-coda-reveal className={cn(tw.label, slide.accent)}>
            Continue
          </p>
          <div
            data-coda-reveal
            className="mx-auto mt-5 h-px w-24 bg-linear-to-r from-transparent via-ring-primary/25 to-transparent"
          />
          <h2
            data-coda-reveal
            className="mt-8 font-serif text-[clamp(2rem,3.8vw,3.2rem)] leading-[1.02] font-medium"
          >
            Another chapter{" "}
            <em className="font-normal text-ring-primary/55 italic">awaits</em>
          </h2>
          <p
            data-coda-reveal
            className="mx-auto mt-6 max-w-[22rem] font-serif text-[1.08rem] leading-relaxed text-ring-primary/52 italic"
          >
            Return to the gallery for the next collection — Studio opens from
            each piece’s detail page.
          </p>
          <div data-coda-reveal className="mt-10">
            <Link
              href="/collection"
              className={cn(
                tw.btnPrimary,
                "inline-flex items-center justify-center gap-2.5 px-9 py-3.5",
              )}
            >
              Back to collections
              <ArrowUpRight className="size-4" strokeWidth={1.7} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter curveFill={slide.tone} />
    </main>
  );
}
