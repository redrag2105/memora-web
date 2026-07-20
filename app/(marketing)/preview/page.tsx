"use client";

import { useState, useMemo, Suspense, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, Volume2, VolumeX } from "lucide-react";
import { products } from "@/components/shop/product-data";
import {
  ProductOverlay,
  ProgressDots,
  ScrollIndicator,
} from "@/components/shop-3d/product-overlay";
import { useImmersiveAnimations } from "@/components/shop-3d/use-immersive-animations";
import { useMouseParallax } from "@/components/shop-3d/use-mouse-parallax";

const ImmersiveShopCanvas = dynamic(
  () =>
    import("@/components/shop-3d/immersive-shop-canvas").then(
      (mod) => mod.ImmersiveShopCanvas,
    ),
  {
    ssr: false,
    loading: () => <LoadingScreen />,
  },
);

function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-ring-secondary">
      <div className="absolute h-72 w-72 animate-pulse rounded-full bg-ring-accent/15 blur-3xl" />

      <div className="relative z-10 text-center">
        <h2 className="mb-4 font-serif text-2xl font-medium text-txt-inverse">
          Entering the gallery
        </h2>
        <div className="mx-auto h-0.5 w-40 overflow-hidden rounded-full bg-ring-accent/15">
          <div
            className="h-full rounded-full bg-ring-accent"
            style={{
              width: "100%",
              animation: "loading 1.5s ease-in-out infinite",
              backgroundSize: "200% 100%",
            }}
          />
        </div>
        <p className="mt-4 bioring-label text-txt-muted">
          Preparing your experience
        </p>
      </div>

      <style jsx>{`
        @keyframes loading {
          0% {
            background-position: 200% 0;
          }
          100% {
            background-position: -200% 0;
          }
        }
      `}</style>
    </div>
  );
}

export default function PreviewPage() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);

  const displayProducts = useMemo(() => products.slice(0, 4), []);
  const { getMousePosition } = useMouseParallax();

  const { containerRef, animationStateRef } = useImmersiveAnimations({
    productCount: displayProducts.length,
  });

  useEffect(() => {
    const interval = setInterval(() => {
      if (animationStateRef.current) {
        setActiveIndex(animationStateRef.current.activeIndex);
      }
    }, 100);
    return () => clearInterval(interval);
  }, [animationStateRef]);

  return (
    <div
      ref={containerRef}
      className="relative bg-ring-secondary"
      style={{ height: `${displayProducts.length * 100}vh` }}
    >
      <div className="fixed inset-0 z-0">
        <Suspense fallback={<LoadingScreen />}>
          <ImmersiveShopCanvas
            animationStateRef={animationStateRef}
            mousePosition={getMousePosition()}
          />
        </Suspense>
      </div>

      <div className="pointer-events-none fixed inset-0 z-10">
        {displayProducts.map((product, index) => (
          <ProductOverlay
            key={product.id}
            product={product}
            index={index}
            isActive={activeIndex === index}
          />
        ))}
      </div>

      <ProgressDots
        currentIndex={activeIndex}
        totalProducts={displayProducts.length}
        productNames={displayProducts.map((p) => p.name)}
      />

      {activeIndex === 0 && (
        <div className="fixed inset-0 bottom-0 z-20">
          <ScrollIndicator />
        </div>
      )}

      {displayProducts.map((product, index) => (
        <section
          key={product.id}
          className="pointer-events-none relative h-screen"
          aria-label={`Product ${index + 1}: ${product.name}`}
        />
      ))}

      <header className="fixed top-0 right-0 left-0 z-50 flex items-center justify-between p-5 md:p-8">
        <Link
          href="/"
          className="group flex items-center gap-2 rounded-full bg-white/8 px-4 py-2 text-sm font-medium text-white backdrop-blur-md transition-all hover:bg-white/15"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          <span className="hidden sm:inline">Back to home</span>
        </Link>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMuted(!isMuted)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/8 backdrop-blur-md transition-all hover:bg-white/15"
            aria-label={isMuted ? "Unmute" : "Mute"}
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-white/70" />
            ) : (
              <Volume2 className="h-4 w-4 text-white/70" />
            )}
          </button>

          <div className="font-serif text-lg font-medium tracking-[0.2em] text-ring-accent">
            BR
          </div>
        </div>
      </header>

      <footer className="fixed right-0 bottom-0 left-0 z-50 flex items-center justify-between p-5 bioring-label text-txt-muted md:p-8">
        <span>© 2026 BioRing</span>
        <span>
          {String(activeIndex + 1).padStart(2, "0")} /{" "}
          {String(displayProducts.length).padStart(2, "0")}
        </span>
      </footer>

      <div
        className="pointer-events-none fixed inset-0 z-30"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 0%, rgba(5,5,8,0.5) 100%)",
        }}
      />

      <div
        className="pointer-events-none fixed inset-0 z-40 opacity-[0.015]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  );
}
