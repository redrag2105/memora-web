"use client";

import { useState, useRef, useTransition } from "react";
import { SerializableProduct } from "@/types/product-types";
import { MagneticButton } from "./magnetic-button";
import { ShoppingBag, Check, Minus, Plus, Loader2 } from "lucide-react";
import gsap from "gsap";
import { addToCartAction } from "@/server/actions/cart-actions";

interface AddToCartButtonProps {
  product: SerializableProduct;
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
  const [isPending, startTransition] = useTransition(); // The Next.js way to handle action loading states
  const buttonRef = useRef<HTMLDivElement>(null);

  const handleAddToCart = () => {
    // 1. Wrap the Server Action in startTransition
    startTransition(async () => {
      // 2. Call the action directly. No tokens needed! Next.js handles the cookies.
      const result = await addToCartAction({
        productId: product.id,
        quantity,
      });

      // safe-action returns your data inside a 'data' object
      if (result?.data?.success) {
        setIsAdded(true);

        // 3. Animate success (GSAP)
        if (buttonRef.current) {
          const btn = buttonRef.current.querySelector("button");
          if (btn) {
            gsap
              .timeline()
              .to(btn, { scale: 0.95, duration: 0.1 })
              .to(btn, { scale: 1.05, duration: 0.15, ease: "back.out(2)" })
              .to(btn, { scale: 1, duration: 0.1 });
          }
        }

        // 4. Reset UI after animation
        setTimeout(() => {
          setIsAdded(false);
          setQuantity(1); // Optional: Reset quantity back to 1 after adding
        }, 2000);
      } else {
        console.error(
          "Failed to add to cart:",
          result?.data?.message || result?.serverError,
        );
      }
    });
  };

  return (
    <div className={`flex items-center gap-4 ${className}`}>
      {/* Quantity Selector */}
      {showQuantity && (
        <div className="flex items-center rounded-full border border-ink/10 bg-white">
          <button
            onClick={() => setQuantity(Math.max(1, quantity - 1))}
            className="flex h-12 w-12 items-center justify-center text-ink transition-colors hover:text-orchid-main disabled:opacity-50"
            disabled={isAdded || isPending}
          >
            <Minus size={18} />
          </button>
          <span className="w-12 text-center font-semibold text-ink">
            {quantity}
          </span>
          <button
            onClick={() => setQuantity(quantity + 1)}
            className="flex h-12 w-12 items-center justify-center text-ink transition-colors hover:text-orchid-main disabled:opacity-50"
            disabled={isAdded || isPending}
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
          className={`w-full ${isAdded ? "bg-green-500! hover:bg-green-600!" : ""}`}
          onClick={handleAddToCart}
          disabled={isAdded || isPending}
          showIcon={false}
        >
          {isPending ? (
            <>
              <Loader2 size={20} className="animate-spin" />
              <span>Adding...</span>
            </>
          ) : isAdded ? (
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
