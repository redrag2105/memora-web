"use client";

/**
 * Scroll-triggered Horizontal Coverflow
 * -------------------------------------
 * Outer scroll (vertical) → pins a full-viewport stage → translates a
 * horizontal track. Each frame, card distance-from-viewport-center drives
 * scale / opacity / clip-path so the centered card is the focal point.
 */

import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { CollectionProduct } from "@/components/collection/collection-data";
import { useLenis } from "@/components/landing/lenis-context";
import {
  LANDING_SCRUB,
  landingScrollTrigger,
} from "@/components/landing/landing-scroll-config";
import {
  gsap,
  prefersReducedMotion,
  ScrollTrigger,
  useGSAP,
} from "@/lib/gsap-setup";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

type DesignCoverflowCarouselProps = {
  products: CollectionProduct[];
  collectionId: string;
  accentClassName?: string;
};

/** Half-width of influence: past this, card is fully “side” state. */
const FOCUS_RADIUS_FACTOR = 0.42;
/** Side cards shrink hard (suck-small) — lower = more dramatic. */
const SIDE_SCALE = 0.62;
/** Side opacity floor. */
const SIDE_OPACITY = 0.42;
/** Max horizontal crop % on each side when fully inactive. */
const SIDE_CROP_PCT = 22;
/**
 * Power < 1 → shrink accelerates faster than linear distance
 * (suck-small feels snappier than the horizontal pull).
 */
const SHRINK_POWER = 0.58;

function focusAmount(distancePx: number, radiusPx: number) {
  const t = gsap.utils.clamp(0, 1, distancePx / Math.max(radiusPx, 1));
  // 1 at center, 0 at edges
  return 1 - Math.pow(t, SHRINK_POWER);
}

export function DesignCoverflowCarousel({
  products,
  collectionId,
  accentClassName,
}: DesignCoverflowCarouselProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const activeIndexRef = useRef(0);
  const lenis = useLenis();
  const [activeIndex, setActiveIndex] = useState(0);

  // Ensure refs array length matches products
  useLayoutEffect(() => {
    cardRefs.current = cardRefs.current.slice(0, products.length);
  }, [products.length]);

  useGSAP(
    () => {
      const root = rootRef.current;
      const stage = stageRef.current;
      const track = trackRef.current;
      if (!root || !stage || !track || products.length === 0) return;

      const cards = cardRefs.current.filter(Boolean) as HTMLElement[];
      if (!cards.length) return;

      const reduced = prefersReducedMotion();

      const applyFocus = () => {
        const viewportCenter = window.innerWidth * 0.5;
        const radius = window.innerWidth * FOCUS_RADIUS_FACTOR;
        let bestIndex = 0;
        let bestFocus = -1;

        cards.forEach((card, i) => {
          const rect = card.getBoundingClientRect();
          const cardCenter = rect.left + rect.width * 0.5;
          const dist = Math.abs(cardCenter - viewportCenter);
          const focus = focusAmount(dist, radius);

          if (focus > bestFocus) {
            bestFocus = focus;
            bestIndex = i;
          }

          const scale = gsap.utils.interpolate(SIDE_SCALE, 1, focus);
          const opacity = gsap.utils.interpolate(SIDE_OPACITY, 1, focus);
          const crop = gsap.utils.interpolate(SIDE_CROP_PCT, 0, focus);
          const z = Math.round(10 + focus * 90);

          gsap.set(card, {
            scale,
            opacity,
            zIndex: z,
            force3D: true,
          });

          const media = card.querySelector<HTMLElement>("[data-cover-media]");
          if (media) {
            gsap.set(media, {
              clipPath: `inset(0% ${crop}% 0% ${crop}%)`,
            });
          }

          const frame = card.querySelector<HTMLElement>("[data-cover-frame]");
          if (frame) {
            gsap.set(frame, {
              opacity: focus > 0.72 ? gsap.utils.mapRange(0.72, 1, 0, 1, focus) : 0,
            });
          }
        });

        if (bestIndex !== activeIndexRef.current) {
          activeIndexRef.current = bestIndex;
          setActiveIndex(bestIndex);
        }
      };

      if (reduced) {
        gsap.set(cards, { clearProps: "transform,opacity,zIndex" });
        cards.forEach((card) => {
          const media = card.querySelector<HTMLElement>("[data-cover-media]");
          if (media) gsap.set(media, { clearProps: "clipPath" });
        });
        applyFocus();
        return;
      }

      // Center first / last cards: side padding = half viewport − half card
      const measurePadding = () => {
        const cardW = cards[0]?.getBoundingClientRect().width ?? 280;
        return Math.max(0, window.innerWidth * 0.5 - cardW * 0.5);
      };

      const setTrackPadding = () => {
        const pad = measurePadding();
        track.style.paddingLeft = `${pad}px`;
        track.style.paddingRight = `${pad}px`;
      };

      setTrackPadding();

      const getTravel = () => {
        const max = track.scrollWidth - window.innerWidth;
        return Math.max(0, max);
      };

      // Initial focus before scroll
      gsap.set(cards, { transformOrigin: "50% 50%" });
      applyFocus();

      const tween = gsap.to(track, {
        x: () => -getTravel(),
        ease: "none",
        scrollTrigger: landingScrollTrigger({
          trigger: root,
          pin: stage,
          scrub: LANDING_SCRUB.smooth,
          start: "top top",
          end: () => `+=${Math.max(getTravel() * 1.15, window.innerHeight * 1.4)}`,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: applyFocus,
          onRefresh: () => {
            setTrackPadding();
            applyFocus();
          },
        }),
      });

      // Lenis + image load can shift layout
      const onResize = () => ScrollTrigger.refresh();
      window.addEventListener("resize", onResize);
      requestAnimationFrame(() => ScrollTrigger.refresh());

      return () => {
        window.removeEventListener("resize", onResize);
        tween.scrollTrigger?.kill();
        tween.kill();
      };
    },
    {
      scope: rootRef,
      dependencies: [lenis, products.length, collectionId],
      revertOnUpdate: true,
    },
  );

  if (products.length === 0) {
    return (
      <p className="font-serif text-lg text-ring-primary/55 italic">
        Designs for this chapter are being prepared.
      </p>
    );
  }

  return (
    <div
      ref={rootRef}
      className="relative w-full"
      aria-label="Design coverflow"
    >
      <div
        ref={stageRef}
        className="relative flex h-[100svh] w-full flex-col justify-center overflow-hidden"
      >
        {/* Soft vignette so side cards fall away */}
        <div
          className="pointer-events-none absolute inset-0 z-20 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--cover-tone,transparent)_88%,transparent)_0%,transparent_18%,transparent_82%,color-mix(in_srgb,var(--cover-tone,transparent)_88%,transparent)_100%)]"
          aria-hidden
        />

        <div
          ref={trackRef}
          className="relative z-10 flex w-max flex-nowrap items-center gap-[clamp(1.25rem,3vw,2.75rem)] will-change-transform"
        >
          {products.map((product, index) => (
            <article
              key={product.id}
              ref={(el) => {
                cardRefs.current[index] = el;
              }}
              data-cover-card=""
              className="relative w-[min(72vw,22rem)] shrink-0 md:w-[min(38vw,26rem)] lg:w-[min(32vw,28rem)]"
              style={{ willChange: "transform, opacity" }}
            >
              <Link
                href={`/collection/${collectionId}/${product.id}`}
                className="group relative block outline-none focus-visible:ring-2 focus-visible:ring-ring-accent/50 focus-visible:ring-offset-4 focus-visible:ring-offset-transparent"
                aria-current={activeIndex === index ? "true" : undefined}
              >
                {/* Active dashed frame — opacity driven by GSAP */}
                <div
                  data-cover-frame=""
                  className="pointer-events-none absolute -inset-2 z-30 rounded-[0.35rem] border border-dashed border-ring-accent/55 opacity-0 md:-inset-2.5"
                  aria-hidden
                />

                <div
                  data-cover-media=""
                  className="relative aspect-[3/4] w-full overflow-hidden bg-white/20 will-change-[clip-path]"
                >
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    sizes="(min-width: 1024px) 28rem, 70vw"
                    className={cn(
                      "object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]",
                      product.objectPosition,
                    )}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.08)_0%,transparent_40%,rgba(10,21,25,0.28)_100%)]" />

                  <span
                    className={cn(
                      tw.label,
                      "absolute top-4 left-4 z-10 text-txt-inverse/80 drop-shadow-sm",
                    )}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>

                <div className="mt-4 flex items-start justify-between gap-3 px-0.5">
                  <div className="min-w-0">
                    <h3 className="truncate font-serif text-[clamp(1.25rem,2vw,1.65rem)] leading-[1.05] font-medium tracking-normal text-ring-primary">
                      {product.name}
                    </h3>
                    <p className="mt-1 truncate font-serif text-[0.98rem] leading-snug text-ring-primary/55 italic">
                      {product.subtitle}
                    </p>
                    <p
                      className={cn(
                        tw.label,
                        "mt-2.5 text-ring-primary/40",
                        accentClassName,
                      )}
                    >
                      {product.metal} · {product.priceLabel}
                    </p>
                  </div>
                  <ArrowUpRight
                    className="mt-1 size-4 shrink-0 text-ring-primary/45 transition-colors group-hover:text-ring-primary"
                    strokeWidth={1.5}
                    aria-hidden
                  />
                </div>
              </Link>
            </article>
          ))}
        </div>

        <p
          className={cn(
            tw.label,
            "pointer-events-none absolute bottom-8 left-1/2 z-30 -translate-x-1/2 text-ring-primary/40",
          )}
        >
          Scroll to continue
        </p>
      </div>
    </div>
  );
}
