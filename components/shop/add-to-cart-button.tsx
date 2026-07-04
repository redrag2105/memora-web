"use client";

import { useState, useRef } from "react";
import { Product } from "@/components/shop/product-data";
import type { SerializableProduct } from "@/types/product-types";
import { useCartStore } from "@/lib/stores/cart-store";
import { MagneticButton } from "./magnetic-button";
import { ShoppingBag, Check, Minus, Plus } from "lucide-react";
import gsap from "gsap";

type CartButtonProduct = Product | SerializableProduct;

interface AddToCartButtonProps {
  product: CartButtonProduct;
  className?: string;
  showQuantity?: boolean;
  size?: "sm" | "md" | "lg";
}

export function AddToCartButton({
  product,
  className = "",
  showQuantity = true,
  size = "lg",
}: AddToCartButtonProps) {
  const [quantity, setQuantity] = useState(1);
  const [isAdded, setIsAdded] = useState(false);
  const buttonRef = useRef<HTMLDivElement>(null);

  const addItem = useCartStore((state) => state.addItem);

  const handleAddToCart = () => {
    addItem(product, quantity);
    setIsAdded(true);

    // Animate success
    if (buttonRef.current) {
      const btn = buttonRef.current.querySelector("button");
      if (btn) {
        gsap
          .timeline()
          .to(btn, {
            scale: 0.95,
            duration: 0.1,
          })
          .to(btn, {
            scale: 1.05,
            duration: 0.15,
            ease: "back.out(2)",
          })
          .to(btn, {
            scale: 1,
            duration: 0.1,
          });
      }
    }

    // Reset after animation
    setTimeout(() => {
      setIsAdded(false);
    }, 2000);
  };

  return (
    <div className={`flex items-center gap-4 ${className}`}>
      {/* Quantity Selector */}
      {showQuantity && (
        <div className="flex items-center rounded-full border border-ring-primary/10 bg-white">
          <button
            onClick={() => setQuantity(Math.max(1, quantity - 1))}
            className="flex h-12 w-12 items-center justify-center text-ring-primary transition-colors hover:text-ring-accent"
            disabled={isAdded}
          >
            <Minus size={18} />
          </button>
          <span className="w-12 text-center font-semibold text-ring-primary">
            {quantity}
          </span>
          <button
            onClick={() => setQuantity(quantity + 1)}
            className="flex h-12 w-12 items-center justify-center text-ring-primary transition-colors hover:text-ring-accent"
            disabled={isAdded}
          >
            <Plus size={18} />
          </button>
        </div>
      )}

      {/* Add to Cart Button */}
      <div ref={buttonRef} className="flex-1">
        <MagneticButton
          variant={isAdded ? "secondary" : "primary"}
          size={size}
          className={`w-full ${isAdded ? "!bg-ring-accent" : ""}`}
          onClick={handleAddToCart}
          disabled={isAdded}
          showIcon={false}
        >
          {isAdded ? (
            <>
              <Check size={20} />
              <span>Added to Cart!</span>
            </>
          ) : (
            <>
              <ShoppingBag size={20} />
              <span>Add to Cart</span>
            </>
          )}
        </MagneticButton>
      </div>
    </div>
  );
}

// Compact version for product cards
interface QuickAddButtonProps {
  product: CartButtonProduct;
  className?: string;
  variant?: "default" | "editorial";
}

export function QuickAddButton({
  product,
  className = "",
  variant = "default",
}: QuickAddButtonProps) {
  const [isAdded, setIsAdded] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const addItem = useCartStore((state) => state.addItem);
  const isEditorial = variant === "editorial";

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    addItem(product, 1);
    setIsAdded(true);

    if (buttonRef.current) {
      gsap
        .timeline()
        .to(buttonRef.current, {
          scale: 0.94,
          duration: 0.1,
        })
        .to(buttonRef.current, {
          scale: 1.04,
          duration: 0.22,
          ease: "back.out(3)",
        })
        .to(buttonRef.current, {
          scale: 1,
          duration: 0.12,
        });
    }

    setTimeout(() => setIsAdded(false), 1600);
  };

  if (isEditorial) {
    return (
      <button
        ref={buttonRef}
        type="button"
        onClick={handleAdd}
        disabled={isAdded}
        aria-label={isAdded ? "Added to cart" : `Quick add ${product.name} to cart`}
        className={`quick-add-btn quick-add-btn--editorial ring-card-quick-add ${isAdded ? "quick-add-btn--success" : ""} ${className}`}
      >
        <span className="quick-add-btn-icon" aria-hidden>
          {isAdded ? <Check size={15} strokeWidth={2} /> : <ShoppingBag size={15} strokeWidth={1.75} />}
        </span>
        <span className="quick-add-btn-label">{isAdded ? "Added" : "Quick add"}</span>
      </button>
    );
  }

  return (
    <button
      ref={buttonRef}
      onClick={handleAdd}
      disabled={isAdded}
      className={`flex items-center justify-center gap-2 rounded-sm px-5 py-2.5 text-sm font-medium shadow-md transition-all duration-200 disabled:cursor-not-allowed ${
        isAdded
          ? "bg-ring-accent text-ring-secondary shadow-ring-accent/20"
          : "bg-white/95 text-ring-primary shadow-ring-primary/10 backdrop-blur-sm hover:bg-ring-accent hover:text-ring-secondary hover:shadow-lg"
      } ${className}`}
    >
      {isAdded ? (
        <>
          <Check size={14} />
          <span>Added!</span>
        </>
      ) : (
        <>
          <ShoppingBag size={14} />
          <span>Quick Add</span>
        </>
      )}
    </button>
  );
}
