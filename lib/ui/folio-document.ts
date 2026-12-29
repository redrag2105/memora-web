import { checkoutPreviewDepositRate, previewDeliveryLabel, type CheckoutPreviewPricing } from "../catalog/checkout-preview-pricing.ts";

/** Presentation data supplied by the owning checkout or authorized order view. */
export type FolioLine = { id: string; label: string; amount: number | null; unavailableLabel?: string; zeroLabel?: string };
type OrderIdentity = { orderReference: string };
type Estimate = { estimatedTotal: number | null; saved?: boolean; lines?: readonly FolioLine[] };
type Quote = {
  lines: readonly FolioLine[];
  reviewedTotal: number;
  provisional?: boolean;
  depositEstimate: { amount: number; remaining: number } | null;
};

export type FolioDocument =
  | { kind: "cart-estimate"; merchandise: number | null; preview?: CheckoutPreviewPricing }
  | ({ kind: "checkout-estimate" } & Estimate)
  | { kind: "checkout-preview"; pricing: CheckoutPreviewPricing; pickup: boolean }
  | ({ kind: "reviewed-quote" } & Quote)
  | ({ kind: "placed-order"; productTotal: number | null; pickup: boolean; estimatedDeliveryFee?: number; amountDue: number | null } & OrderIdentity)
  | ({ kind: "payment-confirmation"; confirmedAmount: number; verifiedRemaining: number | null } & OrderIdentity)
  | ({ kind: "issued-receipt"; receiptReference: string; receivedAmount: number; issuedAt?: string } & OrderIdentity)
  | ({ kind: "issued-invoice"; invoiceReference: string; lines: readonly FolioLine[]; invoiceTotal: number;
      paidAmount: number; remainingAmount: number } & OrderIdentity);

type TotalLine = FolioLine & { emphasis?: boolean; priceStyle?: "deposit" | "discount" | "total" };

export function folioDocumentRows(document: FolioDocument): readonly TotalLine[] {
  const depositPercent = checkoutPreviewDepositRate * 100;
  switch (document.kind) {
    case "cart-estimate": {
      const { merchandise, preview } = document;
      return [
        ...(merchandise !== null ? [{ id: "subtotal", label: "Merchandise subtotal", amount: preview?.merchandiseSubtotal ?? merchandise }] : []),
        ...(preview?.campaignDiscount ? [
          { id: "campaign", label: "Lunar New Year discount", amount: -preview.campaignDiscount, priceStyle: "discount" as const },
        ] : []),
        { id: "total", label: "Estimated merchandise total", amount: merchandise, emphasis: true, priceStyle: "total" },
        ...(preview ? [{ id: "deposit", label: `Estimated first deposit · ${depositPercent}%`, amount: preview.firstDeposit, priceStyle: "deposit" as const }] : []),
      ];
    }
    case "checkout-estimate":
      return [...(document.lines ?? []), { id: "total", label: document.saved ? "Saved estimate" : "Estimated total", amount: document.estimatedTotal, emphasis: true }];
    case "checkout-preview": {
      const { merchandiseSubtotal, campaignDiscount, netMerchandiseTotal, delivery, estimatedOrderTotal, firstDeposit, remainingBalance } = document.pricing;
      return [
        { id: "subtotal", label: "Merchandise subtotal", amount: merchandiseSubtotal },
        ...(campaignDiscount > 0 ? [{ id: "campaign", label: "Lunar New Year discount", amount: -campaignDiscount, priceStyle: "discount" as const }] : []),
        { id: "delivery", label: document.pickup ? "Store pickup" : "Delivery fee",
          amount: delivery.state === "ready" ? delivery.amount : null,
          unavailableLabel: previewDeliveryLabel(delivery), zeroLabel: document.pickup ? undefined : previewDeliveryLabel(delivery) },
        estimatedOrderTotal === null
          ? { id: "net-merchandise", label: "Merchandise estimate (excludes delivery)", amount: netMerchandiseTotal, priceStyle: "total" }
          : { id: "total", label: "Estimated order total", amount: estimatedOrderTotal, priceStyle: "total" },
        { id: "deposit", label: `Estimated deposit due today · ${depositPercent}%`, amount: firstDeposit, emphasis: true, priceStyle: "deposit" },
        ...(remainingBalance === null ? [] : [{ id: "remaining", label: "Estimated remaining balance", amount: remainingBalance }]),
      ];
    }
    case "reviewed-quote":
      return [...document.lines, { id: "total", label: document.provisional ? "Estimated total" : "Reviewed total", amount: document.reviewedTotal, emphasis: !document.depositEstimate, priceStyle: "total" },
        ...(document.depositEstimate ? [
          { id: "deposit", label: "Estimated deposit due today", amount: document.depositEstimate.amount, emphasis: true, priceStyle: "deposit" as const },
          { id: "remaining", label: "Estimated balance", amount: document.depositEstimate.remaining },
        ] : [])];
    case "placed-order": {
      const { productTotal, amountDue, pickup, estimatedDeliveryFee } = document;
      const fee = pickup ? 0 : estimatedDeliveryFee;
      const rows: TotalLine[] = [{ id: "products", label: "Product total", amount: productTotal }];
      if (amountDue === null || productTotal === null) return rows;
      rows.push(
        { id: "due", label: "Deposit due (50%)", amount: amountDue, emphasis: true },
        { id: "delivery", label: pickup ? "Store pickup" : "Estimated delivery · not due today",
          amount: fee ?? null, unavailableLabel: "To be confirmed", zeroLabel: "Free" },
        { id: "remaining", label: fee === undefined ? "Balance before delivery fee" : "Estimated balance after deposit",
          amount: productTotal - amountDue + (fee ?? 0) },
      );
      return rows;
    }
    case "payment-confirmation":
      return [{ id: "paid", label: "Payment confirmed", amount: document.confirmedAmount, emphasis: true },
        ...(document.verifiedRemaining === null ? [] : [
          { id: "remaining", label: "Remaining balance", amount: document.verifiedRemaining },
        ])];
    case "issued-receipt":
      return [{ id: "paid", label: "Amount received", amount: document.receivedAmount, emphasis: true }];
    case "issued-invoice":
      return [...document.lines, { id: "total", label: "Invoice total", amount: document.invoiceTotal, emphasis: true },
        { id: "paid", label: "Paid", amount: document.paidAmount },
        { id: "remaining", label: "Remaining balance", amount: document.remainingAmount }];
  }
}
