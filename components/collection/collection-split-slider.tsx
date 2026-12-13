import Image from "next/image";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { collectionSlides } from "@/components/collection/collection-data";
import { CollectionLinkProgress } from "@/components/collection/collection-link-progress";
import { tw } from "@/lib/ui/memora-tw";
import { collectionSplit } from "./collection-split-layout";

const exploreAction = buttonVariants({ variant: "editorial-ivory", size: "customer-lg", className: "mt-7" });

export function CollectionSplitSlider() {
  return (
    <main className="relative bg-ring-secondary text-ring-primary" aria-labelledby="collection-heading">
      <h1 id="collection-heading" className="sr-only">Memora collections</h1>
      {collectionSlides.map((slide, index) => (
        <section key={slide.id} id={slide.id} aria-labelledby={"collection-" + slide.id}
          className={cn(collectionSplit.grid, "h-auto w-full scroll-mt-16 md:min-h-[max(660px,100svh)]")}>
          <div className={collectionSplit.left}>
            <Image src={slide.leftImage} alt={slide.title + " ring editorial image"} fill priority={index === 0}
              sizes="(min-width: 768px) 50vw, 100vw" className={cn("object-cover", slide.leftObject)} />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.64)_0%,rgba(0,0,0,0.14)_46%,rgba(0,0,0,0.56)_100%)]" />
            <div className="absolute inset-x-0 bottom-0 h-[38%] bg-linear-to-t from-black/72 to-transparent" />
            <div className="absolute inset-0 z-10 grid place-items-center px-[clamp(1.25rem,6vw,5.5rem)] text-center">
              <h2 id={"collection-" + slide.id}
                className="font-serif text-[clamp(3.05rem,9.2vw,7.9rem)] leading-[0.9] font-medium text-txt-inverse">
                {slide.title}
              </h2>
            </div>
            <p className={cn(tw.label, "absolute bottom-10 left-[clamp(1.25rem,4vw,3.5rem)] z-20 hidden text-[11px] text-ring-accent-soft md:block")}>{slide.eyebrow}</p>
          </div>
          <div className={collectionSplit.right} style={{ backgroundColor: slide.tone }}>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[url('/image/silk-background.webp')] bg-cover bg-center opacity-[0.35] mix-blend-multiply" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_54%_36%_at_46%_24%,rgba(255,255,255,0.92),transparent_72%),linear-gradient(180deg,rgba(255,255,255,0.48),transparent_62%)]" />
            <div className={cn(collectionSplit.body, "translate-y-0 justify-center pt-10 pb-11 md:translate-y-0 md:pt-20 md:pb-16")}>
              <figure className={cn(collectionSplit.art, "relative mx-auto mb-9")}>
                <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 rounded-t-full border border-ring-primary/28", slide.frameOffset)} />
                <div className="motion-artwork relative h-full w-full overflow-hidden rounded-t-full bg-white/12">
                  <Image src={slide.productImage} alt={slide.title + " ring close-up"} fill priority={index === 0}
                    sizes="(min-width: 768px) 17vw, 34vw" className={cn("object-cover motion-product-image", slide.productObject)} />
                </div>
              </figure>
              <div className="mx-auto w-full max-w-[31rem]">
                <p className="font-serif text-[clamp(2rem,3.8vw,3.65rem)] leading-[0.94] font-medium text-ring-primary italic">
                  {slide.title} Collection
                </p>
                <p className="mt-4 max-w-[28rem] font-serif text-[clamp(1.08rem,1.45vw,1.32rem)] leading-[1.55] text-ring-primary/80 italic">
                  {slide.description}
                </p>
                <Link href={"/collection/" + slide.id} aria-label={"Explore " + slide.title} className={exploreAction}>
                  Explore now
                  <CollectionLinkProgress><ArrowUpRight className="size-4 [--editorial-arrow-y:-2px]" data-editorial-arrow /></CollectionLinkProgress>
                </Link>
              </div>
            </div>
          </div>
        </section>
      ))}
    </main>
  );
}
