"use client";

import Image from "next/image";
import {
  ArrowLeft,
  ChevronRight,
  Layers3,
  LayoutGrid,
  ShoppingBag,
  X,
} from "lucide-react";
import { useState } from "react";
import {
  getPrototypeCollection,
  getPrototypeCollectionId,
  getPrototypeProduct,
  listPrototypeProductsByCollection,
  prototypeCollections,
  prototypeProducts,
} from "@/lib/prototype/catalog";
import { prototypeCartItems } from "@/lib/prototype/cart";
import type { CatalogProduct } from "@/types/catalog";
import { cn } from "@/lib/utils";
import { useDialogScrollLock } from "@/lib/ui/use-dialog-scroll-lock";
import { pressable } from "./constants";

type PickerMode = "same-collection" | "cart" | "all" | null;

type AddRingPickerProps = {
  firstProductId: string;
  onClose: () => void;
  onSelectProduct: (productId: string) => void;
};

function ProductChoice({
  product,
  note,
  onSelect,
}: {
  product: CatalogProduct;
  note?: string;
  onSelect: () => void;
}) {
  const collection = getPrototypeCollection(product.id);
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        pressable,
        "group flex w-full items-center gap-4 rounded-2xl border border-ring-primary/9 bg-white/55 p-3 text-left hover:border-ring-accent/55 hover:bg-white/85",
      )}
    >
      <span className="relative h-18 w-22 shrink-0 overflow-hidden rounded-xl bg-ring-background">
        <Image
          src={product.thumbnailUrl}
          alt=""
          fill
          sizes="88px"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[9px] tracking-[0.18em] text-ring-accent uppercase">
          {note ?? collection?.name ?? "Collection"}
        </span>
        <span className="mt-1 block truncate font-serif text-lg text-ring-primary">
          {product.name}
        </span>
        <span className="mt-1 block truncate text-xs text-shop-muted">
          {product.description}
        </span>
      </span>
      <ChevronRight
        size={17}
        className="shrink-0 text-ring-accent transition-transform duration-300 group-hover:translate-x-0.5"
      />
    </button>
  );
}

export function AddRingPicker({
  firstProductId,
  onClose,
  onSelectProduct,
}: AddRingPickerProps) {
  useDialogScrollLock();
  const [mode, setMode] = useState<PickerMode>(null);
  const firstCollection = getPrototypeCollection(firstProductId);
  const firstCollectionId = getPrototypeCollectionId(firstProductId);
  const sameCollectionProducts = firstCollectionId
    ? listPrototypeProductsByCollection(firstCollectionId)
    : [];
  const cartProducts = prototypeCartItems.flatMap((item) => {
    const product = getPrototypeProduct(item.productId);
    return product ? [{ item, product }] : [];
  });

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ring-secondary/48 p-3 backdrop-blur-[5px] sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add a second ring"
        className="relative flex max-h-[min(92dvh,46rem)] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] border border-ring-accent/20 bg-ring-background shadow-[0_28px_90px_rgba(10,21,25,0.2)]"
      >
        <header className="flex shrink-0 items-start justify-between gap-5 border-b border-ring-primary/8 px-6 py-5 sm:px-8 sm:py-6">
          <div className="flex items-start gap-3">
            {mode ? (
              <button
                type="button"
                onClick={() => setMode(null)}
                className={cn(
                  pressable,
                  "mt-0.5 grid size-8 place-items-center rounded-full border border-ring-primary/10 text-shop-muted hover:text-ring-primary",
                )}
                aria-label="Back to add-ring choices"
              >
                <ArrowLeft size={15} />
              </button>
            ) : null}
            <div>
              <p className="text-[9px] tracking-[0.3em] text-ring-accent uppercase">
                Ring Item 2
              </p>
              <h2 className="mt-2 font-serif text-2xl text-ring-primary sm:text-3xl">
                {mode === "same-collection"
                  ? (firstCollection?.name ?? "Same collection")
                  : mode === "cart"
                    ? "Choose from cart"
                    : mode === "all"
                      ? "Browse collections"
                      : "Add your second ring"}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={cn(
              pressable,
              "grid size-9 shrink-0 place-items-center rounded-full border border-ring-primary/10 text-shop-muted hover:border-ring-accent/55 hover:text-ring-primary",
            )}
            aria-label="Close"
          >
            <X size={17} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
          {!mode ? (
            <div className="grid gap-3">
              {[
                {
                  id: "same-collection" as const,
                  Icon: Layers3,
                  title: `Explore ${firstCollection?.name ?? "the same collection"}`,
                  body: "Choose the same ring again or another design with the same collection language.",
                },
                {
                  id: "cart" as const,
                  Icon: ShoppingBag,
                  title: "Choose from cart",
                  body: "Preview a cart selection without adding cart persistence or checkout yet.",
                },
                {
                  id: "all" as const,
                  Icon: LayoutGrid,
                  title: "Browse all collections",
                  body: "Pair Ring Item 1 with any supported design across the catalog.",
                },
              ].map((choice) => {
                const Icon = choice.Icon;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => setMode(choice.id)}
                    className={cn(
                      pressable,
                      "group flex items-center gap-4 rounded-2xl border border-ring-primary/9 bg-white/50 p-5 text-left hover:border-ring-accent/55 hover:bg-white/80",
                    )}
                  >
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-ring-accent/12 text-ring-primary">
                      <Icon size={20} strokeWidth={1.5} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-serif text-xl text-ring-primary">
                        {choice.title}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-shop-muted">
                        {choice.body}
                      </span>
                    </span>
                    <ChevronRight
                      size={18}
                      className="shrink-0 text-ring-accent transition-transform duration-300 group-hover:translate-x-1"
                    />
                  </button>
                );
              })}
            </div>
          ) : null}

          {mode === "same-collection" ? (
            <div className="space-y-3">
              {sameCollectionProducts.map((product) => (
                <ProductChoice
                  key={product.id}
                  product={product}
                  note={
                    product.id === firstProductId
                      ? "Same design"
                      : firstCollection?.name
                  }
                  onSelect={() => onSelectProduct(product.id)}
                />
              ))}
            </div>
          ) : null}

          {mode === "cart" ? (
            <div>
              <div className="mb-4 rounded-xl border border-ring-accent/16 bg-ring-accent/8 px-4 py-3 text-xs leading-relaxed text-shop-muted">
                Prototype cart preview—selecting an item copies its ring design
                into this Studio session and does not remove it from the cart.
              </div>
              <div className="space-y-3">
                {cartProducts.map(({ item, product }) => (
                  <ProductChoice
                    key={item.id}
                    product={product}
                    note={item.note}
                    onSelect={() => onSelectProduct(product.id)}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {mode === "all" ? (
            <div className="space-y-7">
              {prototypeCollections.map((collection) => {
                const products = prototypeProducts.filter(
                  (product) =>
                    getPrototypeCollectionId(product.id) === collection.id,
                );
                return (
                  <section key={collection.id}>
                    <div className="mb-3">
                      <h3 className="font-serif text-xl text-ring-primary">
                        {collection.name}
                      </h3>
                      <p className="mt-1 text-xs text-shop-muted">
                        {collection.description}
                      </p>
                    </div>
                    <div className="space-y-3">
                      {products.map((product) => (
                        <ProductChoice
                          key={product.id}
                          product={product}
                          onSelect={() => onSelectProduct(product.id)}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
