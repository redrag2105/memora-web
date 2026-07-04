"use client";

import { products } from "./product-data";
import { ProductCard } from "./product-card";
import { MagneticButton } from "./magnetic-button";
import { scrollToElement } from "@/components/landing/lenis-scroll-bridge";

export function ProductGrid() {
  const scrollToTop = () => {
    scrollToElement(".shop-hero", 0);
  };

  return (
    <section
      id="shop-collection"
      className="shop-surface-collection relative bioring-section-padding px-6"
    >
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute top-1/4 right-0 h-[420px] w-[420px] rounded-full bg-ring-accent/8 blur-3xl" />
      </div>

      <div className="bioring-container">
        <header className="mb-16 text-center md:mb-24">
          <p className="shop-fade-up bioring-label shop-section-label mb-5">Collection</p>
          <h2 className="section-heading-split bioring-section-title mb-6 text-ring-primary">
            Rings made personal
          </h2>
          <p className="shop-fade-up mx-auto max-w-2xl text-lg leading-relaxed text-shop-body">
            Each design begins in Ring Studio and is completed by hand at the
            atelier — with biometrics engraved in gold and memories secured on
            card.
          </p>
          <div className="promo-head-line mx-auto mt-7" />
        </header>

        <div className="shop-product-mosaic grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6">
          {products.map((product, index) => (
            <ProductCard key={product.id} product={product} index={index} />
          ))}
        </div>

        <div className="shop-fade-up mt-16 flex justify-center md:mt-20">
          <MagneticButton variant="outline" size="lg" onClick={scrollToTop}>
            Back to top
          </MagneticButton>
        </div>
      </div>
    </section>
  );
}
