"use client";

import { useRef, forwardRef } from "react";
import Image from "next/image";
import { Minus, Plus, Trash2, Lock, Truck, RotateCcw } from "lucide-react";
import { useCartStore, type CartItem } from "@/lib/stores/cart-store";
import { cn } from "@/lib/utils";

const FREE_SHIPPING_THRESHOLD = 500;

interface OrderSummaryProps {
  className?: string;
}

export const OrderSummary = forwardRef<HTMLDivElement, OrderSummaryProps>(
  ({ className }, ref) => {
    const { items, updateQuantity, removeItem, getSubtotal } = useCartStore();
    const subtotal = getSubtotal();
    const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : 19.99;
    const tax = subtotal * 0.08;
    const total = subtotal + shipping + tax;

    return (
      <div
        ref={ref}
        className={cn("bioring-luxury-frame bg-white p-6", className)}
      >
        <h2 className="mb-6 font-serif text-lg font-medium text-ring-primary">
          Order summary
        </h2>

        <div className="space-y-4">
          {items.length === 0 ? (
            <p className="py-8 text-center bioring-body-sm text-ring-primary/50">
              Your cart is empty
            </p>
          ) : (
            items.map((item) => (
              <CartItemRow
                key={item.product.id}
                item={item}
                onUpdateQuantity={(qty) => updateQuantity(item.product.id, qty)}
                onRemove={() => removeItem(item.product.id)}
              />
            ))
          )}
        </div>

        <div className="my-6 border-t border-ring-primary/10" />

        <div className="mb-6">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="BIORING10"
              className="flex-1 rounded-sm border border-ring-primary/10 bg-ring-background px-4 py-2.5 text-sm placeholder:text-ring-primary/35 focus:border-ring-accent focus:outline-none"
            />
            <button className="promo-btn-primary rounded-sm px-4 py-2.5 text-sm">
              Apply
            </button>
          </div>
        </div>

        <div className="space-y-3 bioring-body-sm">
          <div className="flex justify-between text-ring-primary/60">
            <span>Subtotal</span>
            <span>${subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-ring-primary/60">
            <span>Shipping</span>
            <span>
              {shipping === 0 ? (
                <span className="text-ring-accent">Free</span>
              ) : (
                `$${shipping.toFixed(2)}`
              )}
            </span>
          </div>
          <div className="flex justify-between text-ring-primary/60">
            <span>Tax</span>
            <span>${tax.toFixed(2)}</span>
          </div>
          <div className="border-t border-ring-primary/10 pt-3">
            <div className="flex justify-between text-base font-medium text-ring-primary">
              <span>Total</span>
              <span>${total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <TrustBadge icon={Lock} label="Secure" />
          <TrustBadge icon={Truck} label="Insured" />
          <TrustBadge icon={RotateCcw} label="Returns" />
        </div>
      </div>
    );
  },
);

OrderSummary.displayName = "OrderSummary";

interface CartItemRowProps {
  item: CartItem;
  onUpdateQuantity: (quantity: number) => void;
  onRemove: () => void;
}

function CartItemRow({ item, onUpdateQuantity, onRemove }: CartItemRowProps) {
  const { product, quantity } = item;

  return (
    <div className="flex gap-4">
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-sm bg-ring-primary/5">
        <Image src={product.image} alt={product.name} fill className="object-cover" />
      </div>

      <div className="flex flex-1 flex-col justify-between">
        <div>
          <h3 className="line-clamp-1 text-sm font-medium text-ring-primary">
            {product.name}
          </h3>
          <p className="mt-0.5 text-xs text-ring-primary/50">{product.subtitle}</p>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <button
              onClick={() => onUpdateQuantity(Math.max(1, quantity - 1))}
              className="flex h-7 w-7 items-center justify-center rounded-sm border border-ring-primary/10 text-ring-primary/50 transition-colors hover:bg-ring-primary/5"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-8 text-center text-sm font-medium">{quantity}</span>
            <button
              onClick={() => onUpdateQuantity(quantity + 1)}
              className="flex h-7 w-7 items-center justify-center rounded-sm border border-ring-primary/10 text-ring-primary/50 transition-colors hover:bg-ring-primary/5"
            >
              <Plus className="h-3 w-3" />
            </button>
            <button
              onClick={onRemove}
              className="ml-2 flex h-7 w-7 items-center justify-center rounded-sm text-ring-primary/35 transition-colors hover:bg-red-50 hover:text-red-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="text-sm font-medium text-ring-primary">
            ${(product.price * quantity).toFixed(2)}
          </p>
        </div>
      </div>
    </div>
  );
}

interface TrustBadgeProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}

function TrustBadge({ icon: Icon, label }: TrustBadgeProps) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-sm border border-ring-primary/8 bg-ring-background p-3 text-center">
      <Icon className="h-4 w-4 text-ring-accent" />
      <span className="bioring-label text-ring-primary/45">{label}</span>
    </div>
  );
}
