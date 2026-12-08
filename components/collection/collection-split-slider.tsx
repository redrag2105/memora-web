"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { collectionSlides } from "@/components/collection/collection-data";
import { useCollectionSlider } from "@/components/collection/use-collection-slider";
import { tw } from "@/lib/ui/memora-tw";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap-setup";
import { COLLECTION_TRANSITION_FLAG } from "@/components/page-transition-layer";

export function CollectionSplitSlider() {
  const {
    activeIndex,
    rootRef,
    toneRef,
    setPanelRef,
    setLeftImageRef,
    setTitleRef,
    setProductRef,
    setCopyRef,
  } = useCollectionSlider(collectionSlides);

  const activeSlide = collectionSlides[activeIndex];

  useGSAP(
    () => {
      const root = rootRef.current;
      if (
        !root ||
        sessionStorage.getItem(COLLECTION_TRANSITION_FLAG) !== "pending"
      ) {
        return;
      }

      if (prefersReducedMotion()) {
        gsap.set(root, { autoAlpha: 1 });
        return;
      }

      gsap.fromTo(
        root,
        { autoAlpha: 0 },
        {
          autoAlpha: 1,
          duration: 0.85,
          delay: 0.08,
          ease: "power3.out",
        },
      );
    },
    { scope: rootRef },
  );

  return (
    <main
      ref={rootRef}
      className="relative h-[100svh] min-h-[640px] w-full overflow-hidden bg-ring-secondary text-ring-primary"
      aria-label="Memora collection split-screen slider"
    >
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between px-[clamp(1.25rem,4vw,3.5rem)] py-5 md:py-7">
        <Link href="/" className="group pointer-events-auto">
          <MemoraLogo size="md" />
        </Link>
        <Link
          href="/collection/catalog"
          prefetch={false}
          className="pointer-events-auto rounded-full border border-white/30 bg-ring-secondary px-4 py-2.5 text-sm font-medium text-txt-inverse transition-colors hover:border-ring-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring-accent"
        >
          Ring catalog
        </Link>
      </header>

      <section className="grid h-full w-full grid-cols-1 md:grid-cols-2">
        <div className="relative min-h-[43svh] overflow-hidden bg-black md:min-h-0">
          {collectionSlides.map((slide, index) => (
            <div
              key={slide.id}
              ref={(node) => setLeftImageRef(node, index)}
              className="absolute inset-0 will-change-[transform,opacity]"
            >
              <Image
                src={slide.leftImage}
                alt={`${slide.title} ring editorial image`}
                fill
                priority={index === 0}
                sizes="(min-width: 768px) 50vw, 100vw"
                className={cn("object-cover", slide.leftObject)}
              />
              <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.64)_0%,rgba(0,0,0,0.14)_46%,rgba(0,0,0,0.56)_100%)]" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_58%_34%_at_50%_48%,rgba(255,255,255,0.14)_0%,transparent_42%,rgba(0,0,0,0.6)_100%)]" />
              <div className="absolute inset-0 bg-[linear-gradient(132deg,rgba(250,248,245,0.2)_0%,transparent_24%,transparent_62%,rgba(201,173,122,0.16)_100%)] mix-blend-screen" />
              <div className="absolute inset-x-0 bottom-0 h-[38%] bg-linear-to-t from-black/72 to-transparent" />
            </div>
          ))}

          <div className="absolute inset-0 z-10 flex items-center justify-center px-[clamp(1.25rem,6vw,5.5rem)] text-center">
            {collectionSlides.map((slide, index) => (
              <h1
                key={slide.id}
                ref={(node) => setTitleRef(node, index)}
                className="absolute max-w-[10.5ch] px-[0.06em] font-serif text-[clamp(3.05rem,9.2vw,7.9rem)] leading-[0.86] font-medium tracking-normal whitespace-nowrap text-txt-inverse drop-shadow-[0_18px_48px_rgba(0,0,0,0.45)] will-change-[transform,opacity,clip-path]"
              >
                {slide.title}
              </h1>
            ))}
          </div>

          <div className="absolute bottom-10 left-[clamp(1.25rem,4vw,3.5rem)] z-20 hidden md:block">
            <p className={cn(tw.label, "text-ring-accent-soft/78")}>
              {activeSlide.eyebrow}
            </p>
            <div className="mt-4 h-px w-24 bg-linear-to-r from-ring-accent/80 to-transparent" />
          </div>
        </div>

        <div
          ref={toneRef}
          className="relative isolate min-h-[57svh] overflow-hidden md:min-h-0"
        >
          {collectionSlides.map((slide, index) => (
            <div
              key={slide.id}
              ref={(node) => setPanelRef(node, index)}
              className="absolute inset-0 will-change-transform"
              style={{ backgroundColor: slide.tone }}
              aria-hidden="true"
            />
          ))}
          {/* Wrinkled silk — multiplies into whatever tone panel is active. */}
          <div
            className="pointer-events-none absolute inset-0 z-[4] bg-[url('/image/silk-background.webp')] bg-cover bg-center opacity-[0.35] mix-blend-multiply"
            aria-hidden="true"
          />
          <div className="pointer-events-none absolute inset-0 z-[5] bg-[radial-gradient(ellipse_54%_36%_at_46%_24%,rgba(255,255,255,0.92),transparent_72%),radial-gradient(ellipse_44%_28%_at_72%_66%,rgba(201,173,122,0.2),transparent_74%),radial-gradient(ellipse_40%_28%_at_18%_78%,rgba(23,56,68,0.12),transparent_78%),linear-gradient(180deg,rgba(255,255,255,0.48),transparent_62%)]" />
          <div className="pointer-events-none absolute inset-0 z-[5] bg-[linear-gradient(122deg,rgba(255,255,255,0.56)_0%,transparent_28%,transparent_60%,rgba(10,21,25,0.08)_100%)]" />
          <div className="pointer-events-none absolute inset-x-[12%] top-[12%] z-[6] h-32 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.72),transparent_72%)] blur-2xl" />
          <div className="pointer-events-none absolute inset-y-0 left-0 z-[6] hidden w-px bg-ring-primary/10 md:block" />

          <div className="relative z-10 flex h-full -translate-y-4 flex-col justify-center px-[clamp(1.25rem,5vw,5.5rem)] pt-12 pb-16 md:-translate-y-8 md:pt-18 md:pb-20">
            <div className="relative mx-auto flex w-full max-w-[27rem] flex-1 items-center justify-center">
              {collectionSlides.map((slide, index) => (
                <div
                  key={slide.id}
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <div
                    ref={(node) => setProductRef(node, index)}
                    className="relative aspect-[0.72] w-[min(34vw,11.5rem)] transform-gpu will-change-[transform,opacity] md:w-[min(17vw,13.75rem)]"
                  >
                    {/* Frame clips on its own node (synced with media) so offset border isn't parent-clipped */}
                    <div
                      data-product-frame
                      className={cn(
                        "pointer-events-none absolute inset-0 rounded-t-full border border-ring-primary/28 will-change-[clip-path]",
                        slide.frameOffset,
                      )}
                      aria-hidden="true"
                    />
                    <div
                      data-product-media
                      className="relative h-full w-full overflow-hidden rounded-t-full bg-white/12 will-change-[clip-path]"
                    >
                      <Image
                        src={slide.productImage}
                        alt={`${slide.title} ring close-up`}
                        fill
                        priority={index === 0}
                        sizes="(min-width: 768px) 17vw, 34vw"
                        className={cn("object-cover", slide.productObject)}
                      />
                      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.18)_0%,transparent_40%,rgba(10,21,25,0.18)_100%)]" />
                      <div className="absolute inset-0 bg-[radial-gradient(ellipse_72%_38%_at_50%_18%,rgba(255,255,255,0.24),transparent_68%)]" />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="relative mx-auto mt-7 w-full max-w-[31rem] md:mt-10">
              {collectionSlides.map((slide, index) => (
                <div
                  key={slide.id}
                  ref={(node) => setCopyRef(node, index)}
                  className="absolute inset-x-0 bottom-0 transform-gpu will-change-[transform,opacity,clip-path] contain-paint"
                >
                  <div className="mb-4 flex items-center justify-between gap-5">
                    <p className={cn(tw.label, slide.accent)}>
                      {slide.chapter}
                    </p>
                    <div className="h-px flex-1 bg-linear-to-r from-ring-primary/10 to-transparent" />
                  </div>
                  <h2 className="font-serif text-[clamp(2rem,3.8vw,3.65rem)] leading-[0.94] font-medium tracking-normal text-ring-primary italic">
                    {slide.title} Collection
                  </h2>
                  <p className="mt-4 max-w-[28rem] font-serif text-[clamp(1.08rem,1.45vw,1.32rem)] leading-[1.55] font-normal text-ring-primary/62 italic">
                    {slide.description}
                  </p>
                  <Link
                    href={`/collection/${slide.id}`}
                    className={cn(
                      tw.btnOutline,
                      "mt-7 inline-flex items-center justify-center px-7 py-3",
                    )}
                  >
                    Explore now
                  </Link>
                </div>
              ))}
              <div className="invisible">
                <div className="mb-4 h-4" />
                <h2 className="font-serif text-[clamp(1.8rem,3.5vw,3.4rem)] leading-[0.95]">
                  {activeSlide.title} Collection
                </h2>
                <p
                  className={cn(
                    tw.bodySm,
                    "mt-4 md:text-base md:leading-[1.72]",
                  )}
                >
                  {activeSlide.description}
                </p>
                <span className="mt-7 inline-flex px-7 py-3">Explore now</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="pointer-events-none fixed top-1/2 right-[clamp(1.25rem,4vw,3.5rem)] z-40 hidden -translate-y-1/2 items-center gap-3 md:flex">
        <span className={cn(tw.label, "text-ring-primary/38")}>
          {String(activeIndex + 1).padStart(2, "0")}
        </span>
        <div className="h-28 w-px overflow-hidden bg-ring-primary/12">
          <div
            className="w-full origin-top bg-ring-accent transition-[height] duration-700"
            style={{
              height: `${((activeIndex + 1) / collectionSlides.length) * 100}%`,
            }}
          />
        </div>
        <ArrowUpRight size={15} className="text-ring-primary/28" />
      </div>
    </main>
  );
}
