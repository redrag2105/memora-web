"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Navbar } from "@/components/ui/navbar";
import { SiteFooter } from "@/components/ui/site-footer";
import { getProductById, products } from "@/components/shop/product-data";
import { useProductDetailAnimations } from "@/components/shop/use-detail-cart-animations";
import { AddToCartButton } from "@/components/shop/add-to-cart-button";
import { WishlistButton } from "@/components/shop/wishlist-button";
import { ShareButton } from "@/components/shop/share-dropdown";
import { Star, Check, Truck, Shield, RotateCcw, ChevronLeft } from "lucide-react";

export default function ProductDetailPage() {
  const params = useParams();
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedImage, setSelectedImage] = useState(0);

  useProductDetailAnimations(containerRef);

  const product = getProductById(params.id as string);

  if (!product) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-ring-background">
        <div className="text-center">
          <h1 className="mb-4 font-serif text-4xl font-medium text-ring-primary">
            Ring not found
          </h1>
          <Link href="/shop" className="text-ring-accent hover:underline">
            ← Back to collection
          </Link>
        </div>
      </main>
    );
  }

  const relatedProducts = products.filter((p) => p.id !== product.id).slice(0, 3);
  const Icon = product.icon;
  const craftMetrics = product.craftMetrics ?? [];

  return (
    <main ref={containerRef} className="shop-page bg-ring-background">
      <Navbar />

      <div className="bioring-container px-6 pt-24">
        <Link
          href="/shop"
          className="detail-fade-up inline-flex items-center gap-2 bioring-label shop-section-label transition-colors hover:text-ring-accent"
        >
          <ChevronLeft size={16} />
          Back to collection
        </Link>
      </div>

      <section className="product-hero-section relative px-6 py-12">
        <div className="bioring-container">
          <div className="grid gap-12 lg:grid-cols-2">
            <div className="space-y-4">
              <div
                className="bioring-luxury-frame relative aspect-square overflow-hidden bg-ring-primary/5"
                style={{ perspective: "1000px" }}
              >
                <Image
                  src={product.gallery?.[selectedImage] || product.image}
                  alt={product.name}
                  fill
                  className="product-hero-image object-cover"
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
                {product.badge && (
                  <span className="absolute top-6 left-6 rounded-full bg-ring-accent px-4 py-2 bioring-label text-ring-secondary">
                    {product.badge}
                  </span>
                )}
              </div>

              <div className="flex gap-3">
                {product.gallery?.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedImage(idx)}
                    className={`gallery-thumb relative aspect-square w-20 overflow-hidden rounded-sm transition-all ${
                      selectedImage === idx
                        ? "ring-2 ring-ring-accent"
                        : "opacity-60 hover:opacity-100"
                    }`}
                  >
                    <Image
                      src={img}
                      alt={`${product.name} ${idx + 1}`}
                      fill
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-center">
              <span className="detail-fade-up bioring-label mb-3 text-ring-accent">
                {product.subtitle}
              </span>

              <h1 className="product-detail-title mb-4 font-serif text-4xl font-medium tracking-[-0.02em] text-ring-primary md:text-5xl">
                {product.name}
              </h1>

              <div className="detail-fade-up mb-6 flex items-center gap-4">
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      size={16}
                      className={
                        i < Math.floor(product.rating || 5)
                          ? "fill-ring-accent text-ring-accent"
                          : "text-ring-primary/20"
                      }
                    />
                  ))}
                </div>
                <span className="bioring-body-sm text-shop-muted">
                  {product.rating} ({product.reviews} reviews)
                </span>
              </div>

              <div className="detail-fade-up mb-6 flex items-baseline gap-4">
                <span className="font-serif text-4xl font-medium text-ring-primary">
                  ${product.price}
                </span>
                {product.originalPrice && (
                  <>
                    <span className="text-xl text-shop-muted line-through">
                      ${product.originalPrice}
                    </span>
                    <span className="promo-tag">
                      Save ${product.originalPrice - product.price}
                    </span>
                  </>
                )}
              </div>

              <p className="detail-fade-up mb-8 bioring-body-lg text-shop-body">
                {product.longDescription || product.description}
              </p>

              <div className="detail-fade-up mb-8 flex flex-wrap gap-2">
                {product.features.map((feature) => (
                  <span
                    key={feature}
                    className="inline-flex items-center gap-2 rounded-full border border-ring-accent/22 bg-ring-accent/12 px-4 py-2 bioring-body-sm text-shop-body"
                  >
                    <Check size={14} className="text-ring-accent" />
                    {feature}
                  </span>
                ))}
              </div>

              {product.id !== "4" && (
                <div className="detail-fade-up mb-4">
                  <Link
                    href={`/shop/${product.id}/studio`}
                    className="inline-flex items-center gap-2 bioring-label text-ring-accent transition-colors hover:text-ring-primary"
                  >
                    Customize in 3D
                    <span aria-hidden>→</span>
                  </Link>
                </div>
              )}

              <div className="mb-8 flex flex-wrap items-center gap-4">
                <AddToCartButton product={product} className="flex-1" />
                <WishlistButton product={product} size="lg" />
                <ShareButton product={product} />
              </div>

              <div className="detail-fade-up mb-6 bioring-body-sm">
                <span className="text-shop-muted">Availability: </span>
                <span className="font-medium text-ring-accent">
                  In stock ({product.stock} available)
                </span>
              </div>

              <div className="detail-fade-up flex flex-wrap gap-6 border-t border-ring-primary/10 pt-6 bioring-body-sm text-shop-muted">
                <span className="flex items-center gap-2">
                  <Truck size={18} className="text-ring-accent" />
                  Insured shipping
                </span>
                <span className="flex items-center gap-2">
                  <Shield size={18} className="text-ring-accent" />
                  Lifetime care
                </span>
                <span className="flex items-center gap-2">
                  <RotateCcw size={18} className="text-ring-accent" />
                  30-day returns
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="specifications-section bioring-surface-dark relative bioring-section-padding px-6">
        <div className="bioring-luxury-grain" aria-hidden />
        <div className="bioring-container">
          <div className="grid gap-16 lg:grid-cols-2">
            <div>
              <h2 className="detail-fade-up mb-8 font-serif text-3xl font-medium text-txt-inverse">
                Specifications
              </h2>
              <div className="space-y-4">
                {product.specifications?.map((spec) => (
                  <div
                    key={spec.label}
                    className="spec-item flex items-center justify-between rounded-sm border border-ring-accent/12 bg-ring-primary/20 p-5"
                  >
                    <span className="bioring-body text-shop-on-dark-muted">{spec.label}</span>
                    <span className="font-medium text-txt-inverse">{spec.value}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="detail-fade-up mb-8 font-serif text-3xl font-medium text-txt-inverse">
                What&apos;s included
              </h2>
              <div className="components-list space-y-3">
                {product.components?.map((component) => (
                  <div
                    key={component}
                    className="component-item flex items-center gap-4 rounded-sm border border-ring-accent/12 bg-ring-primary/20 p-5"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-ring-accent/20 bg-ring-accent/10">
                      <Icon size={18} className="text-ring-accent" />
                    </div>
                    <span className="font-medium text-txt-inverse">{component}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {craftMetrics.length > 0 && (
            <div className="mt-20">
              <h2 className="detail-fade-up mb-8 text-center font-serif text-3xl font-medium text-txt-inverse">
                Craft quality
              </h2>
              <div className="mx-auto max-w-2xl space-y-6">
                {craftMetrics.map((item) => (
                  <div key={item.label} className="detail-fade-up">
                    <div className="mb-2 flex justify-between bioring-body-sm">
                      <span className="text-txt-inverse">{item.label}</span>
                      <span className="text-ring-accent">{item.progress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-ring-accent/10">
                      <div
                        className="growth-progress-bar h-full rounded-full bg-ring-accent"
                        data-progress={item.progress}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="bioring-section-padding px-6">
        <div className="bioring-container">
          <h2 className="detail-fade-up mb-12 text-center font-serif text-3xl font-medium text-ring-primary">
            You may also like
          </h2>
          <div className="grid gap-8 md:grid-cols-3">
            {relatedProducts.map((related) => (
              <Link
                key={related.id}
                href={`/shop/${related.id}`}
                className="related-product-card group"
              >
                <div className="bioring-luxury-frame overflow-hidden bg-white transition-all duration-500 hover:shadow-xl">
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <Image
                      src={related.image}
                      alt={related.name}
                      fill
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      sizes="33vw"
                    />
                  </div>
                  <div className="p-6">
                    <span className="bioring-label text-ring-accent">{related.subtitle}</span>
                    <h3 className="mb-2 font-serif text-xl font-medium text-ring-primary group-hover:text-ring-accent">
                      {related.name}
                    </h3>
                    <span className="font-serif text-2xl font-medium text-ring-primary">
                      ${related.price}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <SiteFooter className="bioring-surface-light" />
    </main>
  );
}
