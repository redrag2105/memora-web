"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap-setup";
import type { CollectionSlide } from "@/components/collection/collection-data";

const WHEEL_THRESHOLD = 26;
const TOUCH_THRESHOLD = 42;
const COOLDOWN_MS = 1180;

export function useCollectionSlider(slides: CollectionSlide[]) {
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

  const releaseLock = useCallback(() => {
    if (unlockTimerRef.current) {
      window.clearTimeout(unlockTimerRef.current);
    }
    unlockTimerRef.current = window.setTimeout(() => {
      animatingRef.current = false;
    }, COOLDOWN_MS);
  }, []);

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
          releaseLock();
        },
      });

      timelineRef.current = tl;

      // 1. CHUẨN BỊ VỊ TRÍ & MẶT NẠ (MASK CẮT SÁT RÌA DO ĐÃ BỎ SHADOW)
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
        .set([nextProduct, nextCopy], {
          autoAlpha: 0,
          y: rightRevealY,
          scale: 1,
          clipPath: rightHiddenClip,
          force3D: true,
        })

        // 2. ANIMATE KHUNG NỀN & ẢNH TRÁI (BẤT ĐỐI XỨNG: BÊN PHẢI VÀO TRỄ HƠN)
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
        ) // Ảnh trái vào ngay
        .to(
          nextPanel,
          { yPercent: 0, duration: 1.1, ease: "power4.inOut", force3D: true },
          0.15,
        ) // Nền phải vào chậm và trễ hơn (0.15s)

        // 3. THU DỌN NỘI DUNG CŨ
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
            clipPath: rightHiddenClip,
            duration: 0.6,
            force3D: true,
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

        // 4. XUẤT HIỆN NỘI DUNG MỚI (STAGGER BẤT ĐỐI XỨNG VỚI ẢNH TRÁI)
        .to(
          nextProduct,
          {
            y: 0,
            autoAlpha: 1,
            clipPath: "inset(0% 0% 0% 0%)", // Mở toàn bộ mặt nạ
            duration: 1.0,
            ease: "power4.out",
            force3D: true,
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

  const goNext = useCallback(() => {
    goTo(Math.min(activeIndexRef.current + 1, slides.length - 1));
  }, [goTo, slides.length]);

  const goPrevious = useCallback(() => {
    goTo(Math.max(activeIndexRef.current - 1, 0));
  }, [goTo]);

  // Cập nhật Initial load animation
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
        clipPath: "inset(100% 0% 0% 0%)",
      });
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
          clipPath: "inset(0% 0% 0% 0%)",
          zIndex: 12,
        },
      );

      if (!prefersReducedMotion()) {
        gsap.fromTo(
          [titleRefs.current[0], productRefs.current[0], copyRefs.current[0]],
          { y: 64, autoAlpha: 0, clipPath: "inset(100% 0% 0% 0%)" },
          {
            y: 0,
            autoAlpha: 1,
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

  // ... (Phần logic event listener Scroll/Touch/Keydown giữ nguyên ở dưới đây)
  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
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
      event.preventDefault();
      if (Math.abs(event.deltaY) < WHEEL_THRESHOLD) return;
      if (event.deltaY > 0) goNext();
      else goPrevious();
    };

    const handleTouchStart = (event: TouchEvent) => {
      touchStartYRef.current = event.touches[0]?.clientY ?? null;
    };

    const handleTouchMove = (event: TouchEvent) => {
      event.preventDefault();
    };

    const handleTouchEnd = (event: TouchEvent) => {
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
      if (event.key === "ArrowDown" || event.key === "PageDown") {
        event.preventDefault();
        goNext();
      }
      if (event.key === "ArrowUp" || event.key === "PageUp") {
        event.preventDefault();
        goPrevious();
      }
    };

    root.addEventListener("wheel", handleWheel, { passive: false });
    root.addEventListener("touchstart", handleTouchStart, { passive: true });
    root.addEventListener("touchmove", handleTouchMove, { passive: false });
    root.addEventListener("touchend", handleTouchEnd, { passive: true });
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      root.removeEventListener("wheel", handleWheel);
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
