import type { CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import { formatVND } from "@/lib/formatters";

const labels = {
  RING_BLANK: "Base ring",
  GEMSTONE: "Gemstone",
  RESIZE: "Size adjustment",
  PERSONALIZATION: "Personalization",
  MAINTENANCE_PLAN: "Care plan",
};

export function CartCheckoutQuotePreview({ quote, items, expanded = false }: {
  quote: CartCheckoutQuote;
  items: { draftId: string; templateName: string; targetSize: number }[];
  expanded?: boolean;
}) {
  const rings = quote.rings.map((ring) => {
    const index = items.findIndex(({ draftId }) => draftId === ring.draftId);
    return { ...ring, item: items[index], index };
  });
  if (rings.some(({ item }) => !item)) return null;

  return <details open={expanded || undefined} className="rounded-[1.75rem] border border-ring-primary/15 bg-white/60 p-5 sm:p-6">
    <summary className="cursor-pointer font-medium text-ring-primary outline-offset-4 focus-visible:outline-2">
      <span className="ml-2">Review price breakdown</span>
    </summary>
    <div className="mt-4 grid gap-4 text-sm">
      {rings.map(({ draftId, item, index, lines }) => item && <div key={draftId} className="grid min-w-0 gap-2 border-b border-ring-primary/10 pb-4">
        <h3 className="font-semibold wrap-anywhere">Ring {index + 1} · {item.templateName} · Size {item.targetSize}</h3>
        <dl className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-2">
          {lines.map(({ componentType, amount }, index) => <div key={`${componentType}:${index}`} className="contents">
            <dt className="text-shop-muted">{labels[componentType]}</dt><dd className="text-right tabular-nums">{formatVND(amount)}</dd>
          </div>)}
        </dl>
      </div>)}
      <dl className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-2">
        <dt className="text-shop-muted">Delivery within the service area</dt>
        <dd className="text-right tabular-nums">{formatVND(quote.deliveryAmount)}</dd>
        <dt className="font-semibold">{quote.autoFinalQuoteEligible ? "Current checkout total" : "Estimated total"}</dt>
        <dd className="text-right font-semibold tabular-nums">{formatVND(quote.finalTotal)}</dd>
      </dl>
    </div>
  </details>;
}
