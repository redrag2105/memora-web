import { lunarCampaign, type LunarPresentation, type lunarPreviewPrice } from "@/lib/ui/lunar-campaign";
import { previewFirstDeposit } from "@/lib/catalog/checkout-preview-pricing";
import { PriceAmount } from "./price-amount";
import styles from "./lunar-ticket.module.css";

export function LunarTicketHeader({ mode }: { mode: LunarPresentation }) {
  return <div className={styles.header} data-lunar-ticket={mode}>
    <div className={styles.lunarTitle}>
      <span>{lunarCampaign.editionLabel}</span>
      <p>{lunarCampaign.headline}.</p>
    </div>
    {mode === "preview" && <p className={styles.lunarOffer}>
      <span>Preview only</span>
      <span><strong>{lunarCampaign.proposedRate}%</strong> OFF</span>
    </p>}
  </div>;
}

export function LunarPreviewFigures({ price, showDeposit, referenceSize, simulated, caption }: {
  price: ReturnType<typeof lunarPreviewPrice>;
  showDeposit: boolean;
  referenceSize?: number;
  simulated?: boolean;
  caption?: string;
}) {
  const deposit = showDeposit && price ? previewFirstDeposit(price.total) : undefined;
  return <dl className={styles.figures} aria-label="Lunar promotion preview">
    <div className={styles.total}>
      <dt>{caption ?? (simulated ? "Simulated Lunar merchandise total" : referenceSize === undefined ? "Estimated merchandise total" : `Lunar preview · Size ${referenceSize}`)}</dt>
      <dd data-pdp-amount="" data-provisional={Boolean(caption) || undefined}>
        <PriceAmount amount={price?.total ?? null} fallback="—" variant="display" compactCurrency className={styles.amount} />
        {price && <>
          <span className={styles.original}><span className="sr-only">Original merchandise subtotal </span><PriceAmount amount={price.original} variant="original" /></span>
          <span className={styles.savings}>Save <PriceAmount amount={price.savings} /></span>
        </>}
      </dd>
    </div>
    {deposit !== undefined && <div className={styles.deposit}>
      <dt>{simulated ? "Simulated Deposit 1" : "Preview Deposit 1"}</dt>
      <dd><PriceAmount amount={deposit} variant="deposit" /></dd>
    </div>}
  </dl>;
}
