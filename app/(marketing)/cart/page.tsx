"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Pencil, ShoppingBag, Trash2 } from "lucide-react";
import { AccountFooter } from "@/components/account/account-footer";
import { PrototypeLoginDialog } from "@/components/shop/designer/prototype-login-dialog";
import { Navbar } from "@/components/ui/navbar";
import {
  buildStudioGemstoneOptions,
  buildStudioMaterialOptions,
  estimateCatalogDesignPrice,
  gemstoneLabel,
  materialLabel,
} from "@/lib/catalog/studio-options";
import { formatVND } from "@/lib/formatters";
import {
  loadPrototypeSavedCart,
  PROTOTYPE_CART_UPDATED_EVENT,
  removePrototypeCartItem,
  type PrototypeSavedCartItem,
} from "@/lib/prototype/cart";
import { getPrototypeProduct } from "@/lib/prototype/catalog";
import { getPrototypeCustomerSession } from "@/lib/prototype/auth";
import {
  savePrototypeOrderSelection,
  type PrototypeDesignDraft,
} from "@/lib/prototype/design-draft";
import { createPrototypeOrderId } from "@/lib/prototype/orders";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

export default function CartPage() {
  const router = useRouter();
  const [items, setItems] = useState<PrototypeSavedCartItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loginOpen, setLoginOpen] = useState(false);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      const nextItems = loadPrototypeSavedCart();
      setItems(nextItems);
      setSelectedIds((current) =>
        current.filter((id) => nextItems.some((item) => item.id === id)),
      );
    };
    queueMicrotask(refresh);
    window.addEventListener(PROTOTYPE_CART_UPDATED_EVENT, refresh);
    return () =>
      window.removeEventListener(PROTOTYPE_CART_UPDATED_EVENT, refresh);
  }, []);

  const total = useMemo(
    () =>
      items
        .filter((item) => selectedIds.includes(item.id))
        .reduce((sum, item) => {
          const product = getPrototypeProduct(item.productId);
          if (!product) return sum;
          return (
            sum +
            estimateCatalogDesignPrice(
              product.basePrice,
              item.design,
              buildStudioMaterialOptions(product.availableMaterials),
              buildStudioGemstoneOptions(product.availableGemstones),
              product.baseMaterialId,
            )
          );
        }, 0),
    [items, selectedIds],
  );

  const toggleSelection = (itemId: string) => {
    setSelectedIds((current) => {
      if (current.includes(itemId)) {
        return current.filter((id) => id !== itemId);
      }
      if (current.length >= 2) return current;
      return [...current, itemId];
    });
  };

  const buildOrderSelection = (): {
    orderId: string;
    selection: PrototypeDesignDraft;
  } | null => {
    const selected = selectedIds
      .map((id) => items.find((item) => item.id === id))
      .filter((item): item is PrototypeSavedCartItem => Boolean(item));
    if (!selected.length || selected.length > 2) return null;
    const orderId = pendingOrderId ?? createPrototypeOrderId();
    const selection: PrototypeDesignDraft = {
      id: `draft-${orderId.replace(/^order-/, "")}`,
      version: 2,
      sourcePlan: null,
      updatedAt: new Date().toISOString(),
      items: selected.map((item, index) => ({
        id: `ring-${index + 1}`,
        name: getPrototypeProduct(item.productId)?.name ?? `Ring ${index + 1}`,
        design: {
          ...item.design,
          transform: { ...item.design.transform },
        },
      })),
    };
    setPendingOrderId(orderId);
    savePrototypeOrderSelection(orderId, selection);
    return { orderId, selection };
  };

  const goToOrder = () => {
    const order = buildOrderSelection();
    if (!order) return;
    if (getPrototypeCustomerSession()) {
      router.push(`/orders/${encodeURIComponent(order.orderId)}`);
    } else {
      setLoginOpen(true);
    }
  };

  return (
    <main id="top" className="min-h-screen bg-[#f8f4ed] text-ring-primary">
      <Navbar />
      <section className="border-b border-ring-primary/8 px-5 pt-32 pb-10 sm:px-8 sm:pt-40 sm:pb-14">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className={cn(tw.label, "text-ring-accent")}>Saved locally</p>
            <h1 className="mt-3 font-serif text-5xl leading-none sm:text-7xl">
              Your cart
            </h1>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-shop-muted sm:text-right">
            {items.length
              ? `${items.length} ${items.length === 1 ? "ring" : "rings"} saved in this browser.`
              : "Your designed rings will appear here."}
          </p>
        </div>
      </section>

      <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_21rem] lg:py-14">
        <section aria-label="Cart items" className="space-y-4">
          {items.length ? (
            items.map((item, index) => (
              <CartItemCard
                key={item.id}
                item={item}
                index={index}
                selected={selectedIds.includes(item.id)}
                selectionDisabled={
                  selectedIds.length >= 2 && !selectedIds.includes(item.id)
                }
                onToggle={() => toggleSelection(item.id)}
                onRemove={() => removePrototypeCartItem(item.id)}
              />
            ))
          ) : (
            <div className="rounded-[1.75rem] border border-dashed border-ring-primary/18 bg-white/52 px-6 py-16 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-ring-accent/12">
                <ShoppingBag size={22} />
              </span>
              <h2 className="mt-5 font-serif text-3xl">Your cart is empty</h2>
              <p className="mt-2 text-sm text-shop-muted">
                Design a ring and save it to see its exact configuration here.
              </p>
              <Link
                href="/collection"
                className={cn(
                  tw.btnPrimary,
                  "mt-7 inline-flex items-center gap-2 px-7 py-3.5",
                )}
              >
                Browse collections <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </section>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-[1.75rem] border border-ring-primary/10 bg-ring-primary p-6 text-white shadow-[0_24px_70px_rgba(10,21,25,0.14)]">
            <p className={cn(tw.label, "text-ring-accent-soft")}>Summary</p>
            <div className="mt-6 flex items-center justify-between border-b border-white/10 pb-4 text-sm">
              <span className="text-white/55">Ring items</span>
              <span>{selectedIds.length} / 2 selected</span>
            </div>
            <div className="flex items-end justify-between gap-4 py-5">
              <span className="text-sm text-white/55">Estimated total</span>
              <span className="font-serif text-2xl text-ring-accent-soft">
                {formatVND(total)}
              </span>
            </div>
            <button
              type="button"
              onClick={goToOrder}
              disabled={!selectedIds.length}
              className={cn(
                tw.btnPrimary,
                "inline-flex w-full items-center justify-center gap-2 px-6 py-3.5 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:translate-y-0",
              )}
            >
              Go to Order <ArrowRight size={14} />
            </button>
            <p className="mt-3 text-center text-[11px] text-white/45">
              Select one or two rings to create an Order.
            </p>
          </div>
        </aside>
      </div>
      <AccountFooter />
      {loginOpen ? (
        <PrototypeLoginDialog
          onClose={() => setLoginOpen(false)}
          onSuccess={() => {
            setLoginOpen(false);
            const order = buildOrderSelection();
            if (order) {
              router.push(`/orders/${encodeURIComponent(order.orderId)}`);
            }
          }}
        />
      ) : null}
    </main>
  );
}

function CartItemCard({
  item,
  index,
  selected,
  selectionDisabled,
  onToggle,
  onRemove,
}: {
  item: PrototypeSavedCartItem;
  index: number;
  selected: boolean;
  selectionDisabled: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const product = getPrototypeProduct(item.productId);
  if (!product) return null;
  const materials = buildStudioMaterialOptions(product.availableMaterials);
  const gemstones = buildStudioGemstoneOptions(product.availableGemstones);
  const price = estimateCatalogDesignPrice(
    product.basePrice,
    item.design,
    materials,
    gemstones,
    product.baseMaterialId,
  );

  return (
    <article
      className={cn(
        "group overflow-hidden rounded-[1.75rem] border bg-white/72 shadow-[0_16px_50px_rgba(10,21,25,0.055)] transition-all hover:shadow-[0_22px_60px_rgba(10,21,25,0.09)]",
        selected
          ? "border-ring-accent ring-2 ring-ring-accent/12"
          : "border-ring-primary/9",
        selectionDisabled && "opacity-55",
      )}
    >
      <div className="grid sm:grid-cols-[11.5rem_1fr]">
        <div className="relative min-h-48 overflow-hidden bg-[#e9e1d5] sm:min-h-full">
          <Image
            src={product.thumbnailUrl}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, 184px"
            className="object-cover transition-transform duration-700 group-hover:scale-[1.035]"
          />
          <span className="absolute top-4 left-4 rounded-full border border-white/25 bg-ring-secondary/72 px-3 py-1 font-sans text-[8px] tracking-[0.2em] text-white uppercase backdrop-blur-md">
            Ring {index + 1}
          </span>
          <button
            type="button"
            onClick={onToggle}
            disabled={selectionDisabled}
            aria-label={
              selected ? "Remove ring from Order" : "Add ring to Order"
            }
            className={cn(
              "absolute top-4 right-4 grid size-9 cursor-pointer place-items-center rounded-full border backdrop-blur-md transition-all disabled:cursor-not-allowed",
              selected
                ? "border-ring-accent bg-ring-accent text-ring-secondary"
                : "border-white/35 bg-ring-secondary/55 text-white hover:border-ring-accent",
            )}
          >
            {selected ? (
              <Check size={15} />
            ) : (
              <span className="size-2 rounded-full border border-current" />
            )}
          </button>
        </div>
        <div className="flex flex-col p-5 sm:p-6">
          <div className="flex items-start justify-between gap-5">
            <div>
              <p className={cn(tw.label, "text-ring-accent")}>
                {item.design.package === "soundwave"
                  ? "SoundWave"
                  : "FingerPrint"}
              </p>
              <h2 className="mt-2 font-serif text-3xl">{product.name}</h2>
            </div>
            <p className="shrink-0 font-serif text-xl">{formatVND(price)}</p>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-ring-primary/8 py-4 text-sm">
            <Detail
              label="Material"
              value={materialLabel(item.design, materials)}
            />
            <Detail
              label="Gemstone"
              value={gemstoneLabel(item.design, gemstones)}
            />
            <Detail label="Ring size" value={`Size ${item.design.size}`} />
            <Detail
              label="Package"
              value={
                item.design.package === "soundwave"
                  ? "SoundWave"
                  : "FingerPrint"
              }
            />
            <Detail
              label="Added"
              value={new Intl.DateTimeFormat("en", {
                month: "short",
                day: "numeric",
              }).format(new Date(item.addedAt))}
            />
          </dl>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href={`/design/${encodeURIComponent(item.productId)}`}
              className="inline-flex items-center gap-2 rounded-full border border-ring-primary/14 px-4 py-2 font-sans text-[9px] tracking-[0.18em] uppercase transition-colors hover:border-ring-accent"
            >
              <Pencil size={12} /> Edit design
            </Link>
            <button
              type="button"
              onClick={onRemove}
              className="inline-flex cursor-pointer items-center gap-2 px-2 py-2 font-sans text-[9px] tracking-[0.18em] text-ring-primary/45 uppercase transition-colors hover:text-red-700"
            >
              <Trash2 size={12} /> Remove
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] text-shop-muted">{label}</dt>
      <dd className="mt-0.5 truncate text-ring-primary">{value || "—"}</dd>
    </div>
  );
}
