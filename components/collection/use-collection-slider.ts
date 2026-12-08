"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap-setup";
import type { CollectionSlide } from "@/components/collection/collection-data";
import { useLenis } from "@/components/landing/lenis-context";

const WHEEL_THRESHOLD = 26;
const TOUCH_THRESHOLD = 42;
/** Brief settle after a chapter tween — long cooldowns blocked continuous scroll. */
const SETTLE_MS = 500;

/** Media + frame clip as siblings so offset border isn't cut by a parent clipPath. */
function productClipTargets(el: HTMLElement | null) {
  if (!el) return null;
  const media = el.querySelector<HTMLElement>("[data-product-media]");
  const frame = el.querySelector<HTMLElement>("[data-product-frame]");
  if (!media || !frame) return null;
  return [media, frame] as const;
}

export function useCollectionSlider(slides: CollectionSlide[]) {
  const lenis = useLenis();
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLElement | null>(null);
  const toneRef = useRef<HTMLDivElement | null>(null);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const leftImageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const titleRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const productRefs = useRef<(HTMLDivElement | null)[]>([]);
  const copyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const activeIndexRef = useRef(0);
  const animatingRef = useRef(false);
  const unlockTimerRef = useRef<number | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  /** Queued chapter step while a transition is running (−1 | 0 | 1). */
  const pendingDirRef = useRef<-1 | 0 | 1>(0);
  const goToRef = useRef<(nextIndex: number) => void>(() => {});

  const setLeftImageRef = useCallback(
    (node: HTMLDivElement | null, index: number) => {
      leftImageRefs.current[index] = node;
    },
    [],
  );

  const setPanelRef = useCallback(
    (node: HTMLDivElement | null, index: number) => {
      panelRefs.current[index] = node;
    },
    [],
  );

  const setTitleRef = useCallback(
    (node: HTMLHeadingElement | null, index: number) => {
      titleRefs.current[index] = node;
    },
    [],
  );

  const setProductRef = useCallback(
    (node: HTMLDivElement | null, index: number) => {
      productRefs.current[index] = node;
    },
    [],
  );

  const setCopyRef = useCallback(
    (node: HTMLDivElement | null, index: number) => {
      copyRefs.current[index] = node;
    },
    [],
  );

  const flushPending = useCallback(() => {
    const pending = pendingDirRef.current;
    pendingDirRef.current = 0;
    if (!pending) return;
    const next = activeIndexRef.current + pending;
    if (next >= 0 && next < slides.length) {
      goToRef.current(next);
    }
  }, [slides.length]);

  const releaseLock = useCallback(() => {
    if (unlockTimerRef.current) {
      window.clearTimeout(unlockTimerRef.current);
    }
    unlockTimerRef.current = window.setTimeout(() => {
      animatingRef.current = false;
      flushPending();
    }, SETTLE_MS);
  }, [flushPending]);

  const goTo = useCallback(
    (nextIndex: number) => {
      const currentIndex = activeIndexRef.current;

      if (
        nextIndex === currentIndex ||
        nextIndex < 0 ||
        nextIndex >= slides.length ||
        animatingRef.current
      ) {
        return;
      }

      const currentTitle = titleRefs.current[currentIndex];
      const nextTitle = titleRefs.current[nextIndex];
      const currentLeft = leftImageRefs.current[currentIndex];
      const nextLeft = leftImageRefs.current[nextIndex];
      const currentPanel = panelRefs.current[currentIndex];
      const nextPanel = panelRefs.current[nextIndex];
      const currentProduct = productRefs.current[currentIndex];
      const nextProduct = productRefs.current[nextIndex];
      const currentClip = productClipTargets(currentProduct);
      const nextClip = productClipTargets(nextProduct);
      const currentCopy = copyRefs.current[currentIndex];
      const nextCopy = copyRefs.current[nextIndex];

      if (
        !currentTitle ||
        !nextTitle ||
        !currentLeft ||
        !nextLeft ||
        !currentPanel ||
        !nextPanel ||
        !currentProduct ||
        !nextProduct ||
        !currentClip ||
        !nextClip ||
        !currentCopy ||
        !nextCopy ||
        !toneRef.current
      ) {
        return;
      }

      animatingRef.current = true;
      const direction = nextIndex > currentIndex ? 1 : -1;
      const leftDirection = direction;
      const rightDirection = -direction;
      const rightRevealY = 64 * rightDirection;
      const rightExitY = -64 * rightDirection;
      const rightHiddenClip =
        rightDirection > 0 ? "inset(100% 0% 0% 0%)" : "inset(0% 0% 100% 0%)";

      timelineRef.current?.kill();
      gsap.set(currentLeft, { zIndex: 3 });
      gsap.set(currentPanel, { zIndex: 2 });
      gsap.set([currentTitle, currentProduct, currentCopy], { zIndex: 12 });
      gsap.set(nextLeft, { autoAlpha: 1, zIndex: 4 });
      gsap.set(nextPanel, { autoAlpha: 1, zIndex: 3 });

      if (prefersReducedMotion()) {
        gsap.set(toneRef.current, { backgroundColor: slides[nextIndex].tone });
        gsap.set(
          [
            currentLeft,
            currentPanel,
            currentTitle,
            currentProduct,
            currentCopy,
          ],
          {
            autoAlpha: 0,
            zIndex: 1,
          },
        );
        gsap.set([nextLeft, nextPanel, nextTitle, nextProduct, nextCopy], {
          autoAlpha: 1,
          x: 0,
          y: 0,
          yPercent: 0,
          scale: 1,
          zIndex: 12,
        });
        gsap.set([...currentClip, ...nextClip], {
          clipPath: "inset(0% 0% 0% 0%)",
        });
        activeIndexRef.current = nextIndex;
        setActiveIndex(nextIndex);
        releaseLock();
        return;
      }

      const tl = gsap.timeline({
        defaults: { ease: "power3.inOut", overwrite: "auto" },
        onStart: () => {
          activeIndexRef.current = nextIndex;
          setActiveIndex(nextIndex);
        },
        onComplete: () => {
          gsap.set(
            [
              currentLeft,
              currentPanel,
              currentTitle,
              currentProduct,
              currentCopy,
            ],
            {
              autoAlpha: 0,
              zIndex: 1,
            },
          );
          gsap.set([nextLeft, nextPanel], {
            clearProps: "transform",
            autoAlpha: 1,
            zIndex: 2,
          });
          gsap.set([nextTitle, nextProduct, nextCopy], {
            clearProps: "transform,clipPath",
            autoAlpha: 1,
            zIndex: 12,
          });
          gsap.set([...currentClip, ...nextClip], {
            clearProps: "clipPath",
          });
          releaseLock();
        },
      });

      timelineRef.current = tl;

      tl.set(nextLeft, {
        yPercent: 104 * leftDirection,
        scale: 1,
        autoAlpha: 1,
        force3D: true,
      })
        .set(nextPanel, {
          yPercent: 104 * rightDirection,
          autoAlpha: 1,
          force3D: true,
        })
        .set(nextTitle, {
          autoAlpha: 0,
          y: 64 * leftDirection,
          scale: 1,
          clipPath: "inset(100% 0% 0% 0%)",
          force3D: true,
        })
        .set(nextProduct, {
          autoAlpha: 0,
          y: rightRevealY,
          scale: 1,
          force3D: true,
        })
        .set(nextClip, {
          clipPath: rightHiddenClip,
        })
        .set(nextCopy, {
          autoAlpha: 0,
          y: rightRevealY,
          scale: 1,
          clipPath: rightHiddenClip,
          force3D: true,
        })
        .to(
          toneRef.current,
          {
            backgroundColor: slides[nextIndex].tone,
            duration: 1.0,
            ease: "power2.inOut",
          },
          0,
        )
        .to(
          currentLeft,
          {
            yPercent: -104 * leftDirection,
            scale: 1,
            duration: 1.0,
            ease: "power4.inOut",
            force3D: true,
          },
          0,
        )
        .to(
          nextLeft,
          {
            yPercent: 0,
            scale: 1,
            duration: 1.0,
            ease: "power4.inOut",
            force3D: true,
          },
          0,
        )
        .to(
          nextPanel,
          { yPercent: 0, duration: 1.1, ease: "power4.inOut", force3D: true },
          0.15,
        )
        .to(
          currentTitle,
          {
            y: rightExitY,
            autoAlpha: 0,
            clipPath: rightHiddenClip,
            duration: 0.6,
            force3D: true,
          },
          0,
        )
        .to(
          currentProduct,
          {
            y: rightExitY,
            autoAlpha: 0,
            scale: 0.96,
            duration: 0.6,
            force3D: true,
          },
          0.05,
        )
        .to(
          currentClip,
          {
            clipPath: rightHiddenClip,
            duration: 0.6,
          },
          0.05,
        )
        .to(
          currentCopy,
          {
            y: -64,
            autoAlpha: 0,
            clipPath: "inset(100% 0% 0% 0%)",
            duration: 0.6,
            force3D: true,
          },
          0.1,
        )
        .to(
          nextProduct,
          {
            y: 0,
            autoAlpha: 1,
            duration: 1.0,
            ease: "power4.out",
            force3D: true,
          },
          0.55,
        )
        .to(
          nextClip,
          {
            clipPath: "inset(0% 0% 0% 0%)",
            duration: 1.0,
            ease: "power4.out",
          },
          0.55,
        )
        .to(
          nextTitle,
          {
            y: 0,
            autoAlpha: 1,
            clipPath: "inset(0% 0% 0% 0%)",
            duration: 1.0,
            ease: "power4.out",
            force3D: true,
          },
          0.65,
        )
        .to(
          nextCopy,
          {
            y: 0,
            autoAlpha: 1,
            clipPath: "inset(0% 0% 0% 0%)",
            duration: 1.0,
            ease: "power4.out",
            force3D: true,
          },
          0.75,
        );
    },
    [releaseLock, slides],
  );

  useEffect(() => {
    goToRef.current = goTo;
  }, [goTo]);

  const requestStep = useCallback(
    (dir: -1 | 1) => {
      if (animatingRef.current) {
        pendingDirRef.current = dir;
        return;
      }
      goTo(activeIndexRef.current + dir);
    },
    [goTo],
  );

  const goNext = useCallback(() => {
    requestStep(1);
  }, [requestStep]);

  const goPrevious = useCallback(() => {
    requestStep(-1);
  }, [requestStep]);

  useGSAP(
    () => {
      gsap.set(toneRef.current, { backgroundColor: slides[0]?.tone });
      gsap.set(panelRefs.current, { autoAlpha: 0, yPercent: 0 });
      gsap.set(leftImageRefs.current, { autoAlpha: 0, scale: 1.06 });

      gsap.set(titleRefs.current, {
        autoAlpha: 0,
        y: 64,
        clipPath: "inset(100% 0% 0% 0%)",
      });
      gsap.set(productRefs.current, {
        autoAlpha: 0,
        y: 64,
      });
      gsap.set(
        productRefs.current.flatMap((node) => productClipTargets(node) ?? []),
        {
          clipPath: "inset(100% 0% 0% 0%)",
        },
      );
      gsap.set(copyRefs.current, {
        autoAlpha: 0,
        y: 64,
        clipPath: "inset(100% 0% 0% 0%)",
      });

      gsap.set([leftImageRefs.current[0], panelRefs.current[0]], {
        autoAlpha: 1,
        scale: 1,
        y: 0,
        yPercent: 0,
        zIndex: 2,
      });
      gsap.set(
        [titleRefs.current[0], productRefs.current[0], copyRefs.current[0]],
        {
          autoAlpha: 1,
          scale: 1,
          y: 0,
          yPercent: 0,
          zIndex: 12,
        },
      );
      const firstClip = productClipTargets(productRefs.current[0]);
      gsap.set(
        [...(firstClip ?? []), copyRefs.current[0], titleRefs.current[0]],
        {
          clipPath: "inset(0% 0% 0% 0%)",
        },
      );

      if (!prefersReducedMotion()) {
        gsap.fromTo(
          [titleRefs.current[0], productRefs.current[0], copyRefs.current[0]],
          { y: 64, autoAlpha: 0 },
          {
            y: 0,
            autoAlpha: 1,
            duration: 1.1,
            stagger: 0.1,
            ease: "power4.out",
            delay: 0.3,
          },
        );
        if (firstClip) {
          gsap.fromTo(
            firstClip,
            { clipPath: "inset(100% 0% 0% 0%)" },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              duration: 1.1,
              ease: "power4.out",
              delay: 0.4,
            },
          );
        }
        gsap.fromTo(
          [titleRefs.current[0], copyRefs.current[0]],
          { clipPath: "inset(100% 0% 0% 0%)" },
          {
            clipPath: "inset(0% 0% 0% 0%)",
            duration: 1.1,
            stagger: 0.1,
            ease: "power4.out",
            delay: 0.3,
          },
        );
      }
    },
    { scope: rootRef },
  );

  // Collection is a full-viewport chapter slider — pause Lenis so it doesn't
  // steal wheel/touch and block continuous chapter changes.
  useEffect(() => {
    if (!lenis) return;
    lenis.stop();
    return () => {
      lenis.start();
    };
  }, [lenis]);

  useEffect(() => {
    // Collection owns scroll lock for the whole visit. Always clear on leave —
    // never restore a leftover "hidden" from the page-transition overlay race.
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.removeProperty("overflow");
      document.documentElement.style.removeProperty("overflow");
      timelineRef.current?.kill();
      if (unlockTimerRef.current) {
        window.clearTimeout(unlockTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const handleWheel = (event: WheelEvent) => {
      // Let nested UI (AI chat panel) keep native scroll.
      if (
        event.target instanceof Element &&
        event.target.closest("[data-ai-chat-root]")
      ) {
        return;
      }
      event.preventDefault();
      if (Math.abs(event.deltaY) < WHEEL_THRESHOLD) return;
      if (event.deltaY > 0) goNext();
      else goPrevious();
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest("[data-ai-chat-root]")
      ) {
        touchStartYRef.current = null;
        return;
      }
      touchStartYRef.current = event.touches[0]?.clientY ?? null;
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest("[data-ai-chat-root]")
      ) {
        return;
      }
      event.preventDefault();
    };

    const handleTouchEnd = (event: TouchEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest("[data-ai-chat-root]")
      ) {
        touchStartYRef.current = null;
        return;
      }
      const startY = touchStartYRef.current;
      const endY = event.changedTouches[0]?.clientY;
      touchStartYRef.current = null;

      if (startY === null || endY === undefined) return;
      const delta = startY - endY;
      if (Math.abs(delta) < TOUCH_THRESHOLD) return;

      if (delta > 0) goNext();
      else goPrevious();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest("[data-ai-chat-root]")
      ) {
        return;
      }
      if (event.key === "ArrowDown" || event.key === "PageDown") {
        event.preventDefault();
        goNext();
      }
      if (event.key === "ArrowUp" || event.key === "PageUp") {
        event.preventDefault();
        goPrevious();
      }
    };

    // Capture on window so chapter wheel wins over any leftover listeners.
    window.addEventListener("wheel", handleWheel, {
      passive: false,
      capture: true,
    });
    root.addEventListener("touchstart", handleTouchStart, { passive: true });
    root.addEventListener("touchmove", handleTouchMove, { passive: false });
    root.addEventListener("touchend", handleTouchEnd, { passive: true });
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("wheel", handleWheel, { capture: true });
      root.removeEventListener("touchstart", handleTouchStart);
      root.removeEventListener("touchmove", handleTouchMove);
      root.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [goNext, goPrevious]);

  return {
    activeIndex,
    goTo,
    goNext,
    goPrevious,
    rootRef,
    toneRef,
    setPanelRef,
    setLeftImageRef,
    setTitleRef,
    setProductRef,
    setCopyRef,
  };
}
