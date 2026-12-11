"use client";

/**
 * Dual-track snap slider
 * ----------------------
 * Outer (faded) + Inner (masked) tracks share the same TranslateX.
 * ScrollTrigger pins the stage while browsing. Each gesture retargets both
 * tracks from their current position.
 *
 * Lenis is stopped while the section is armed; wheel is captured on window
 * (same pattern as the collection chapter slider) so smooth-scroll cannot
 * swallow the gesture. Never scrollTo pin edges on arm — that retriggers
 * leave callbacks and kills wheel capture.
 */

import Image from "next/image";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { CollectionLinkProgress } from "@/components/collection/collection-link-progress";
import { useLenis } from "@/components/landing/lenis-context";
import { landingScrollTrigger } from "@/components/landing/landing-scroll-config";
import {
  gsap,
  prefersReducedMotion,
  ScrollTrigger,
  useGSAP,
} from "@/lib/gsap-setup";
import { tw } from "@/lib/ui/memora-tw";
import { createVerticalWheelIntent } from "@/lib/ui/vertical-wheel-intent";
import { cn } from "@/lib/utils";
import { collectionPiecesStage, collectionPieceWidth } from "./collection-pieces-layout";

export type CoverflowPiece = {
  id: string;
  name: string;
  image?: string;
};

type DesignCoverflowCarouselProps = {
  products: CoverflowPiece[];
  collectionId: string;
};

const TRACK_GAP = "gap-[clamp(1.5rem,3.5vw,2.75rem)]";
const OUTER_OPACITY = 0.4;

const STEP_DURATION = 0.42;
const STEP_EASE = "power3.out";
const WHEEL_THRESHOLD = 18;
const TOUCH_THRESHOLD = 36;
/**
 * Pin trap only — cards advance while Lenis is frozen, so this is not scrub
 * travel. Keep moderate: too short flickers, too long leaves a blank spacer.
 */
const PIN_END = "+=36%";
const RELEASE_SCROLL_DURATION = 0.38;
/** Clear the pin range on exit — tiny pads re-arm immediately. */
const releaseClearance = () =>
  Math.max(64, Math.round(window.innerHeight * 0.15));

export function DesignCoverflowCarousel({
  products,
  collectionId,
}: DesignCoverflowCarouselProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const outerTrackRef = useRef<HTMLDivElement>(null);
  const innerTrackRef = useRef<HTMLDivElement>(null);
  const maskRef = useRef<HTMLDivElement>(null);
  const activeIndexRef = useRef(0);
  const armedRef = useRef(false);
  const stepRef = useRef<(direction: -1 | 1) => void>(() => {});
  const lenis = useLenis();
  const [activeIndex, setActiveIndex] = useState(0);

  useGSAP(
    () => {
      const root = rootRef.current;
      const stage = stageRef.current;
      const outerTrack = outerTrackRef.current;
      const innerTrack = innerTrackRef.current;
      const mask = maskRef.current;
      if (
        !root ||
        !stage ||
        !outerTrack ||
        !innerTrack ||
        !mask ||
        products.length === 0
      ) {
        return;
      }

      const reduced = prefersReducedMotion();
      const n = products.length;
      const tracks = [outerTrack, innerTrack];
      const touchStartY = { current: null as number | null };

      const measureSlot = () => mask.offsetWidth || 1;

      const measureGap = () => {
        const styles = getComputedStyle(outerTrack);
        return Number.parseFloat(styles.columnGap || styles.gap) || 0;
      };

      const measureStep = () => measureSlot() + measureGap();

      const setOuterPadding = () => {
        const slot = measureSlot();
        const pad = Math.max(0, window.innerWidth * 0.5 - slot * 0.5);
        outerTrack.style.paddingLeft = `${pad}px`;
        outerTrack.style.paddingRight = `${pad}px`;
      };

      const xForIndex = (index: number) => -index * measureStep();

      const setIndex = (index: number) => {
        activeIndexRef.current = index;
        setActiveIndex(index);
      };

      let activeTween: gsap.core.Tween | null = null;
      let pendingExit: (() => void) | undefined;
      let wheelIntent = createVerticalWheelIntent(WHEEL_THRESHOLD);

      const hardSetIndex = (index: number) => {
        activeTween?.kill();
        activeTween = null;
        pendingExit = undefined;
        setOuterPadding();
        gsap.set(tracks, { x: xForIndex(index), force3D: true });
        setIndex(index);
      };

      setOuterPadding();
      hardSetIndex(0);

      const resumePageScroll = () => {
        lenis?.start();
      };

      const softScrollTo = (y: number, onComplete?: () => void) => {
        if (lenis) {
          lenis.scrollTo(y, {
            duration: RELEASE_SCROLL_DURATION,
            force: true,
            easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            onComplete,
          });
        } else {
          window.scrollTo({ top: y, behavior: "smooth" });
          onComplete?.();
        }
      };

      // Bound after ScrollTrigger exists — release reads pin.current.
      const pin = { current: null as ScrollTrigger | null };
      const releasing = { current: false };
      let releaseLockTimer: number | null = null;

      const endReleaseLock = () => {
        if (releaseLockTimer !== null) {
          window.clearTimeout(releaseLockTimer);
          releaseLockTimer = null;
        }
        releasing.current = false;
      };

      /** Block re-arm while an intentional exit scroll is in flight. */
      const beginReleaseLock = () => {
        releasing.current = true;
        if (releaseLockTimer !== null) window.clearTimeout(releaseLockTimer);
        releaseLockTimer = window.setTimeout(
          endReleaseLock,
          RELEASE_SCROLL_DURATION * 1000 + 400,
        );
      };

      const disarm = () => {
        if (!armedRef.current) return;
        armedRef.current = false;
        window.removeEventListener("wheel", onWheel, { capture: true });
        window.removeEventListener("touchstart", onTouchStart, {
          capture: true,
        });
        window.removeEventListener("touchmove", onTouchMove, {
          capture: true,
        });
        window.removeEventListener("touchend", onTouchEnd, { capture: true });
        window.removeEventListener("keydown", onKeyDown);
        resumePageScroll();
      };

      const releaseDown = () => {
        if (releasing.current || !armedRef.current) return;
        beginReleaseLock();
        disarm();
        // Land on the footer, not mid pin-spacer — avoids a blank tone glide.
        const footer = document.getElementById("contact");
        if (footer) {
          if (lenis) {
            lenis.scrollTo(footer, {
              offset: 0,
              duration: RELEASE_SCROLL_DURATION,
              force: true,
              easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
              onComplete: endReleaseLock,
            });
          } else {
            footer.scrollIntoView({ behavior: "smooth", block: "start" });
            endReleaseLock();
          }
          return;
        }
        const end = pin.current?.end ?? window.scrollY + 1;
        softScrollTo(end + releaseClearance(), endReleaseLock);
      };

      const releaseUp = () => {
        if (releasing.current || !armedRef.current) return;
        beginReleaseLock();
        disarm();
        const start = pin.current?.start ?? window.scrollY;
        softScrollTo(Math.max(0, start - releaseClearance()), endReleaseLock);
      };

      const goTo = (nextIndex: number) => {
        const currentIndex = activeIndexRef.current;
        if (nextIndex === currentIndex || nextIndex < 0 || nextIndex >= n) return;

        pendingExit = undefined;
        activeTween?.kill();
        setIndex(nextIndex);
        if (reduced) {
          gsap.set(tracks, { x: xForIndex(nextIndex) });
          return;
        }

        activeTween = gsap.to(tracks, {
          x: xForIndex(nextIndex),
          duration: STEP_DURATION,
          ease: STEP_EASE,
          overwrite: true,
          onComplete: () => {
            activeTween = null;
            const exit = pendingExit;
            pendingExit = undefined;
            exit?.();
          },
        });
      };
      stepRef.current = (direction) => goTo(activeIndexRef.current + direction);

      const handleIntent = (direction: 1 | -1) => {
        if (!armedRef.current || releasing.current) return;

        const next = activeIndexRef.current + direction;
        if (next < 0 || next >= n) {
          const exit = next < 0 ? releaseUp : releaseDown;
          if (activeTween) pendingExit = exit;
          else exit();
          return;
        }
        goTo(next);
      };

      const onWheel = (event: WheelEvent) => {
        if (!armedRef.current || event.ctrlKey) return;

        event.preventDefault();
        event.stopImmediatePropagation();

        const direction = wheelIntent(event);
        if (direction) handleIntent(direction);
      };

      const onTouchStart = (event: TouchEvent) => {
        if (!armedRef.current) {
          touchStartY.current = null;
          return;
        }
        if (
          event.target instanceof Element &&
          event.target.closest("[data-ai-chat-root]")
        ) {
          touchStartY.current = null;
          return;
        }
        touchStartY.current = event.touches[0]?.clientY ?? null;
      };

      const onTouchMove = (event: TouchEvent) => {
        if (!armedRef.current || touchStartY.current === null) return;
        if (
          event.target instanceof Element &&
          event.target.closest("[data-ai-chat-root]")
        ) {
          return;
        }
        event.preventDefault();
      };

      const onTouchEnd = (event: TouchEvent) => {
        if (!armedRef.current || releasing.current) return;
        const startY = touchStartY.current;
        const endY = event.changedTouches[0]?.clientY;
        touchStartY.current = null;
        if (startY === null || endY === undefined) return;

        const delta = startY - endY;
        if (Math.abs(delta) < TOUCH_THRESHOLD) return;
        handleIntent(delta > 0 ? 1 : -1);
      };

      const onKeyDown = (event: KeyboardEvent) => {
        if (!armedRef.current || releasing.current) return;
        if (event.key === "ArrowDown" || event.key === "PageDown") {
          event.preventDefault();
          handleIntent(1);
        }
        if (event.key === "ArrowUp" || event.key === "PageUp") {
          event.preventDefault();
          handleIntent(-1);
        }
      };

      const arm = (enterFrom: "top" | "bottom") => {
        if (armedRef.current || releasing.current) return;
        armedRef.current = true;
        wheelIntent = createVerticalWheelIntent(WHEEL_THRESHOLD);
        hardSetIndex(enterFrom === "top" ? 0 : n - 1);

        // Freeze Lenis only — never scrollTo pin edges here (that retriggers
        // onLeaveBack / disarm and kills wheel capture).
        lenis?.stop();

        window.addEventListener("wheel", onWheel, {
          passive: false,
          capture: true,
        });
        window.addEventListener("touchstart", onTouchStart, {
          passive: true,
          capture: true,
        });
        window.addEventListener("touchmove", onTouchMove, {
          passive: false,
          capture: true,
        });
        window.addEventListener("touchend", onTouchEnd, {
          passive: true,
          capture: true,
        });
        window.addEventListener("keydown", onKeyDown);
      };

      if (reduced || n <= 1) {
        const resize = () => hardSetIndex(activeIndexRef.current);
        window.addEventListener("resize", resize);
        return () => window.removeEventListener("resize", resize);
      }

      pin.current = ScrollTrigger.create(
        landingScrollTrigger({
          trigger: root,
          pin: stage,
          start: "top top",
          end: PIN_END,
          // Lenis + fixed pinType: anticipatePin pre-shifts and feels jittery.
          anticipatePin: 0,
          invalidateOnRefresh: true,
          onEnter: () => arm("top"),
          onEnterBack: () => arm("bottom"),
          onLeave: () => {
            if (!releasing.current) disarm();
          },
          onLeaveBack: () => {
            if (!releasing.current) disarm();
          },
          onRefresh: () => {
            setOuterPadding();
            if (!activeTween) {
              gsap.set(tracks, {
                x: xForIndex(activeIndexRef.current),
                force3D: true,
              });
            }
          },
        }),
      );
      // Section already in the pin range (deep-link / refresh mid-page).
      if (pin.current.isActive) {
        arm("top");
      }

      const onResize = () => ScrollTrigger.refresh();
      window.addEventListener("resize", onResize);
      const refreshId = window.requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });

      return () => {
        window.cancelAnimationFrame(refreshId);
        if (releaseLockTimer !== null) window.clearTimeout(releaseLockTimer);
        window.removeEventListener("resize", onResize);
        disarm();
        activeTween?.kill();
        pin.current?.kill();
        resumePageScroll();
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
      aria-label="Design gallery"
      aria-roledescription="carousel"
    >
      <div
        ref={stageRef}
        className={cn("relative flex w-full flex-col items-center justify-center overflow-hidden", collectionPiecesStage)}
      >
        <div className="relative min-h-0 w-full flex-1">
        {/* Layer 1 — Outer track */}
        <div
          className="pointer-events-none absolute inset-0 z-1 flex items-center overflow-hidden"
          aria-hidden
        >
          <div
            ref={outerTrackRef}
            className={cn(
              "flex w-max flex-nowrap items-center will-change-transform",
              TRACK_GAP,
            )}
          >
            {products.map((product) => (
              <div
                key={`outer-${product.id}`}
                data-slot=""
                className={cn(
                  "relative flex aspect-3/4 shrink-0 items-center justify-center",
                  collectionPieceWidth,
                )}
              >
                {/* Visual only — no full-size plate; keeps slot for track sync */}
                <div
                  className="relative aspect-3/4 w-[60%] overflow-hidden"
                  style={{ opacity: OUTER_OPACITY }}
                >
                  {product.image ? <Image
                    src={product.image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 18rem, 30vw"
                    className="object-cover"
                  /> : <div className="absolute inset-0 bg-linear-to-br from-white/75 to-ring-accent/30" />}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Layer 2 — Fixed center mask + Layer 3 inner track */}
        <div
          ref={maskRef}
          className={cn(
            "absolute top-1/2 left-1/2 z-10 aspect-3/4 -translate-x-1/2 -translate-y-1/2 overflow-hidden bg-(--cover-tone,transparent)",
            collectionPieceWidth,
          )}
        >
          <div
            ref={innerTrackRef}
            className={cn(
              "absolute top-0 left-0 flex h-full w-max flex-nowrap items-stretch will-change-transform",
              TRACK_GAP,
            )}
          >
            {products.map((product, index) => {
              const isActive = activeIndex === index;

              return (
                <Link
                  key={`inner-${product.id}`}
                  href={`/collection/${collectionId}/${product.id}`}
                  data-slot=""
                  className={cn(
                    "group relative h-full shrink-0 overflow-hidden bg-white/20 outline-none transition-[opacity,scale] focus-visible:ring-2 focus-visible:ring-ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent motion-safe:active:scale-[0.985]",
                    collectionPieceWidth,
                  )}
                  aria-current={isActive ? "true" : undefined}
                  inert={!isActive}
                >
                  {product.image ? <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    sizes="(min-width: 1024px) 28rem, 45vw"
                    className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.04] motion-safe:group-focus-visible:scale-[1.04]"
                    priority={index < 2}
                  /> : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-linear-to-br from-white/80 via-ring-background to-ring-accent/35 px-3 pt-9 pb-4 text-center md:px-7">
                      <span className="font-serif text-[clamp(1.15rem,3vw,2.2rem)] leading-tight">{product.name}</span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold sm:text-sm">
                        View piece <CollectionLinkProgress><ArrowUpRight className="size-3.5" /></CollectionLinkProgress>
                      </span>
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.08)_0%,transparent_42%,rgba(10,21,25,0.22)_100%)] transition-opacity duration-500 group-hover:opacity-40 group-focus-visible:opacity-40" />

                  {/* Frame — inset so it floats off the card edge */}
                  <div
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute inset-2 z-30 border border-dashed border-ring-primary/45 transition-opacity duration-400 ease-out md:inset-2.5",
                      isActive ? "opacity-100" : "opacity-0",
                    )}
                  />

                  <span
                    className={cn(
                      tw.label,
                      "absolute top-4 left-4 z-20 rounded-[2px] bg-ring-secondary/55 px-2.5 py-1 text-txt-inverse shadow-[0_1px_2px_rgba(10,21,25,0.18)] backdrop-blur-[6px] transition-opacity duration-400 group-hover:opacity-0 group-focus-visible:opacity-0",
                    )}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  {/* Detail panel — slides up within the card on hover/focus */}
                  {product.image && <div className="absolute inset-x-0 bottom-0 z-20 flex translate-y-full flex-col justify-end bg-[linear-gradient(180deg,transparent_0%,rgba(10,21,25,0.62)_24%,rgba(10,21,25,0.94)_100%)] px-5 pt-16 pb-5 transition-transform duration-650 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0 group-focus-visible:translate-y-0 motion-reduce:transition-none motion-reduce:duration-0">
                    <div className="flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-serif text-[clamp(1.2rem,2vw,1.55rem)] leading-[1.05] font-medium tracking-normal text-txt-inverse drop-shadow-[0_1px_8px_rgba(10,21,25,0.35)]">
                          {product.name}
                        </h3>
                      </div>
                      <CollectionLinkProgress className="mb-0.5 text-txt-inverse"><ArrowUpRight className="size-4" strokeWidth={1.5} /></CollectionLinkProgress>
                    </div>
                  </div>}
                </Link>
              );
            })}
          </div>
        </div>

        </div>
        {products.length > 1 && (
          <div className="relative z-30 flex shrink-0 items-center justify-center gap-3 pb-4 sm:pb-5">
            {([-1, 1] as const).map((direction) => {
              const Arrow = direction < 0 ? ChevronLeft : ChevronRight;
              return (
                <button
                  key={direction}
                  type="button"
                  aria-label={direction < 0 ? "Previous design" : "Next design"}
                  disabled={activeIndex + direction < 0 || activeIndex + direction >= products.length}
                  onClick={() => stepRef.current(direction)}
                  className="grid size-10 place-items-center rounded-full border border-ring-primary/20 text-ring-primary transition-[background-color,scale] enabled:cursor-pointer enabled:hover:bg-white/70 motion-safe:enabled:active:scale-95 disabled:opacity-35"
                  style={{ order: direction }}
                ><Arrow className="size-4" aria-hidden /></button>
              );
            })}
            <span aria-live="polite" className="min-w-12 text-center text-sm tabular-nums text-ring-primary/75">
              {activeIndex + 1} / {products.length}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
