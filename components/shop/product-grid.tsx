"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { MagneticButton } from "./magnetic-button";
import type { SerializableProduct } from "@/types/product-types";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/all";

interface ProductGridProps {
  products: SerializableProduct[];
}

export function ProductGrid({ products }: ProductGridProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const productCards = gsap.utils.toArray<HTMLElement>(".product-card");
    productCards.forEach((card, index) => {
      const image = card.querySelector(".product-image");
      const content = card.querySelector(".product-content");

      // Staggered fade up for entire card
      gsap.fromTo(
        card,
        { y: 40, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.7,
          ease: "power2.out",
          scrollTrigger: {
            trigger: card,
            start: "top 85%",
            toggleActions: "play none none reverse",
          },
          delay: index * 0.1,
        },
      );

      // Subtle image scale on scroll
      if (image) {
        gsap.fromTo(
          image,
          { scale: 1.05 },
          {
            scale: 1,
            duration: 0.8,
            ease: "power2.out",
            scrollTrigger: {
              trigger: card,
              start: "top 80%",
              toggleActions: "play none none reverse",
            },
          },
        );
      }

      // Content fade in
      if (content) {
        gsap.fromTo(
          content,
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.5,
            ease: "power2.out",
            scrollTrigger: {
              trigger: card,
              start: "top 75%",
              toggleActions: "play none none reverse",
            },
            delay: 0.1,
          },
        );
      }
    });

    ScrollTrigger.refresh();
  }, { dependencies: [products], scope: containerRef });

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <section className="relative px-6 py-26" ref={containerRef}>
      {/* Background */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-1/4 right-0 h-125 w-125 rounded-full bg-orchid-main/3 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-100 w-100 rounded-full bg-clay/5 blur-3xl" />
      </div>

      <div className="container mx-auto max-w-7xl">
        {/* Section Header */}
        <div className="mb-20 text-center">
          <span className="shop-fade-up mb-4 inline-block text-sm font-semibold tracking-widest text-orchid-deep uppercase">
            Cultivation Essentials
          </span>
          <h2 className="section-heading-split mb-6 font-serif text-5xl font-bold text-[#4a795f] md:text-7xl">
            Premium Orchid Kits
          </h2>
          <p className="shop-fade-up mx-auto max-w-2xl text-lg text-ink-light">
            Curated collections designed by master growers. Each kit is
            precision-engineered for optimal orchid health and stunning blooms.
          </p>
        </div>

        {/* Product Grid - 3 columns */}
        <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
          {products.map((product, index) => {
            const description =
              product.description?.trim() ||
              "Bộ kit IoT cao cấp cho orchid: theo dõi thông minh, chăm sóc chính xác mỗi ngày.";

            return (
              <Link
                key={product.id}
                href={`/shop/${product.id}`}
                className="product-card group relative block h-full"
                style={{ willChange: "transform" }}
                data-flip-id={`product-${product.id}`}
              >
                <article className="relative flex h-full flex-col rounded-[2rem] border border-[#e7dece] bg-white/90 p-4 shadow-[0_14px_36px_-30px_rgba(20,40,29,0.45)] transition-all duration-500 group-hover:-translate-y-1 group-hover:shadow-[0_24px_54px_-30px_rgba(20,40,29,0.55)] md:p-5">
                  <div className="relative aspect-16/10 overflow-hidden rounded-[1.5rem]">
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      className="product-image object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                      style={{ willChange: "transform" }}
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-ink/25 via-transparent to-transparent" />

                    <div className="absolute top-4 left-4 rounded-xl border border-white/40 bg-white/90 px-3.5 py-2 backdrop-blur-md">
                      <span className="block text-[10px] font-bold tracking-[0.16em] text-orchid-main uppercase">
                        Price
                      </span>
                      <span className="mt-0.5 block font-serif text-lg font-bold text-ink">
                        {(product.price ?? 0).toLocaleString("vi-VN")}
                      </span>
                    </div>

                    {product.badge && (
                      <span className="absolute right-4 bottom-4 rounded-full bg-orchid-main px-3 py-1.5 text-[10px] font-bold tracking-widest text-paper uppercase shadow-lg">
                        {product.badge}
                      </span>
                    )}
                  </div>

                  <div className="mt-5 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <span className="mb-2 block text-[11px] font-semibold tracking-[0.14em] text-orchid-main uppercase">
                        {product.subtitle || "Premium Collection"}
                      </span>
                      <h3 className="min-h-[4.3rem] max-h-[4.3rem] overflow-hidden wrap-break-word font-serif text-[1.75rem] leading-[1.2] font-bold text-[#1f372c] transition-colors [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] group-hover:text-orchid-deep">
                        {product.name}
                      </h3>
                    </div>

                    <span className="shrink-0 font-serif text-5xl font-black text-[#2d4d3d]/10 italic">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>

                  <p className="product-description mt-3 line-clamp-3 min-h-[4.2rem] text-sm leading-relaxed font-medium text-ink-light/90">
                    {description}
                  </p>

                  <div className="mt-5 flex items-center justify-between border-t border-[#ebe2d3] pt-4">
                    <span className="inline-flex items-center rounded-full bg-[#eef3ed] px-3 py-1 text-[10px] font-bold tracking-[0.12em] text-[#466756] uppercase">
                      Limited Collection
                    </span>

                    <span className="inline-flex items-center rounded-full border border-orchid-main/35 px-4 py-2 text-xs font-bold tracking-[0.08em] text-orchid-deep uppercase transition-colors group-hover:bg-orchid-main/8">
                      Explore Details
                    </span>
                  </div>
                </article>
              </Link>
            );
          })}
        </div>

        {/* View All CTA */}
        <div className="shop-fade-up mt-16 flex justify-center">
          <MagneticButton variant="outline" size="lg" onClick={scrollToTop}>
            View All Products
          </MagneticButton>
        </div>
      </div>
    </section>
  );
}
