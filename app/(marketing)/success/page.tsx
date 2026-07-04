"use client";

import { useRef, useMemo, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { Navbar } from "@/components/ui/navbar";
import { SiteFooter } from "@/components/ui/site-footer";
import { products } from "@/components/shop/product-data";
import { useSearchParams } from "next/navigation";
import { Truck, Calendar, ArrowRight, Home, ShoppingBag } from "lucide-react";
import {
  AnimatedCheckmark,
  useSuccessAnimations,
  useFloatingParticles,
} from "@/components/success";

function SuccessPageContent() {
  const containerRef = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();

  useSuccessAnimations(containerRef);
  useFloatingParticles(containerRef, 20);

  const orderDetails = useMemo(() => {
    const orderId =
      searchParams.get("orderId") ||
      `BR-${Date.now().toString(36).toUpperCase()}`;
    const deliveryDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    return {
      orderId,
      date: new Date().toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      }),
      deliveryDate: deliveryDate.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      }),
      email: "customer@example.com",
      items: products.slice(0, 2).map((p, i) => ({
        name: p.name,
        quantity: i === 0 ? 1 : 1,
        price: p.price,
        image: p.image,
      })),
      subtotal: products[0].price + products[1].price,
      shipping: 0,
      total: products[0].price + products[1].price,
    };
  }, [searchParams]);

  return (
    <div ref={containerRef} className="relative min-h-screen bg-ring-background">
      <Navbar />

      <div className="absolute inset-0 -z-10">
        <div className="absolute top-0 left-1/4 h-96 w-96 rounded-full bg-ring-accent/10 blur-3xl" />
        <div className="absolute right-1/4 bottom-0 h-96 w-96 rounded-full bg-ring-primary/5 blur-3xl" />
      </div>

      <main className="relative mx-auto flex min-h-screen max-w-6xl flex-col items-center justify-center px-4 py-24">
        <div className="mb-12 text-center">
          <div className="mx-auto mb-8 h-20 w-20">
            <AnimatedCheckmark className="h-full w-full" />
          </div>

          <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-full border border-ring-accent/25 bg-ring-accent/10">
            <span className="font-serif text-2xl tracking-[0.3em] text-ring-accent">BR</span>
          </div>

          <h1
            className="success-heading mb-4 font-serif text-4xl font-medium text-ring-primary md:text-5xl lg:text-6xl"
            style={{ perspective: "1000px" }}
          >
            Your ring journey begins
          </h1>

          <p className="success-subheading mx-auto max-w-xl bioring-body-lg text-ring-primary/60 md:text-xl">
            Thank you for your order. Your piece enters atelier production — we
            will notify you when it ships with your memory card.
          </p>
        </div>

        <div className="order-card bioring-luxury-frame w-full max-w-2xl bg-white/90 p-8 backdrop-blur-sm">
          <div className="order-detail-item mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-ring-primary/10 pb-6">
            <div>
              <p className="bioring-label text-ring-primary/45">Order number</p>
              <p className="font-mono text-lg font-medium text-ring-primary">
                {orderDetails.orderId}
              </p>
            </div>
            <div className="text-right">
              <p className="bioring-label text-ring-primary/45">Order date</p>
              <p className="text-ring-primary">{orderDetails.date}</p>
            </div>
          </div>

          <div className="order-detail-item mb-6 flex items-center gap-4 rounded-sm border border-ring-accent/15 bg-ring-accent/8 p-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-ring-accent/15">
              <Truck className="h-6 w-6 text-ring-accent" />
            </div>
            <div>
              <p className="font-medium text-ring-primary">Estimated delivery</p>
              <p className="bioring-body-sm text-ring-primary/60">
                {orderDetails.deliveryDate}
              </p>
            </div>
          </div>

          <div className="order-detail-item mb-6 space-y-4">
            <h3 className="font-medium text-ring-primary">Order items</h3>
            {orderDetails.items.map((item, idx) => (
              <div key={idx} className="order-detail-item flex items-center gap-4">
                <div className="relative h-16 w-16 overflow-hidden rounded-sm bg-ring-primary/5">
                  <Image src={item.image} alt={item.name} fill className="object-cover" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-ring-primary">{item.name}</p>
                  <p className="bioring-body-sm text-ring-primary/50">Qty: {item.quantity}</p>
                </div>
                <p className="font-medium text-ring-primary">
                  ${(item.price * item.quantity).toFixed(2)}
                </p>
              </div>
            ))}
          </div>

          <div className="order-detail-item space-y-2 border-t border-ring-primary/10 pt-4">
            <div className="flex justify-between bioring-body-sm text-ring-primary/60">
              <span>Subtotal</span>
              <span>${orderDetails.subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between bioring-body-sm text-ring-primary/60">
              <span>Shipping</span>
              <span className="text-ring-accent">Free</span>
            </div>
            <div className="flex justify-between border-t border-ring-primary/10 pt-2 text-lg font-medium text-ring-primary">
              <span>Total</span>
              <span>${orderDetails.total.toFixed(2)}</span>
            </div>
          </div>

          <div className="order-detail-item mt-6 flex items-center gap-3 rounded-sm bg-ring-background p-4 bioring-body-sm text-ring-primary/60">
            <Calendar className="h-5 w-5 shrink-0 text-ring-primary/35" />
            <p>
              Confirmation sent to{" "}
              <span className="font-medium text-ring-primary">{orderDetails.email}</span>
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 sm:flex-row">
          <Link href="/shop" className="success-cta promo-btn-primary inline-flex items-center gap-2 px-8 py-4">
            <ShoppingBag className="h-5 w-5" />
            Continue shopping
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/"
            className="success-cta promo-btn-outline inline-flex items-center gap-2 px-8 py-4"
          >
            <Home className="h-5 w-5" />
            Return home
          </Link>
        </div>

        <p className="success-cta mt-12 bioring-body-sm text-ring-primary/50">
          Questions?{" "}
          <Link href="/experts" className="text-ring-accent hover:underline">
            Speak with a consultant
          </Link>
        </p>
      </main>

      <SiteFooter className="bioring-surface-light" />
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-ring-background">
          <div className="text-center">
            <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-ring-primary/10 border-t-ring-accent" />
            <p className="text-ring-primary/50">Loading...</p>
          </div>
        </div>
      }
    >
      <SuccessPageContent />
    </Suspense>
  );
}
