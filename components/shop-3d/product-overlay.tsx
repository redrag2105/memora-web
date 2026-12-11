"use client";

import { useRef, useLayoutEffect } from "react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { CustomEase } from "gsap/CustomEase";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import type { Product } from "../shop/product-data";
import { Sparkles } from "lucide-react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(SplitText, CustomEase);
  CustomEase.create("hop", "M0,0 C0.1,0.4 0.2,1 1,1");
  CustomEase.create("textReveal", "M0,0 C0.16,1 0.3,1 1,1");
}

interface ProductOverlayProps {
  product: Product;
  index: number;
  isActive: boolean;
}

export function ProductOverlay({
  product,
  index,
  isActive,
}: ProductOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const splitRefs = useRef<SplitText[]>([]);

  useLayoutEffect(() => {
    if (!containerRef.current || typeof window === "undefined") return;

    const ctx = gsap.context(() => {
      splitRefs.current.forEach((split) => split.revert());
      splitRefs.current = [];

      if (isActive) {
        gsap.to(containerRef.current, {
          opacity: 1,
          duration: 0.5,
          ease: "power2.out",
        });

        if (titleRef.current) {
          const titleSplit = new SplitText(titleRef.current, {
            type: "chars,words",
            charsClass: "inline-block",
          });
          splitRefs.current.push(titleSplit);

          gsap.fromTo(
            titleSplit.chars,
            {
              opacity: 0,
              y: 40,
              rotateX: -60,
              filter: "blur(8px)",
            },
            {
              opacity: 1,
              y: 0,
              rotateX: 0,
              filter: "blur(0px)",
              duration: 0.7,
              ease: "hop",
              stagger: {
                amount: 0.4,
                from: "start",
              },
            },
          );
        }

        if (subtitleRef.current) {
          const subtitleSplit = new SplitText(subtitleRef.current, {
            type: "words",
          });
          splitRefs.current.push(subtitleSplit);

          gsap.fromTo(
            subtitleSplit.words,
            {
              opacity: 0,
              x: -20,
              filter: "blur(4px)",
            },
            {
              opacity: 1,
              x: 0,
              filter: "blur(0px)",
              duration: 0.5,
              ease: "textReveal",
              stagger: 0.08,
              delay: 0.25,
            },
          );
        }

        gsap.fromTo(
          ".feature-tag",
          { opacity: 0, scale: 0.8, y: 15 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.4,
            ease: "back.out(1.7)",
            stagger: 0.08,
            delay: 0.4,
          },
        );

        gsap.fromTo(
          ".preview-cta",
          { opacity: 0, y: 25, scale: 0.9 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.5,
            ease: "back.out(1.5)",
            delay: 0.5,
          },
        );
      } else {
        gsap.to(containerRef.current, {
          opacity: 0,
          duration: 0.3,
          ease: "power2.in",
        });
      }
    }, containerRef);

    return () => {
      ctx.revert();
      splitRefs.current.forEach((split) => split.revert());
      splitRefs.current = [];
    };
  }, [isActive, product.id]);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 flex items-end px-8 pb-28 opacity-0 md:px-16 lg:pb-32"
      style={{ perspective: "1200px" }}
    >
      <div className="max-w-2xl space-y-5">
        {product.badge && (
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold tracking-widest text-white/90 backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5" />
            {product.badge}
          </div>
        )}

        <p className="font-mono text-sm tracking-wider text-white/40">
          {String(index + 1).padStart(2, "0")} / 04
        </p>

        <h1
          ref={titleRef}
          className="font-serif text-4xl leading-tight font-bold text-white drop-shadow-xl md:text-5xl lg:text-6xl"
          style={{ transformStyle: "preserve-3d" }}
        >
          {product.name}
        </h1>

        <p
          ref={subtitleRef}
          className="text-lg font-light tracking-wide text-white/60 md:text-xl"
        >
          {product.subtitle}
        </p>

        <div className="flex flex-wrap gap-2.5 pt-2">
          {product.features?.map((feature, i) => (
            <span
              key={i}
              className="feature-tag rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm text-white/80 backdrop-blur-sm"
            >
              {feature}
            </span>
          ))}
        </div>

        <div className="pointer-events-auto pt-4">
          <Link
            href="/collection"
            className="preview-cta inline-flex items-center rounded-full bg-white px-7 py-3.5 font-medium text-black transition-all duration-300 hover:shadow-2xl"
          >
            Design in 3D
          </Link>
        </div>
      </div>
    </div>
  );
}

interface ProgressDotsProps {
  currentIndex: number;
  totalProducts: number;
  productNames: string[];
}

export function ProgressDots({
  currentIndex,
  totalProducts,
  productNames,
}: ProgressDotsProps) {
  return (
    <div className="fixed top-1/2 right-6 z-50 -translate-y-1/2 space-y-3 md:right-10">
      {Array.from({ length: totalProducts }).map((_, i) => (
        <div key={i} className="group relative flex items-center justify-end">
          <span
            className={`mr-3 text-xs font-medium tracking-wider whitespace-nowrap uppercase transition-all duration-300 ${
              i === currentIndex
                ? "translate-x-0 text-white opacity-100"
                : "translate-x-3 text-white/50 opacity-0 group-hover:translate-x-0 group-hover:opacity-100"
            }`}
          >
            {productNames[i]}
          </span>

          <div
            className={`relative h-2.5 w-2.5 rounded-full transition-all duration-500 ${
              i === currentIndex
                ? "scale-125 bg-white"
                : "scale-100 bg-white/30 hover:bg-white/50"
            }`}
          >
            {i === currentIndex && (
              <span className="absolute inset-0 animate-ping rounded-full bg-white opacity-60" />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ScrollIndicator() {
  return (
    <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-center">
      <p className="mb-2 text-[10px] font-medium tracking-[0.25em] text-white/40 uppercase">
        Scroll to Explore
      </p>
      <div className="relative mx-auto h-10 w-5 rounded-full border border-white/20">
        <div className="absolute top-2 left-1/2 h-1.5 w-1 -translate-x-1/2 animate-bounce rounded-full bg-white/60" />
      </div>
    </div>
  );
}
