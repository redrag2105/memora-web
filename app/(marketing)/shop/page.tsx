"use client";

import { useRef } from "react";
import { Navbar } from "@/components/ui/navbar";
import { SiteFooter } from "@/components/ui/site-footer";
import { MarketingScrollProvider } from "@/components/shared/marketing-scroll-provider";
import {
  ShopHero,
  ProductGrid,
  FeaturesSection,
  TestimonialsSection,
  ShopCTA,
  useShopAnimations,
} from "@/components/shop";

function ShopPageContent() {
  const containerRef = useRef<HTMLDivElement>(null);
  useShopAnimations(containerRef);

  return (
    <main ref={containerRef} className="shop-page bg-ring-background">
      <Navbar />
      <ShopHero />
      <ProductGrid />
      <FeaturesSection />
      <TestimonialsSection />
      <ShopCTA />
      <SiteFooter className="shop-surface-footer" />
    </main>
  );
}

export default function ShopPage() {
  return (
    <MarketingScrollProvider>
      <ShopPageContent />
    </MarketingScrollProvider>
  );
}
