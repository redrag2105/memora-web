"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Navbar } from "@/components/ui/navbar";
import { SiteFooter } from "@/components/ui/site-footer";
import { RingDesigner } from "@/components/shop/ring-designer";
import { getProductById } from "@/components/shop/product-data";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

type RingStudioPageProps = {
  productId: string;
};

export function RingStudioPage({ productId }: RingStudioPageProps) {
  const product = getProductById(productId);

  if (!product) {
    return (
      <main className="flex min-h-screen flex-col bg-ring-background text-ring-primary">
        <Navbar />
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <h1 className="mb-4 font-serif text-4xl font-medium text-ring-primary">
            Ring not found
          </h1>
          <p className={cn("mb-8 max-w-md text-shop-body", tw.bodyLg)}>
            This Studio link is missing a model. Open a piece from the
            collection to begin designing.
          </p>
          <Link
            href="/collection"
            className={cn(tw.btnPrimary, "inline-flex px-8 py-3")}
          >
            Browse collections
          </Link>
        </div>
        <SiteFooter className={tw.surfaceLight} />
      </main>
    );
  }

  if (productId === "4") {
    return (
      <main className="flex min-h-screen flex-col bg-ring-background text-ring-primary">
        <Navbar />
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <Sparkles size={32} className="mb-4 text-ring-accent" />
          <h1 className="mb-3 font-serif text-3xl font-medium text-ring-primary">
            Ring Studio is for bands
          </h1>
          <p className={cn("mb-8 max-w-md text-shop-body", tw.bodyLg)}>
            The Memory Card Edition is a standalone accessory. Choose a ring
            from the collection to design in Studio.
          </p>
          <Link
            href="/collection"
            className={cn(tw.btnPrimary, "inline-flex px-8 py-3")}
          >
            Browse collections
          </Link>
        </div>
        <SiteFooter className={tw.surfaceLight} />
      </main>
    );
  }

  return (
    <RingDesigner
      productId={product.id}
      productName={product.name}
      basePrice={product.price}
    />
  );
}
