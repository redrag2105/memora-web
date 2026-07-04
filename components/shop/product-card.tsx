"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Product } from "./product-data";
import { WishlistIcon } from "./wishlist-button";
import { QuickAddButton } from "./add-to-cart-button";

type ProductCardProps = {
  product: Product;
  index: number;
};

export function ProductCard({ product, index }: ProductCardProps) {
  const Icon = product.icon;
  const num = String(index + 1).padStart(2, "0");

  return (
    <Link
      href={`/shop/${product.id}`}
      className="product-card group relative block h-full"
      data-flip-id={`product-${product.id}`}
    >
      <article className="ring-editorial-card h-full">
        <div className="ring-card-visual product-image-wrapper">
          <Image
            src={product.image}
            alt={product.name}
            fill
            className="product-image ring-card-img object-cover"
            sizes="(max-width: 768px) 100vw, 50vw"
          />

          <div className="ring-card-scrim" aria-hidden />
          <div className="ring-card-grid-lines" aria-hidden />
          <span className="ring-card-index" aria-hidden>
            {num}
          </span>

          <div className="ring-card-topline">
            {product.badge ? (
              <span className="ring-card-badge">{product.badge}</span>
            ) : (
              <span />
            )}
            <WishlistIcon product={product} className="ring-card-wishlist" />
          </div>

          <div className="ring-card-glass">
            <div className="ring-card-glass-inner">
              <div className="ring-card-meta">
                <div className="ring-card-meta-left">
                  <span className="ring-card-icon-wrap">
                    <Icon size={14} strokeWidth={1.5} />
                  </span>
                  <span className="ring-card-subtitle">{product.subtitle}</span>
                </div>
                <div className="ring-card-price-inline">
                  <span className="ring-card-price-value">${product.price}</span>
                  {product.originalPrice ? (
                    <span className="ring-card-price-was">${product.originalPrice}</span>
                  ) : null}
                </div>
              </div>

              <h3 className="ring-card-title">{product.name}</h3>

              <p className="ring-card-desc product-description">{product.description}</p>

              <div className="ring-card-footer">
                <div className="ring-card-features">
                  {product.features.map((feature) => (
                    <span key={feature} className="ring-card-feature">
                      {feature}
                    </span>
                  ))}
                </div>

                <div className="ring-card-actions">
                  <QuickAddButton
                    product={product}
                    variant="editorial"
                    className="ring-card-quick-add flex-1"
                  />
                  <span className="ring-card-cta" aria-hidden>
                    <ArrowUpRight size={18} strokeWidth={1.5} />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
