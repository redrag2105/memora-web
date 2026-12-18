import type { CartCheckoutQuote } from "@/lib/catalog/cart-checkout-quote";
import { formatVND } from "@/lib/formatters";
import { customerUi } from "@/lib/ui/memora-tw";
import { ChevronDown } from "lucide-react";

const labels = {
  RING_BLANK: "Base ring",
  GEMSTONE: "Gemstone",
  RESIZE: "Size adjustment",
  PERSONALIZATION: "Personalization",
  MAINTENANCE_PLAN: "Care plan",
};

export function CartCheckoutQuotePreview({ quote, items, initialCheckout = false }: {
  quote: CartCheckoutQuote;
  items: { draftId: string; templateName: string; targetSize: number }[];
  initialCheckout?: boolean;
}) {
  const rings = quote.rings.map((ring) => {
    const index = items.findIndex(({ draftId }) => draftId === ring.draftId);
    return { ...ring, item: items[index], index };
  });
  if (rings.some(({ item }) => !item)) return null;

  return <details className="group/price">
    <summary className={`${customerUi.disclosure} flex list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden`}>
      Price breakdown <ChevronDown size={16} aria-hidden className="group-open/price:rotate-180 motion-safe:transition-transform" />
    </summary>
    <div className="mt-4 grid gap-4 text-sm">
      {rings.map(({ draftId, item, index, lines }) => item && <div key={draftId} className="grid min-w-0 gap-2 border-b border-ring-primary/10 pb-4">
        <h3 className="font-semibold wrap-anywhere">Ring {index + 1} · {item.templateName} · Size {item.targetSize}</h3>
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-2">
          {lines.map(({ componentType, amount }, index) => <div key={`${componentType}:${index}`} className="contents">
            <dt className="text-customer-muted">{labels[componentType]}</dt><dd className="text-right tabular-nums">{amount === 0 ? "Included" : formatVND(amount)}</dd>
          </div>)}
        </dl>
      </div>)}
      <dl className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-2">
        <dt className="text-customer-muted">{initialCheckout ? "Delivery in the current quote" : "Delivery within the service area"}</dt>
        <dd className="text-right tabular-nums">{!initialCheckout && quote.deliveryAmount === 0 ? "Included" : formatVND(quote.deliveryAmount)}</dd>
      </dl>
    </div>
  </details>;
}
