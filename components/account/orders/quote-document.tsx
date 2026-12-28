import type { z } from "zod";
import type { accountFinalQuoteDetailSchema, finalQuoteReviewSchema } from "@/lib/account-final-confirmation";
import { quoteGemstoneDetails } from "@/lib/account-order-quote";
import { label } from "./account-order-records";
import { orderMoney } from "./order-detail-layout";
import styles from "./order-folio.module.css";

type QuoteDetail = z.output<typeof accountFinalQuoteDetailSchema>;
const personalizationLabels = { NONE: "No personalization", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" } as const;

export function QuoteBreakdown({ detail }: { detail: QuoteDetail }) {
  const { quote, lines } = detail;
  const money = (amount: number) => orderMoney(amount, quote.currency);
  const matchesTotal = lines.length > 0 && lines.reduce((amount, line) => amount + line.lineAmount, 0) === quote.totalAmount;
  const unitemized = matchesTotal ? [] : [
    { label: "Subtotal", amount: quote.subtotalAmount },
    ...(quote.deliveryAmount === 0 ? [] : [{ label: "Delivery", amount: quote.deliveryAmount }]),
    ...(quote.adjustmentAmount === 0 ? [] : [{ label: "Adjustment", amount: quote.adjustmentAmount }]),
  ];

  return (
    <div className={styles.quoteLayout}>
      {lines.length === 0 ? <p className="mt-2">This quote has no itemized charges.</p> : (
        <ul className={styles.quoteLines} aria-label="Itemized charges">
          {lines.map((line, index) => (
            <li key={index}>
              <div className="min-w-0 wrap-anywhere">
                {line.ringNumber && <span className="block text-sm font-semibold text-customer-muted">Ring {line.ringNumber}</span>}
                <p className="font-semibold">{line.maintenancePlan ? label(line.maintenancePlan.planCode) : line.gemstone?.optionName || line.description?.trim() || label(line.componentType)}</p>
                {line.gemstone && <span className="block text-sm text-customer-muted">{quoteGemstoneDetails(line.gemstone)}</span>}
                {(line.quantity !== 1 || line.unitAmount !== line.lineAmount) &&
                  <span className="block text-sm text-customer-muted">{line.quantity} × {money(line.unitAmount)}</span>}
                {line.maintenancePlan && (
                  <dl className="mt-2 grid gap-1 text-ring-primary/80">
                    <div><dt className="inline font-medium">Policy version </dt><dd className="inline">{line.maintenancePlan.policyVersion}</dd></div>
                    {line.maintenancePlan.coveredServices.length > 0 && <div><dt className="inline font-medium">Covered services </dt>
                      <dd className="inline">{line.maintenancePlan.coveredServices.map(label).join(", ")}</dd></div>}
                    {line.maintenancePlan.excludedServices.length > 0 && <div><dt className="inline font-medium">Excluded services </dt>
                      <dd className="inline">{line.maintenancePlan.excludedServices.map(label).join(", ")}</dd></div>}
                    {line.maintenancePlan.maxCompletedBenefits > 0 && <div><dt className="inline font-medium">Maximum completed benefits </dt>
                      <dd className="inline">{line.maintenancePlan.maxCompletedBenefits}</dd></div>}
                    {line.maintenancePlan.periodMonths > 0 && <div><dt className="inline font-medium">Benefit period </dt>
                      <dd className="inline">{line.maintenancePlan.periodMonths} months</dd></div>}
                  </dl>
                )}
              </div>
              <span className="font-semibold tabular-nums">{money(line.lineAmount)}</span>
            </li>
          ))}
        </ul>
      )}
      <dl className={styles.quoteTotals}>
        {[...unitemized, { label: "Quote total", amount: quote.totalAmount }].map((total) => (
          <div key={total.label} className="wrap-anywhere">
            <dt className="font-semibold">{total.label}</dt>
            <dd className="tabular-nums">{money(total.amount)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function ReviewConfiguration({ review }: { review: Pick<z.output<typeof finalQuoteReviewSchema>, "rings" | "fulfillment"> }) {
  return (
    <div className="grid gap-3">
      <ul className={`${styles.quoteConfiguration} grid gap-2 sm:grid-cols-2`}>
        {review.rings.map((ring) => (
          <li key={ring.itemNo} className="min-w-0 wrap-anywhere">
            <p className="font-medium">Ring {ring.itemNo} · {ring.templateName}</p>
            <p>{ring.materialName} · Size {ring.targetSize} · Version {ring.versionNo}</p>
            {ring.personalizationPackage && <p>{personalizationLabels[ring.personalizationPackage]}</p>}
            {ring.memoryEnabled && <p>Memory enabled</p>}
            {ring.gemstones && <ul className="mt-1 grid gap-1">
              {ring.gemstones.map(({ slotNumber, name }) => <li key={slotNumber}>Slot {slotNumber} · {name}</li>)}
            </ul>}
          </li>
        ))}
      </ul>
      <p className="wrap-anywhere">{review.fulfillment.mode === "PICKUP" ? "Store pickup" : `Deliver to ${review.fulfillment.address.join(", ")}`}</p>
    </div>
  );
}
