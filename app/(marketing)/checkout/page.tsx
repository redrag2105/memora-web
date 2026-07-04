"use client";

import { useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/ui/navbar";
import { SiteFooter } from "@/components/ui/site-footer";
import {
  CheckoutForm,
  OrderSummary,
  useStickyOrderSummary,
} from "@/components/checkout";
import { useCartStore } from "@/lib/stores/cart-store";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export default function CheckoutPage() {
  const router = useRouter();
  const { items, clearCart } = useCartStore();

  const containerRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  useStickyOrderSummary(containerRef, summaryRef);

  const handleComplete = useCallback(() => {
    clearCart();
    router.push("/success");
  }, [clearCart, router]);

  if (items.length === 0) {
    return (
      <div className="shop-page flex min-h-screen flex-col bg-ring-background">
        <Navbar />
        <div className="flex flex-1 items-center justify-center px-4">
          <div className="max-w-md text-center">
            <h1 className="mb-2 font-serif text-2xl font-medium text-ring-primary">
              Your cart is empty
            </h1>
            <p className="mb-6 bioring-body text-shop-body">
              Add a ring to your cart before checking out.
            </p>
            <Link href="/shop" className="promo-btn-primary inline-flex items-center gap-2 px-6 py-3">
              <ArrowLeft className="h-4 w-4" />
              Back to collection
            </Link>
          </div>
        </div>
        <SiteFooter className="bioring-surface-light" />
      </div>
    );
  }

  return (
    <div className="shop-page min-h-screen bg-ring-background">
      <Navbar />

      <header className="border-b border-ring-primary/10 bg-white/80 backdrop-blur-md">
        <div className="bioring-container flex h-16 items-center justify-between px-6">
          <Link
            href="/cart"
            className="flex items-center gap-2 bioring-label shop-section-label transition-colors hover:text-ring-accent"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Back to cart</span>
          </Link>

          <span className="font-serif text-lg font-medium tracking-[0.12em] text-ring-primary">
            Checkout
          </span>

          <div className="flex items-center gap-2 bioring-label shop-section-label">
            <ShieldCheck className="h-4 w-4 text-ring-accent" />
            <span className="hidden sm:inline">Secure</span>
          </div>
        </div>
      </header>

      <main className="bioring-container px-6 py-10 md:py-12">
        <div ref={containerRef} className="lg:grid lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <CheckoutForm onComplete={handleComplete} />
          </div>

          <div className="mt-10 lg:col-span-5 lg:mt-0">
            <OrderSummary ref={summaryRef} className="lg:sticky lg:top-24" />
          </div>
        </div>
      </main>

      <SiteFooter className="bioring-surface-light mt-12" />
    </div>
  );
}
