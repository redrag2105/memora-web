"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { CustomEase } from "gsap/CustomEase";

// Register plugins (Flip import causes casing issues, use gsap.getProperty instead)
gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);

// Premium easing curves
CustomEase.create("expo.out", "M0,0 C0.19,1 0.22,1 1,1");
CustomEase.create("bloomDetail", "M0,0 C0.4,0 0.2,1 1,1");

// ==========================================
// PRODUCT DETAIL PAGE ANIMATIONS
// ==========================================
export const useProductDetailAnimations = (
  containerRef: React.RefObject<HTMLDivElement | null>,
) => {
  useGSAP(
    () => {
      const ctx = gsap.context(() => {
        // ==========================================
        // 1. HERO IMAGE - Parallax Rotate/Scale on Scroll
        // ==========================================
        const heroImage = document.querySelector(".product-hero-image");
        if (heroImage) {
          // Initial entrance
          gsap.fromTo(
            heroImage,
            { scale: 1.1, opacity: 0 },
            {
              scale: 1,
              opacity: 1,
              duration: 1.5,
              ease: "expo.out",
            },
          );

          // Scrub parallax effect
          gsap.to(heroImage, {
            scale: 1.05,
            rotateY: 5,
            rotateX: -3,
            ease: "none",
            scrollTrigger: {
              trigger: ".product-hero-section",
              start: "top top",
              end: "bottom top",
              scrub: 1.5,
            },
          });
        }

        // ==========================================
        // 2. PRODUCT TITLE - SplitText Reveal
        // ==========================================
        const productTitle = document.querySelector(".product-detail-title");
        if (productTitle) {
          const split = new SplitText(productTitle, {
            type: "chars,words",
            linesClass: "overflow-hidden",
          });

          gsap.fromTo(
            split.chars,
            { yPercent: 100, opacity: 0 },
            {
              yPercent: 0,
              opacity: 1,
              duration: 1,
              ease: "expo.out",
              stagger: 0.02,
              delay: 0.3,
            },
          );
        }

        // ==========================================
        // 2.5. TRUST BADGES - Immediate Stagger (No ScrollTrigger)
        // ==========================================
        const trustBadges = document.querySelector(".trust-badges");
        if (trustBadges) {
          const badges = trustBadges.querySelectorAll("span");
          gsap.fromTo(
            badges,
            { y: 20, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.6,
              ease: "expo.out",
              stagger: 0.1,
              delay: 0.5,
            },
          );
        }

        // ==========================================
        // 3. SPECIFICATIONS - Stagger Reveal
        // ==========================================
        const specItems = gsap.utils.toArray<HTMLElement>(".spec-item");
        if (specItems.length > 0) {
          gsap.fromTo(
            specItems,
            { y: 40, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.8,
              stagger: 0.1,
              ease: "expo.out",
              scrollTrigger: {
                trigger: ".specifications-section",
                start: "top 80%",
                toggleActions: "play none none reverse",
              },
            },
          );
        }

        // ==========================================
        // 4. COMPONENTS LIST - SplitText Lines
        // ==========================================
        const componentsList = document.querySelector(".components-list");
        if (componentsList) {
          const componentItems =
            gsap.utils.toArray<HTMLElement>(".component-item");

          gsap.fromTo(
            componentItems,
            { x: -30, opacity: 0 },
            {
              x: 0,
              opacity: 1,
              duration: 0.6,
              stagger: 0.08,
              ease: "expo.out",
              scrollTrigger: {
                trigger: componentsList,
                start: "top 80%",
                toggleActions: "play none none reverse",
              },
            },
          );
        }

        // ==========================================
        // 5. GROWTH PROGRESS BARS - Bloom Animation
        // ==========================================
        const progressBars = gsap.utils.toArray<HTMLElement>(
          ".growth-progress-bar",
        );
        progressBars.forEach((bar) => {
          const targetWidth = bar.dataset.progress || "100";

          gsap.fromTo(
            bar,
            { width: "0%" },
            {
              width: `${targetWidth}%`,
              duration: 1.5,
              ease: "bloomDetail",
              scrollTrigger: {
                trigger: bar,
                start: "top 85%",
                toggleActions: "play none none reverse",
              },
            },
          );
        });

        // ==========================================
        // 6. SVG BLOOM ICONS
        // ==========================================
        const bloomIcons = gsap.utils.toArray<HTMLElement>(".bloom-icon");
        bloomIcons.forEach((icon) => {
          gsap.fromTo(
            icon,
            { scale: 0, rotation: -180, opacity: 0 },
            {
              scale: 1,
              rotation: 0,
              opacity: 1,
              duration: 1,
              ease: "back.out(1.7)",
              scrollTrigger: {
                trigger: icon,
                start: "top 85%",
                toggleActions: "play none none reverse",
              },
            },
          );
        });

        // ==========================================
        // 7. GALLERY IMAGES
        // ==========================================
        const galleryImages = gsap.utils.toArray<HTMLElement>(".gallery-thumb");
        gsap.fromTo(
          galleryImages,
          { y: 30, opacity: 0, scale: 0.9 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.6,
            stagger: 0.1,
            ease: "expo.out",
            delay: 0.5,
          },
        );

        // ==========================================
        // 8. ADD TO CART BUTTON
        // ==========================================
        gsap.fromTo(
          ".add-to-cart-btn",
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            ease: "expo.out",
            delay: 0.8,
          },
        );

        // ==========================================
        // 9. RELATED PRODUCTS
        // ==========================================
        ScrollTrigger.batch(".related-product-card", {
          onEnter: (elements) => {
            gsap.fromTo(
              elements,
              { y: 60, opacity: 0, scale: 0.95 },
              {
                y: 0,
                opacity: 1,
                scale: 1,
                duration: 0.8,
                stagger: 0.12,
                ease: "expo.out",
              },
            );
          },
          start: "top 85%",
        });

        // ==========================================
        // 10. FADE UP ELEMENTS
        // ==========================================
        gsap.utils.toArray<HTMLElement>(".detail-fade-up").forEach((el) => {
          gsap.fromTo(
            el,
            { y: 40, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.8,
              ease: "expo.out",
              scrollTrigger: {
                trigger: el,
                start: "top 85%",
                toggleActions: "play none none reverse",
              },
            },
          );
        });
      }, containerRef);

      return () => ctx.revert();
    },
    { scope: containerRef, dependencies: [] },
  );
};

// ==========================================
// CART PAGE ANIMATIONS
// ==========================================
export const useCartAnimations = (
  containerRef: React.RefObject<HTMLDivElement | null>,
) => {
  useGSAP(
    () => {
      const ctx = gsap.context(() => {
        // ==========================================
        // 1. CART ITEMS - Staggered List Entrance
        // ==========================================
        const cartItems = gsap.utils.toArray<HTMLElement>(".cart-item");
        gsap.fromTo(
          cartItems,
          { y: 30, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.6,
            stagger: 0.1,
            ease: "expo.out",
            delay: 0.2,
          },
        );

        // ==========================================
        // 2. CART HEADER
        // ==========================================
        gsap.fromTo(
          ".cart-header",
          { y: -20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            ease: "expo.out",
          },
        );

        // ==========================================
        // 3. STICKY SIDEBAR - ScrollTrigger Pin
        // ==========================================
        const sidebar = document.querySelector(".cart-sidebar");
        const cartContent = document.querySelector(".cart-content");

        if (sidebar && cartContent) {
          ScrollTrigger.create({
            trigger: cartContent,
            start: "top 100px",
            end: "bottom bottom",
            pin: sidebar,
            pinSpacing: false,
          });
        }

        // ==========================================
        // 4. SUMMARY FADE IN
        // ==========================================
        gsap.fromTo(
          ".cart-summary",
          { x: 30, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            duration: 0.8,
            ease: "expo.out",
            delay: 0.4,
          },
        );

        // ==========================================
        // 5. CHECKOUT BUTTON
        // ==========================================
        gsap.fromTo(
          ".checkout-btn",
          { scale: 0.95, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.6,
            ease: "back.out(1.7)",
            delay: 0.6,
          },
        );
      }, containerRef);

      return () => ctx.revert();
    },
    { scope: containerRef, dependencies: [] },
  );
};

// ==========================================
// REMOVE CART ITEM ANIMATION
// ==========================================
export const animateRemoveCartItem = (
  element: HTMLElement,
  onComplete: () => void,
) => {
  gsap.to(element, {
    height: 0,
    opacity: 0,
    marginBottom: 0,
    paddingTop: 0,
    paddingBottom: 0,
    duration: 0.5,
    ease: "expo.out",
    onComplete,
  });
};

// ==========================================
// PRICE TICKER ANIMATION
// ==========================================
export const animatePriceTicker = (
  element: HTMLElement,
  startValue: number,
  endValue: number,
  duration: number = 0.8,
) => {
  const obj = { value: startValue };

  gsap.to(obj, {
    value: endValue,
    duration,
    ease: "expo.out",
    onUpdate: () => {
      element.textContent = `${Math.round(obj.value).toLocaleString("vi-VN")} VNĐ`;
    },
  });
};

// ==========================================
// QUANTITY CHANGE ANIMATION
// ==========================================
export const animateQuantityChange = (element: HTMLElement) => {
  // Do nothing to keep it still
};

// ==========================================
// ADD TO CART SUCCESS ANIMATION
// ==========================================
export const animateAddToCartSuccess = (buttonElement: HTMLElement) => {
  const tl = gsap.timeline();

  tl.to(buttonElement, {
    scale: 0.95,
    duration: 0.1,
    ease: "power2.in",
  })
    .to(buttonElement, {
      scale: 1.05,
      duration: 0.2,
      ease: "back.out(3)",
    })
    .to(buttonElement, {
      scale: 1,
      duration: 0.2,
      ease: "power2.out",
    });

  return tl;
};

// ==========================================
// FLIP TRANSITION FOR PRODUCT CLICK
// Note: Flip transitions are handled via CSS animations due to
// TypeScript casing issues with gsap/Flip import on Windows.
// For production, consider using the native gsap.effects approach.
// ==========================================
export const prepareFlipState = async (element: HTMLElement) => {
  // Dynamic import to avoid TypeScript casing issues
  const { Flip } = await import("gsap/dist/Flip");
  gsap.registerPlugin(Flip);
  return Flip.getState(element);
};

export const executeFlipTransition = async (
  state: gsap.core.Timeline | object,
  targets: HTMLElement | HTMLElement[],
  options?: object,
) => {
  const { Flip } = await import("gsap/dist/Flip");
  gsap.registerPlugin(Flip);
  return Flip.from(state as Flip.FlipState, {
    duration: 0.8,
    ease: "expo.out",
    scale: true,
    absolute: true,
    ...options,
  });
};
