import type { ReactNode } from "react";
import { ArrowDown, ArrowLeft } from "lucide-react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { LocalImage } from "@/components/ui/local-image";
import { buttonVariants } from "@/components/ui/button";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import type { CollectionChapter } from "../collection-data";

export function CollectionDetailHero({ slide, count, loading = false }: {
  slide: CollectionChapter; count?: ReactNode; loading?: boolean;
}) {
  const Action = loading ? "button" : "a";
  return <>
      <Link href="/collection"
        className="absolute top-2 left-[clamp(1.25rem,5vw,4.5rem)] z-20 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2">
        <ArrowLeft className="size-4" aria-hidden /> All collections
      </Link>

      <section data-collection-hero className={cn(tw.silkContent, "min-h-svh overflow-hidden")}>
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
              <Action
                {...(loading ? { disabled: true, type: "button" } as const : { href: "#pieces" })}
                className={buttonVariants({ variant: "editorial-midnight", size: "customer-lg" })}
              >
                View pieces
                <ArrowDown
                  className="size-4 [--editorial-arrow-x:0px] [--editorial-arrow-y:3px]"
                  data-editorial-arrow
                  strokeWidth={1.7}
                  aria-hidden
                />
              </Action>
              {count}
            </div>
          </div>

          <div className="mx-auto flex w-full max-w-[18rem] justify-center md:max-w-[20rem] md:justify-end">
            <div className="relative aspect-[0.72] w-full">
              <div
                data-hero-frame
                className={cn(
                  "pointer-events-none absolute inset-0 rounded-t-full border border-ring-primary/28",
                  slide.frameOffset,
                )}
                aria-hidden
              />
              <div
                data-hero-media
                className="relative h-full w-full overflow-hidden rounded-t-full bg-white/20"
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
  </>;
}
