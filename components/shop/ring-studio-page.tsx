"use client";

import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, Sparkles } from "lucide-react";
import { Navbar } from "@/components/ui/navbar";
import { SiteFooter } from "@/components/ui/site-footer";
import { RingStudioEditor } from "@/components/shop/ring-studio-editor";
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
          <Link
            href="/studio"
            className={cn(tw.label, "text-ring-accent hover:underline")}
          >
            ← Back to Ring Studio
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
            design to customize in 3D.
          </p>
          <Link
            href="/studio"
            className={cn(tw.btnPrimary, "inline-flex px-8 py-3")}
          >
            Browse rings
          </Link>
        </div>
        <SiteFooter className={tw.surfaceLight} />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-ring-background text-ring-primary">
      <Navbar />

      <div className={cn(tw.container, "px-6 pt-24")}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/studio"
            className={cn(
              tw.label,
              "inline-flex items-center gap-2 text-shop-muted transition-colors hover:text-ring-accent",
            )}
          >
            <ChevronLeft size={16} />
            Back to Ring Studio
          </Link>
          <Link
            href="/studio"
            className={cn(
              tw.label,
              "text-shop-muted transition-colors hover:text-ring-accent",
            )}
          >
            Change ring
          </Link>
        </div>
      </div>

      <RingStudioEditor productId={product.id} productName={product.name} />

      <SiteFooter className={tw.surfaceLight} />
    </main>
  );
}

type RingStudioHubProps = {
  products: {
    id: string;
    name: string;
    subtitle: string;
    image: string;
    price: number;
  }[];
};

export function RingStudioHub({ products }: RingStudioHubProps) {
  return (
    <main className="min-h-screen bg-ring-background text-ring-primary">
      <Navbar />

      <section className={cn(tw.sectionPadding, "px-6 pt-24")}>
        <div className={tw.container}>
          <header className="mb-14 text-center md:mb-20">
            <p className={cn(tw.label, "mb-4 text-shop-muted")}>Ring Studio</p>
            <h1 className={cn(tw.sectionTitle, "mb-4 text-ring-primary")}>
              Design in <span className={tw.titleAccent}>3D</span>
            </h1>
            <p className={cn("mx-auto max-w-2xl text-shop-body", tw.bodyLg)}>
              Pick a ring to customize metal, width, finish, and engraving —
              then save your design code for the atelier.
            </p>
            <div className={cn(tw.headLine, "mx-auto mt-6")} />
          </header>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <Link
                key={product.id}
                href={`/studio/${product.id}`}
                className="group overflow-hidden rounded-[1.25rem] border border-ring-accent/16 bg-white transition-all duration-400 hover:border-ring-accent/35 hover:shadow-xl hover:shadow-ring-primary/8"
              >
                <div className="relative aspect-4/3 overflow-hidden bg-ring-background-warm">
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                  <div className="absolute inset-0 bg-linear-to-t from-ring-secondary/50 via-transparent to-transparent opacity-0 transition-opacity duration-400 group-hover:opacity-100" />
                  <span className="absolute right-4 bottom-4 rounded-full bg-ring-accent px-4 py-2 font-sans text-[9px] tracking-[0.28em] text-ring-secondary uppercase opacity-0 transition-all duration-400 group-hover:opacity-100">
                    Open editor
                  </span>
                </div>
                <div className="p-6">
                  <span className={cn(tw.label, "text-ring-accent")}>
                    {product.subtitle}
                  </span>
                  <h2 className="mt-2 font-serif text-xl font-medium text-ring-primary group-hover:text-ring-accent">
                    {product.name}
                  </h2>
                  <p className="mt-2 font-serif text-lg text-shop-body">
                    ${product.price}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-12 text-center">
            <Link
              href="/"
              className={cn(
                tw.label,
                "inline-flex items-center gap-2 text-shop-muted transition-colors hover:text-ring-accent",
              )}
            >
              <ChevronLeft size={16} />
              Back to home
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter className={tw.surfaceLight} />
    </main>
  );
}
