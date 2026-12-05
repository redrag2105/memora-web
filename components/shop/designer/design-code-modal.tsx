"use client";

import { ArrowRight, Check, X } from "lucide-react";
import {
  buildComponentGroups,
  flattenComponents,
  summaryFor,
  type ComponentId,
} from "@/components/shop/atelier/designer-types";
import {
  buildStudioGemstoneOptions,
  buildStudioMaterialOptions,
} from "@/lib/catalog/studio-options";
import { getPrototypeProduct } from "@/lib/prototype/catalog";
import type { PrototypeDesignDraft } from "@/lib/prototype/design-draft";
import { RingBenefitSummary } from "@/components/shop/ring-benefit-summary";
import { tw } from "@/lib/ui/memora-tw";
import { useDialogScrollLock } from "@/lib/ui/use-dialog-scroll-lock";
import { cn } from "@/lib/utils";
import { pressable } from "./constants";

const SUMMARY_IDS: ComponentId[] = ["material", "gemstone", "size", "package"];

type DesignCodeModalProps = {
  action: "cart" | "order";
  draft: PrototypeDesignDraft;
  priceLabel: string;
  confirming: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
};

export function DesignCodeModal({
  action,
  draft,
  priceLabel,
  confirming,
  error,
  onClose,
  onConfirm,
}: DesignCodeModalProps) {
  useDialogScrollLock();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ring-secondary/45 p-2 backdrop-blur-[3px] sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          action === "cart" ? "Review cart items" : "Review Order items"
        }
        className="relative flex h-[calc(100dvh-1rem)] max-h-[46rem] w-full max-w-md flex-col overflow-hidden rounded-[1.5rem] border border-ring-accent/20 bg-ring-background shadow-[0_24px_80px_rgba(10,21,25,0.18)] sm:h-[min(92dvh,46rem)]"
      >
        <div
          className="pointer-events-none absolute inset-0 rounded-[1.5rem] bg-[radial-gradient(ellipse_70%_50%_at_80%_0%,rgba(201,173,122,0.14),transparent_60%)]"
          aria-hidden
        />
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          disabled={confirming}
          className={cn(
            pressable,
            "absolute top-4 right-4 z-10 flex size-8 items-center justify-center rounded-full border border-ring-accent/20 text-shop-muted hover:border-ring-accent/45 hover:text-ring-primary disabled:cursor-not-allowed disabled:opacity-50",
          )}
        >
          <X size={16} />
        </button>

        <div className="relative min-h-0 flex-1 touch-pan-y overflow-y-scroll overscroll-contain p-6 pb-10 [scrollbar-gutter:stable] sm:p-8 sm:pb-10">
          <p className={cn(tw.label, "relative text-ring-accent")}>
            {action === "cart" ? "Review cart items" : "Review Order items"}
          </p>
          <h2 className="relative mt-3 font-serif text-2xl font-medium text-ring-primary md:text-3xl">
            Confirm your <span className={tw.titleAccent}>selection</span>
          </h2>
          <p className="relative mt-3 font-sans text-sm leading-relaxed font-light text-shop-body">
            {action === "cart"
              ? "Each configured ring below will be saved in this browser as a separate cart item. No account is required."
              : "Check every configured ring before continuing. Add your name, phone number, and email at checkout."}
          </p>

          <div className="relative mt-6">
            <p className={cn(tw.label, "text-ring-accent")}>Your selection</p>
            <p className="mt-2 font-serif text-lg text-ring-primary">
              {draft.items.length === 2
                ? "Two independently configured cart items"
                : "One configured cart item"}
            </p>
            <dl className="mt-4 space-y-0 divide-y divide-ring-accent/12 border-y border-ring-accent/12">
              {draft.items.map((item, itemIndex) => {
                const product = getPrototypeProduct(item.design.productId);
                const materials = buildStudioMaterialOptions(
                  product?.availableMaterials,
                );
                const gemstones = buildStudioGemstoneOptions(
                  product?.availableGemstones,
                );
                const components = flattenComponents(
                  buildComponentGroups(item.design, {
                    includeGemstone: true,
                  }),
                ).filter((component) => SUMMARY_IDS.includes(component.id));

                return (
                  <div key={item.id} className="py-3">
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="font-sans text-[11px] tracking-[0.18em] text-ring-accent uppercase">
                        Cart item {itemIndex + 1}
                      </dt>
                      <dd className="font-serif text-base text-ring-primary">
                        {product?.name ?? item.name}
                      </dd>
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {components.map((component) => {
                        const value = summaryFor(
                          item.design,
                          component.id,
                          materials,
                          gemstones,
                        );
                        if (!value) return null;
                        return (
                          <div
                            key={component.id}
                            className="flex items-baseline justify-between gap-4 text-sm"
                          >
                            <span className="text-shop-muted">
                              {component.label}
                            </span>
                            <span className="text-right text-ring-primary">
                              {value}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <RingBenefitSummary benefits={item.design} />
                  </div>
                );
              })}
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="shrink-0 font-sans text-[11px] tracking-[0.18em] text-shop-muted uppercase">
                  Estimate
                </dt>
                <dd className="text-right font-sans text-sm text-ring-primary">
                  {priceLabel}
                </dd>
              </div>
            </dl>
          </div>

          {error ? (
            <p
              role="alert"
              className="relative mt-4 font-sans text-sm text-red-700"
            >
              {error}
            </p>
          ) : null}
        </div>

        <div className="relative z-20 shrink-0 border-t border-ring-accent/12 bg-ring-background/94 px-8 py-5 backdrop-blur-xl">
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirming}
            className={cn(
              tw.btnPrimary,
              pressable,
              "inline-flex w-full items-center justify-center gap-2 px-6 py-3.5 disabled:cursor-not-allowed disabled:opacity-60",
            )}
          >
            {action === "cart" ? <Check size={14} /> : <ArrowRight size={14} />}
            {confirming
              ? action === "cart"
                ? "Adding…"
                : "Continuing…"
              : action === "cart"
                ? "Add to cart"
                : "Continue to order"}
          </button>
        </div>
      </div>
    </div>
  );
}
