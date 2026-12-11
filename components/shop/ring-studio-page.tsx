"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Sparkles } from "lucide-react";
import { SiteFooter } from "@/components/ui/site-footer";
import { RingDesigner } from "@/components/shop/ring-designer";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import type { CatalogGemstone, CatalogMaterial } from "@/types/catalog";

type RingStudioPageProps = {
  productId: string;
  productName?: string;
  basePrice?: number;
  model3dUrl?: string;
  baseMaterialId?: string;
  availableMaterials?: CatalogMaterial[] | null;
  availableGemstones?: CatalogGemstone[] | null;
};

export function RingStudioPage({
  productId,
  productName,
  basePrice,
  model3dUrl,
  baseMaterialId,
  availableMaterials,
  availableGemstones,
}: RingStudioPageProps) {
  if (!productName || basePrice == null) {
    return (
      <main className="flex min-h-screen flex-col bg-ring-background text-ring-primary">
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
            className={buttonVariants({ variant: "customer-primary", size: "customer-lg" })}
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
            className={buttonVariants({ variant: "customer-primary", size: "customer-lg" })}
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
      productId={productId}
      productName={productName}
      basePrice={basePrice}
      model3dUrl={model3dUrl}
      baseMaterialId={baseMaterialId}
      availableMaterials={availableMaterials}
      availableGemstones={availableGemstones}
    />
  );
}
