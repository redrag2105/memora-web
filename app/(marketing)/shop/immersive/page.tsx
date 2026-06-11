"use client";

import {
  useState,
  useCallback,
  useMemo,
  Suspense,
  useEffect,
  useRef,
} from "react";
import dynamic from "next/dynamic";
import { products } from "@/components/shop/product-data";
import {
  ProductOverlay,
  ProgressDots,
  ScrollIndicator,
} from "@/components/shop-3d/product-overlay";
import { useImmersiveAnimations } from "@/components/shop-3d/use-immersive-animations";
import { useMouseParallax } from "@/components/shop-3d/use-mouse-parallax";
import { ArrowLeft, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";

// Dynamic import for the 3D canvas to optimize initial bundle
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

// Loading screen component
function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-100 flex flex-col items-center justify-center bg-[#050508]">
      {/* Animated gradient orb */}
      <div className="absolute h-72 w-72 animate-pulse rounded-full bg-linear-to-br from-purple-600/20 via-pink-500/15 to-blue-500/20 blur-3xl" />

      {/* Loading content */}
      <div className="relative z-10 text-center">
        <h2 className="mb-4 font-serif text-2xl font-bold text-white">
          Entering the Gallery
        </h2>
        <div className="mx-auto h-0.5 w-40 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-linear-to-r from-purple-500 via-pink-500 to-purple-500"
            style={{
              width: "100%",
              animation: "loading 1.5s ease-in-out infinite",
              backgroundSize: "200% 100%",
            }}
          />
        </div>
        <p className="mt-4 text-xs tracking-widest text-white/40 uppercase">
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

export default function ImmersiveShopPage() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isMuted, setIsMuted] = useState(true);

  const displayProducts = useMemo(() => products.slice(0, 4), []);
  const { mousePosition, getMousePosition } = useMouseParallax();

  // Initialize scroll animations - using refs for smooth updates
  const { containerRef, animationStateRef } = useImmersiveAnimations({
    productCount: displayProducts.length,
  });

  // Update active index from animation state periodically (for UI only)
  useEffect(() => {
    const interval = setInterval(() => {
      if (animationStateRef.current) {
        setActiveIndex(animationStateRef.current.activeIndex);
      }
    }, 100); // Update UI at 10fps is enough for text changes
    return () => clearInterval(interval);
  }, [animationStateRef]);

  // Mark as loaded after initial render
  useEffect(() => {
    const timer = setTimeout(() => setIsLoaded(true), 800);
    return () => clearTimeout(timer);
  }, []);

  const handleAddToCart = useCallback(() => {
    const product = displayProducts[activeIndex];
    console.log("Adding to cart:", product.name);
  }, [activeIndex, displayProducts]);

  const handleWishlist = useCallback(() => {
    const product = displayProducts[activeIndex];
    console.log("Adding to wishlist:", product.name);
  }, [activeIndex, displayProducts]);

  return (
    <div
      ref={containerRef}
      className="relative bg-[#050508]"
      style={{ height: `${displayProducts.length * 100}vh` }}
    >
      {/* 3D Canvas Layer */}
      <div className="fixed inset-0 z-0">
        <Suspense fallback={<LoadingScreen />}>
          <ImmersiveShopCanvas
            animationStateRef={animationStateRef}
            mousePosition={getMousePosition()}
          />
        </Suspense>
      </div>

      {/* Product Info Overlays */}
      <div className="pointer-events-none fixed inset-0 z-10">
        {displayProducts.map((product, index) => (
          <ProductOverlay
            key={product.id}
            product={product}
            index={index}
            isActive={activeIndex === index}
            onAddToCart={handleAddToCart}
            onWishlist={handleWishlist}
          />
        ))}
      </div>

      {/* Progress Indicator */}
      <ProgressDots
        currentIndex={activeIndex}
        totalProducts={displayProducts.length}
        productNames={displayProducts.map((p) => p.name)}
      />

      {/* Scroll Indicator (only on first product) */}
      {activeIndex === 0 && (
        <div className="fixed inset-0 bottom-0 z-20">
          <ScrollIndicator />
        </div>
      )}

      {/* Invisible scroll sections */}
      {displayProducts.map((product, index) => (
        <section
          key={product.id}
          className="pointer-events-none relative h-screen"
          aria-label={`Product ${index + 1}: ${product.name}`}
        />
      ))}

      {/* Navigation Header */}
      <header className="fixed top-0 right-0 left-0 z-50 flex items-center justify-between p-5 md:p-8">
        <Link
          href="/shop"
          className="group flex items-center gap-2 rounded-full bg-white/8 px-4 py-2 text-sm font-medium text-white backdrop-blur-md transition-all hover:bg-white/15"
        >
          <ArrowLeft className="h-4 w-4 transition-transform" />
          <span className="hidden sm:inline">Back to Shop</span>
        </Link>

        <div className="flex items-center gap-3">
          {/* Audio Toggle */}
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

          {/* Logo */}
          <div className="font-serif text-lg font-bold text-white md:text-xl">
            OrchidPal
          </div>
        </div>
      </header>

      {/* Footer */}
      <footer className="fixed right-0 bottom-0 left-0 z-50 flex items-center justify-between p-5 text-[10px] tracking-wider text-white/35 uppercase md:p-8 md:text-xs">
        <span>© 2026 OrchidPal</span>
        <span>
          {String(activeIndex + 1).padStart(2, "0")} /{" "}
          {String(displayProducts.length).padStart(2, "0")}
        </span>
      </footer>

      {/* Vignette Overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-30"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 0%, rgba(5,5,8,0.5) 100%)",
        }}
      />

      {/* Subtle noise texture */}
      <div
        className="pointer-events-none fixed inset-0 z-40 opacity-[0.015]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  );
}
