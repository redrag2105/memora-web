"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useProductDetailAnimations } from "@/components/shop/use-detail-cart-animations";
import { AddToCartButton } from "@/components/shop/add-to-cart-button";
import { WishlistButton } from "@/components/shop/wishlist-button";
import { ShareButton } from "@/components/shop/share-dropdown";
import { SerializableProduct } from "@/types/product-types";
import {
  Star,
  Check,
  Truck,
  Shield,
  RotateCcw,
  ChevronLeft,
  Package,
} from "lucide-react";

// Re-export for use in page.tsx
export type { SerializableProduct } from "@/types/product-types";

interface ProductDetailClientProps {
  product: SerializableProduct;
  relatedProducts: SerializableProduct[];
}

const HARDCODED_OPTIONS = [
  { id: "standard", name: "Standard Edition", price_modifier: 0 },
  { id: "pro", name: "Pro Kit (+ Sensors)", price_modifier: 500000 },
  { id: "master", name: "Master Bundle (Full Setup)", price_modifier: 1200000 },
];

export function ProductDetailClient({
  product,
  relatedProducts,
}: ProductDetailClientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedOption, setSelectedOption] = useState(HARDCODED_OPTIONS[0]);

  // Initialize animations
  useProductDetailAnimations(containerRef);

  // Calculate dynamic price based on option
  const currentPrice = Number(product.price) + selectedOption.price_modifier;
  const currentOriginalPrice = product.originalPrice
    ? Number(product.originalPrice) + selectedOption.price_modifier
    : null;

  // Use Package as default icon
  const Icon = Package;

  return (
    <main ref={containerRef} className="bg-paper">
      {/* Breadcrumb */}
      <div className="container mx-auto max-w-7xl px-6 pt-24">
        <Link
          href="/shop"
          className="detail-fade-up inline-flex items-center gap-2 text-sm font-medium text-ink-light transition-colors hover:text-orchid-main"
        >
          <ChevronLeft size={16} />
          Back to Shop
        </Link>
      </div>

      {/* Product Hero Section */}
      <section className="product-hero-section relative px-6 py-12">
        <div className="container mx-auto max-w-7xl">
          <div className="grid gap-12 lg:grid-cols-2">
            {/* Image Gallery */}
            <div className="space-y-4">
              {/* Main Image */}
              <div
                className="relative aspect-square overflow-hidden rounded-3xl bg-paper-dark"
                style={{ perspective: "1000px" }}
              >
                <Image
                  src={product.gallery?.[selectedImage] || product.image}
                  alt={product.name}
                  fill
                  className="product-hero-image object-cover"
                  priority
                />
                {product.badge && (
                  <span className="absolute top-6 left-6 rounded-full bg-orchid-main px-4 py-2 text-sm font-bold text-paper">
                    {product.badge}
                  </span>
                )}
              </div>

              {/* Thumbnails */}
              <div className="flex gap-3">
                {product.gallery?.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedImage(idx)}
                    className={`gallery-thumb relative aspect-square w-20 overflow-hidden rounded-xl transition-all ${
                      selectedImage === idx
                        ? "ring-2 ring-orchid-main"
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

            {/* Product Info */}
            <div className="flex flex-col justify-center">
              {/* Category */}
              <span className="detail-fade-up mb-3 text-sm font-semibold tracking-widest text-orchid-main uppercase">
                {product.subtitle}
              </span>

              {/* Title */}
              <h1 className="product-detail-title mb-4 font-serif text-4xl font-bold text-[#4a795f] md:text-5xl">
                {product.name}
              </h1>

              {/* Rating */}
              <div className="detail-fade-up mb-6 flex items-center gap-4">
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      size={18}
                      className={
                        i < Math.floor(product.rating || 5)
                          ? "fill-clay text-clay"
                          : "text-ink/20"
                      }
                    />
                  ))}
                </div>
                <span className="text-sm text-ink-light">
                  {product.rating} ({product.reviews} reviews)
                </span>
              </div>

              {/* Price */}
              <div className="detail-fade-up mb-6 flex flex-wrap items-baseline gap-4">
                <div className="flex items-baseline gap-2">
                  <span className="font-serif text-4xl font-bold text-orchid-deep">
                    {currentPrice.toLocaleString("vi-VN")}
                  </span>
                  <span className="text-lg font-semibold text-orchid-main">
                    VNĐ
                  </span>
                </div>
                {currentOriginalPrice && (
                  <span className="text-xl text-ink-light/60 line-through">
                    {currentOriginalPrice.toLocaleString("vi-VN")} VNĐ
                  </span>
                )}
                {currentOriginalPrice && (
                  <span className="rounded-full bg-red-100 px-3 py-1 text-sm font-semibold text-red-600">
                    Save{" "}
                    {(currentOriginalPrice - currentPrice).toLocaleString(
                      "vi-VN",
                    )}{" "}
                    VNĐ
                  </span>
                )}
              </div>

              {/* Description */}
              <p className="detail-fade-up mb-8 text-lg leading-relaxed text-ink-light">
                {product.longDescription || product.description}
              </p>

              {/* Hardcoded Options Selection */}
              <div className="detail-fade-up mb-8 space-y-4">
                <label className="text-sm font-bold tracking-widest text-ink/40 uppercase">
                  Select Edition
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {HARDCODED_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      onClick={() => setSelectedOption(option)}
                      className={`relative flex flex-col items-start rounded-2xl border-2 p-4 text-left transition-all ${
                        selectedOption.id === option.id
                          ? "border-orchid-main bg-orchid-main/5 shadow-md shadow-orchid-main/10"
                          : "border-ink/5 bg-white hover:border-orchid-main/30"
                      }`}
                    >
                      <span
                        className={`text-sm font-bold ${
                          selectedOption.id === option.id
                            ? "text-orchid-deep"
                            : "text-ink"
                        }`}
                      >
                        {option.name}
                      </span>
                      <span className="mt-1 text-xs text-ink-light/60">
                        {option.price_modifier === 0
                          ? "Base Price"
                          : `+${option.price_modifier.toLocaleString("vi-VN")} VNĐ`}
                      </span>
                      {selectedOption.id === option.id && (
                        <div className="absolute top-3 right-3">
                          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-orchid-main text-white">
                            <Check size={12} />
                          </div>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Features */}
              <div className="detail-fade-up mb-8 flex flex-wrap gap-2">
                {product.features?.map((feature) => (
                  <span
                    key={feature}
                    className="inline-flex items-center gap-2 rounded-full bg-orchid-main/10 px-4 py-2 text-sm font-medium text-orchid-deep"
                  >
                    <Check size={14} />
                    {feature}
                  </span>
                ))}
              </div>

              {/* Quantity & Add to Cart */}
              <div className="mb-8 flex flex-wrap items-center gap-4">
                {/* Add to Cart with Quantity */}
                <AddToCartButton
                  product={{
                    ...product,
                    price: currentPrice,
                    name: `${product.name} (${selectedOption.name})`,
                  }}
                  className="flex-1"
                />

                {/* Wishlist */}
                <WishlistButton product={product} size="lg" />

                {/* Share */}
                <ShareButton product={product} />
              </div>

              {/* Stock Status */}
              <div className="detail-fade-up mb-6 text-sm">
                <span className="text-ink-light">Availability: </span>
                <span className="font-semibold text-green-600">
                  In Stock ({product.stock} available)
                </span>
              </div>

              {/* Trust Badges */}
              <div className="trust-badges flex flex-wrap gap-6 border-t border-ink/5 pt-6 text-sm text-ink-light">
                <span className="flex items-center gap-2">
                  <Truck size={18} className="text-orchid-main" />
                  Free Shipping
                </span>
                <span className="flex items-center gap-2">
                  <Shield size={18} className="text-orchid-main" />
                  2-Year Warranty
                </span>
                <span className="flex items-center gap-2">
                  <RotateCcw size={18} className="text-orchid-main" />
                  30-Day Returns
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Specifications & Components */}
      <section className="specifications-section bg-paper-dark px-6 py-24">
        <div className="container mx-auto max-w-7xl">
          <div className="grid gap-16 lg:grid-cols-2">
            {/* Specifications */}
            <div>
              <h2 className="detail-fade-up mb-8 font-serif text-3xl font-bold text-[#4a795f]">
                Specifications
              </h2>
              <div className="space-y-4">
                {product.specifications &&
                  Object.entries(product.specifications).map(
                    ([label, value]) => (
                      <div
                        key={label}
                        className="spec-item flex items-center justify-between rounded-2xl bg-white p-5"
                        style={{ willChange: "transform, opacity" }}
                      >
                        <span className="font-medium text-ink-light">
                          {label}
                        </span>
                        <span className="font-semibold text-ink">{value}</span>
                      </div>
                    ),
                  )}
              </div>
            </div>

            {/* What's Included */}
            <div>
              <h2 className="detail-fade-up mb-8 font-serif text-3xl font-bold text-[#4a795f]">
                What&apos;s Included
              </h2>
              <div className="components-list space-y-3">
                {product.components?.map((component, idx) => (
                  <div
                    key={typeof component === "string" ? component : idx}
                    className="component-item flex items-center gap-4 rounded-2xl bg-white p-5"
                    style={{ willChange: "transform, opacity" }}
                  >
                    <div className="bloom-icon flex h-10 w-10 items-center justify-center rounded-full bg-orchid-main/10">
                      <Icon size={20} className="text-orchid-main" />
                    </div>
                    <span className="font-medium text-ink">
                      {typeof component === "string" ? component : component}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Growth Progress Visualization */}
          <div className="mt-20">
            <h2 className="detail-fade-up mb-8 text-center font-serif text-3xl font-bold text-[#4a795f]">
              Expected Growth Progress
            </h2>
            <div className="mx-auto max-w-2xl space-y-6">
              {[
                { label: "Root Development", progress: "95" },
                { label: "Nutrient Absorption", progress: "88" },
                { label: "Bloom Quality", progress: "92" },
                { label: "Plant Health", progress: "97" },
              ].map((item) => (
                <div key={item.label} className="detail-fade-up">
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="font-medium text-ink">{item.label}</span>
                    <span className="text-orchid-main">{item.progress}%</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-ink/10">
                    <div
                      className="growth-progress-bar h-full rounded-full bg-linear-to-r from-orchid-main to-orchid-deep"
                      data-progress={item.progress}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Related Products */}
      <section className="px-6 py-24">
        <div className="container mx-auto max-w-7xl">
          <h2 className="detail-fade-up mb-12 text-center font-serif text-3xl font-bold text-[#4a795f]">
            You May Also Like
          </h2>
          <div className="grid gap-8 md:grid-cols-3">
            {relatedProducts.map((related) => {
              return (
                <Link
                  key={related.id}
                  href={`/shop/${related.id}`}
                  className="related-product-card group"
                >
                  <div className="overflow-hidden rounded-3xl border border-ink/5 bg-white transition-all duration-500 hover:shadow-xl">
                    <div className="relative aspect-4/3 overflow-hidden">
                      <Image
                        src={related.image}
                        alt={related.name}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-6">
                      <span className="text-sm font-medium text-orchid-main">
                        {related.subtitle}
                      </span>
                      <h3 className="mb-2 font-serif text-xl font-bold text-ink group-hover:text-orchid-deep">
                        {related.name}
                      </h3>
                      <div className="flex items-baseline gap-2">
                        <span className="font-serif text-2xl font-bold text-orchid-deep">
                          {Number(related.price).toLocaleString("vi-VN")}
                        </span>
                        <span className="text-sm font-semibold text-orchid-main">
                          VNĐ
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-paper py-12 text-center text-sm font-medium text-ink-light/50">
        <p>© 2026 OrchidPal IoT. Designed for Life.</p>
      </footer>
    </main>
  );
}
