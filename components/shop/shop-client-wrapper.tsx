"use client";

import { useRef } from "react";
import { ShopHero, ShopCTA, useShopAnimations } from "@/components/shop";

interface ShopClientWrapperProps {
  children: React.ReactNode;
}

export function ShopClientWrapper({ children }: ShopClientWrapperProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Initialize all GSAP animations with proper cleanup
  useShopAnimations(containerRef);

  return (
    <div ref={containerRef} className="bg-paper flex flex-col min-h-screen relative overflow-hidden">
      <ShopHero />
      {children}
      <ShopCTA />

      <footer className="bg-paper py-12 text-center text-sm font-medium text-ink-light/50">
        <p>© 2026 OrchidPal IoT. Designed for Life.</p>
      </footer>
    </div>
  );
}
