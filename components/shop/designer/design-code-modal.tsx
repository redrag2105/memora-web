"use client";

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
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/components/ui/folio-dialogs";
import { PriceAmount } from "@/components/ui/price-amount";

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
  return (
    <OperationalDialog open onOpenChange={(open) => { if (!open) onClose(); }} pending={confirming} size="selection"
      title={action === "cart" ? "Review your cart items" : "Review your order"}
      description={action === "cart" ? "Each configured ring is saved as a separate cart item in this browser."
        : "Check each configured ring before adding your contact details at checkout."}
      actions={<Button type="button" onClick={onConfirm} variant="customer-primary" size="customer-lg"
        pending={confirming} pendingLabel={action === "cart" ? "Adding…" : "Continuing…"}>
        {action === "cart" ? "Add to cart" : "Continue to order"}
      </Button>}>
          <div>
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
                <dd className="min-w-0 text-right">
                  <PriceAmount formatted={priceLabel} variant="deposit" />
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
    </OperationalDialog>
  );
}
