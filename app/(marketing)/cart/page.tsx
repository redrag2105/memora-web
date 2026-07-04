"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/ui/navbar";
import { SiteFooter } from "@/components/ui/site-footer";
import { MagneticButton } from "@/components/shop/magnetic-button";
import { useCartStore } from "@/lib/stores/cart-store";
import {
  useCartAnimations,
  animateRemoveCartItem,
  animatePriceTicker,
  animateQuantityChange,
} from "@/components/shop/use-detail-cart-animations";
import {
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  ArrowLeft,
  Package,
  Truck,
  Shield,
  Tag,
} from "lucide-react";

const FREE_SHIPPING_THRESHOLD = 500;
const PROMO_CODE = "bioring10";

export default function CartPage() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [promoCode, setPromoCode] = useState("");
  const [promoApplied, setPromoApplied] = useState(false);
  const [mounted, setMounted] = useState(false);

  const {
    items: cartItems,
    updateQuantity: storeUpdateQuantity,
    removeItem: storeRemoveItem,
    getSubtotal,
  } = useCartStore();

  useCartAnimations(containerRef);

  useEffect(() => {
    setMounted(true);
  }, []);

  const subtotal = getSubtotal();
  const discount = promoApplied ? subtotal * 0.1 : 0;
  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : 19.99;
  const total = subtotal - discount + shipping;

  const updateQuantity = useCallback(
    (productId: string, newQuantity: number) => {
      if (newQuantity < 1) return;

      const itemEl = document.querySelector(`[data-cart-item="${productId}"]`);
      if (itemEl) {
        animateQuantityChange(itemEl as HTMLElement);
      }

      storeUpdateQuantity(productId, newQuantity);

      const totalEl = document.querySelector(".cart-total-value");
      if (totalEl) {
        animatePriceTicker(totalEl as HTMLElement, total, total);
      }
    },
    [total, storeUpdateQuantity],
  );

  const removeItem = useCallback(
    (productId: string) => {
      const itemEl = document.querySelector(`[data-cart-item="${productId}"]`);
      if (itemEl) {
        animateRemoveCartItem(itemEl as HTMLElement, () => {
          storeRemoveItem(productId);
        });
      } else {
        storeRemoveItem(productId);
      }
    },
    [storeRemoveItem],
  );

  const applyPromo = () => {
    if (promoCode.toLowerCase() === PROMO_CODE) {
      setPromoApplied(true);
      const discountEl = document.querySelector(".discount-row");
      if (discountEl) {
        discountEl.classList.add("animate-in");
      }
    }
  };

  if (!mounted) {
    return (
      <main className="shop-page flex min-h-screen flex-col bg-ring-background">
        <Navbar />
        <div className="bioring-container flex flex-1 flex-col items-center justify-center px-6">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-ring-accent border-t-transparent" />
        </div>
      </main>
    );
  }

  if (cartItems.length === 0) {
    return (
      <main className="shop-page flex min-h-screen flex-col bg-ring-background">
        <Navbar />
        <div className="bioring-container flex flex-1 flex-col items-center justify-center px-6 text-center">
          <div className="mb-8 flex h-32 w-32 items-center justify-center rounded-full border border-ring-accent/15 bg-ring-accent/5">
            <ShoppingBag size={48} className="text-ring-accent/40" />
          </div>
          <h1 className="mb-4 font-serif text-4xl font-medium text-ring-primary">
            Your cart is empty
          </h1>
          <p className="mb-8 max-w-md bioring-body-lg text-shop-body">
            Explore the collection — design a ring online or choose a ready
            style for your atelier visit.
          </p>
          <Link href="/shop">
            <MagneticButton variant="primary" size="lg">
              Browse collection
            </MagneticButton>
          </Link>
        </div>
        <SiteFooter className="bioring-surface-light" />
      </main>
    );
  }

  return (
    <main ref={containerRef} className="shop-page min-h-screen bg-ring-background">
      <Navbar />

      <div className="bioring-container px-6 py-24">
        <div className="mb-6">
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 bioring-label text-ring-accent transition-colors hover:text-ring-primary"
          >
            <ArrowLeft size={16} />
            Continue shopping
          </Link>
        </div>

        <div className="cart-header mb-12">
          <h1 className="mb-4 font-serif text-4xl font-medium text-ring-primary md:text-5xl">
            Your cart
          </h1>
          <p className="bioring-body-lg text-shop-body">
            {cartItems.length} item{cartItems.length !== 1 ? "s" : ""} selected
          </p>
        </div>

        <div className="grid gap-12 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="cart-items-list space-y-6">
              {cartItems.map((item) => (
                <div
                  key={item.product.id}
                  data-cart-item={item.product.id}
                  className="cart-item bioring-luxury-frame overflow-hidden bg-white p-6 transition-shadow hover:shadow-lg"
                >
                  <div className="flex gap-6">
                    <Link
                      href={`/shop/${item.product.id}`}
                      className="relative aspect-square w-28 shrink-0 overflow-hidden rounded-sm bg-ring-primary/5"
                    >
                      <Image
                        src={item.product.image}
                        alt={item.product.name}
                        fill
                        className="object-cover transition-transform duration-300 hover:scale-110"
                      />
                    </Link>

                    <div className="flex flex-1 flex-col justify-between">
                      <div>
                        <span className="bioring-label text-ring-accent/70">
                          {item.product.subtitle}
                        </span>
                        <Link href={`/shop/${item.product.id}`}>
                          <h3 className="mb-1 font-serif text-xl font-medium text-ring-primary transition-colors hover:text-ring-accent">
                            {item.product.name}
                          </h3>
                        </Link>
                        <div className="flex flex-wrap gap-2">
                          {(item.product.features ?? []).slice(0, 2).map((feature) => (
                            <span key={feature} className="bioring-body-sm text-shop-muted">
                              · {feature}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center rounded-sm border border-ring-primary/10 bg-ring-background">
                          <button
                            onClick={() =>
                              updateQuantity(item.product.id, item.quantity - 1)
                            }
                            className="flex h-10 w-10 items-center justify-center text-ring-primary transition-colors hover:text-ring-accent"
                          >
                            <Minus size={16} />
                          </button>
                          <span className="cart-item-quantity w-10 text-center font-medium text-ring-primary">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() =>
                              updateQuantity(item.product.id, item.quantity + 1)
                            }
                            className="flex h-10 w-10 items-center justify-center text-ring-primary transition-colors hover:text-ring-accent"
                          >
                            <Plus size={16} />
                          </button>
                        </div>

                        <div className="text-right">
                          <p className="font-serif text-xl font-medium text-ring-primary">
                            ${(item.product.price * item.quantity).toFixed(2)}
                          </p>
                          {item.quantity > 1 && (
                            <p className="bioring-body-sm text-shop-muted">
                              ${item.product.price} each
                            </p>
                          )}
                        </div>

                        <button
                          onClick={() => removeItem(item.product.id)}
                          className="flex h-10 w-10 items-center justify-center rounded-full text-shop-muted transition-all hover:bg-red-50 hover:text-red-500"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className="cart-summary sticky top-24 bioring-luxury-frame bg-white p-8">
              <h2 className="mb-6 font-serif text-2xl font-medium text-ring-primary">
                Order summary
              </h2>

              <div className="mb-6">
                <label className="mb-2 block bioring-label text-shop-muted">
                  Promo code
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="BIORING10"
                    className="flex-1 rounded-sm border border-ring-primary/10 bg-ring-background px-4 py-3 text-sm text-shop-body transition-colors focus:border-ring-accent focus:outline-none"
                  />
                  <button
                    onClick={applyPromo}
                    disabled={promoApplied}
                    className="promo-btn-primary rounded-sm px-5 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {promoApplied ? "Applied" : "Apply"}
                  </button>
                </div>
                {promoApplied && (
                  <p className="mt-2 flex items-center gap-1 bioring-body-sm text-ring-accent">
                    <Tag size={14} />
                    10% discount applied
                  </p>
                )}
              </div>

              <div className="space-y-4 border-b border-ring-primary/10 pb-6">
                <div className="flex justify-between text-shop-body">
                  <span>Subtotal</span>
                  <span className="font-medium text-ring-primary">
                    ${subtotal.toFixed(2)}
                  </span>
                </div>

                {promoApplied && (
                  <div className="discount-row flex justify-between text-ring-accent">
                    <span>Discount (10%)</span>
                    <span className="font-medium">-${discount.toFixed(2)}</span>
                  </div>
                )}

                <div className="flex justify-between text-shop-body">
                  <span>Shipping</span>
                  <span className="font-medium text-ring-primary">
                    {shipping === 0 ? (
                      <span className="text-ring-accent">Free</span>
                    ) : (
                      `$${shipping.toFixed(2)}`
                    )}
                  </span>
                </div>

                {subtotal < FREE_SHIPPING_THRESHOLD && (
                  <p className="bioring-body-sm text-ring-accent">
                    Add ${(FREE_SHIPPING_THRESHOLD - subtotal).toFixed(2)} more for
                    free insured shipping
                  </p>
                )}
              </div>

              <div className="mb-8 flex items-baseline justify-between pt-6">
                <span className="text-lg font-medium text-ring-primary">Total</span>
                <span className="cart-total-value font-serif text-3xl font-medium text-ring-primary">
                  ${total.toFixed(2)}
                </span>
              </div>

              <MagneticButton
                variant="primary"
                size="lg"
                className="w-full"
                onClick={() => router.push("/checkout")}
              >
                Proceed to checkout
              </MagneticButton>

              <div className="mt-8 space-y-3 bioring-body-sm text-shop-muted">
                <div className="flex items-center gap-3">
                  <Truck size={18} className="text-ring-accent" />
                  <span>Insured shipping on orders over ${FREE_SHIPPING_THRESHOLD}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Shield size={18} className="text-ring-accent" />
                  <span>Secure checkout with SSL encryption</span>
                </div>
                <div className="flex items-center gap-3">
                  <Package size={18} className="text-ring-accent" />
                  <span>30-day returns on unworn pieces</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <SiteFooter className="bioring-surface-light" />
    </main>
  );
}
