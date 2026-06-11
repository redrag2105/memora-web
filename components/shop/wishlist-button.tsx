"use client";

import { useRef, useState, useEffect } from "react";
import { SerializableProduct } from "@/types/product-types";
import { useWishlistStore } from "@/lib/stores/wishlist-store";
import { Heart } from "lucide-react";
import gsap from "gsap";

interface WishlistButtonProps {
  product: SerializableProduct;
  className?: string;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
}

export function WishlistButton({
  product,
  className = "",
  size = "md",
  showLabel = false,
}: WishlistButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const heartRef = useRef<SVGSVGElement>(null);
  const [mounted, setMounted] = useState(false);

  const { isInWishlist, toggleItem } = useWishlistStore();
  const isFavorite = mounted ? isInWishlist(product.id) : false;

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    toggleItem(product);

    // Animate heart
    if (heartRef.current) {
      if (!isFavorite) {
        // Adding to wishlist - heart burst animation
        gsap
          .timeline()
          .to(heartRef.current, {
            scale: 0,
            duration: 0.1,
          })
          .to(heartRef.current, {
            scale: 1.4,
            duration: 0.3,
            ease: "back.out(4)",
          })
          .to(heartRef.current, {
            scale: 1,
            duration: 0.2,
          });

        // Create floating hearts
        createFloatingHearts(buttonRef.current);
      } else {
        // Removing from wishlist
        gsap
          .timeline()
          .to(heartRef.current, {
            scale: 0.8,
            duration: 0.1,
          })
          .to(heartRef.current, {
            scale: 1,
            duration: 0.2,
          });
      }
    }
  };

  const sizeClasses = {
    sm: "h-10 w-10",
    md: "h-12 w-12",
    lg: "h-14 w-14",
  };

  const iconSizes = {
    sm: 16,
    md: 18,
    lg: 20,
  };

  return (
    <button
      ref={buttonRef}
      onClick={handleToggle}
      className={`relative flex items-center justify-center gap-2 rounded-full border transition-all ${
        isFavorite
          ? "border-red-200 bg-red-50 text-red-500"
          : "border-ink/10 bg-white text-ink hover:border-red-200 hover:text-red-500"
      } ${showLabel ? "px-5" : sizeClasses[size]} ${className}`}
      aria-label={isFavorite ? "Remove from wishlist" : "Add to wishlist"}
    >
      <Heart
        ref={heartRef}
        size={iconSizes[size]}
        className={isFavorite ? "fill-red-500" : ""}
      />
      {showLabel && (
        <span className="text-sm font-medium">
          {isFavorite ? "Saved" : "Save"}
        </span>
      )}
    </button>
  );
}

// Create floating heart particles
function createFloatingHearts(container: HTMLElement | null) {
  if (!container) return;

  const rect = container.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;

  for (let i = 0; i < 6; i++) {
    const heart = document.createElement("div");
    heart.innerHTML = "❤️";
    heart.style.cssText = `
      position: fixed;
      left: ${centerX}px;
      top: ${centerY}px;
      font-size: 14px;
      pointer-events: none;
      z-index: 9999;
      transform: translate(-50%, -50%);
    `;
    document.body.appendChild(heart);

    const angle = (i / 6) * Math.PI * 2;
    const distance = 40 + Math.random() * 30;

    gsap.to(heart, {
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance - 20,
      opacity: 0,
      scale: 0.5,
      duration: 0.6,
      ease: "power2.out",
      onComplete: () => heart.remove(),
    });
  }
}

// Compact heart icon for product cards
interface WishlistIconProps {
  product: SerializableProduct;
  className?: string;
}

export function WishlistIcon({ product, className = "" }: WishlistIconProps) {
  const heartRef = useRef<SVGSVGElement>(null);
  const [mounted, setMounted] = useState(false);
  const { isInWishlist, toggleItem } = useWishlistStore();
  const isFavorite = mounted ? isInWishlist(product.id) : false;

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleItem(product);

    if (heartRef.current && !isFavorite) {
      gsap
        .timeline()
        .to(heartRef.current, { scale: 1.5, duration: 0.15 })
        .to(heartRef.current, { scale: 1, duration: 0.1 });
    }
  };

  return (
    <button
      onClick={handleToggle}
      className={`flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow-md backdrop-blur-sm transition-all ${className}`}
    >
      <Heart
        ref={heartRef}
        size={18}
        className={isFavorite ? "fill-red-500 text-red-500" : "text-ink/60"}
      />
    </button>
  );
}
