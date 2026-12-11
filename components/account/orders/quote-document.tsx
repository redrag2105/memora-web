import type { z } from "zod";
import type { accountFinalQuoteDetailSchema, finalQuoteReviewSchema } from "@/lib/account-final-confirmation";
import { quoteGemstoneDetails } from "@/lib/account-order-quote";
import { label } from "./account-order-records";

type QuoteDetail = z.output<typeof accountFinalQuoteDetailSchema>;
const personalizationLabels = { NONE: "No personalization", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" } as const;

export function QuoteBreakdown({ detail }: { detail: QuoteDetail }) {
  const { quote, lines } = detail;
  const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: quote.currency });
  const totals = [
    { label: "Subtotal", amount: quote.subtotalAmount },
    { label: "Delivery", amount: quote.deliveryAmount },
    ...(quote.adjustmentAmount === 0 ? [] : [{ label: "Adjustment", amount: quote.adjustmentAmount }]),
    { label: "Quote total", amount: quote.totalAmount },
  ];

  return (
    <div className="mt-3 min-w-0 text-sm">
      {lines.length === 0 ? <p className="mt-2">This quote has no itemized charges.</p> : (
        <ul className="mt-3 grid divide-y divide-ring-primary/12 border-y border-ring-primary/12">
          {lines.map((line, index) => (
            <li key={index} className="flex flex-wrap items-start justify-between gap-x-5 gap-y-1 py-2">
              <div className="min-w-0 wrap-anywhere">
                {line.ringNumber && <span className="mr-2 font-semibold">Ring {line.ringNumber}</span>}
                {line.maintenancePlan ? label(line.maintenancePlan.planCode) : line.gemstone?.optionName || line.description?.trim() || label(line.componentType)}
                {line.gemstone && <span className="block text-ring-primary/75">{quoteGemstoneDetails(line.gemstone)}</span>}
                <span className="block text-ring-primary/75">{line.quantity} × {money.format(line.unitAmount)}</span>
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
              <span className="font-medium">{money.format(line.lineAmount)}</span>
            </li>
          ))}
        </ul>
      )}
      <dl className="mt-4 grid gap-3">
        {totals.map((total) => (
          <div key={total.label} className="flex min-w-0 flex-wrap justify-between gap-2 wrap-anywhere">
            <dt className={total.label === "Quote total" ? "font-semibold" : "font-medium"}>{total.label}</dt>
            <dd className={total.label === "Quote total" ? "font-serif text-2xl font-semibold tabular-nums" : "tabular-nums"}>{money.format(total.amount)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function ReviewConfiguration({ review }: { review: Pick<z.output<typeof finalQuoteReviewSchema>, "rings" | "fulfillment"> }) {
  return (
    <div className="grid gap-3">
      <ul className="grid gap-2 sm:grid-cols-2">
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
