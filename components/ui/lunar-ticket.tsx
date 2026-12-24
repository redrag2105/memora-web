"use client";

import { useEffect, useRef } from "react";
import { lunarCampaign, type LunarPresentation, type lunarPreviewPrice } from "@/lib/ui/lunar-campaign";
import { estimateFirstDeposit } from "@/lib/catalog/cart-checkout-quote";
import { PriceAmount } from "./price-amount";
import styles from "./lunar-ticket.module.css";

export function LunarTicketHeader({ mode, animated = false }: { mode: LunarPresentation; animated?: boolean }) {
  const header = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = header.current;
    if (!element || !animated) return;
    let visible = false;
    const update = () => element.toggleAttribute("data-sweep-playing", visible && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [animated]);

  return <div ref={header} className={styles.header} data-lunar-ticket={mode} data-animated={animated || undefined}>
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
  const deposit = showDeposit && price ? estimateFirstDeposit({ finalTotal: price.total }) : undefined;
  return <dl className={styles.figures} aria-label="Lunar promotion preview">
    <div className={styles.total}>
      <dt>{caption ?? (simulated ? "Simulated Lunar estimate" : referenceSize === undefined ? "Lunar preview total" : `Lunar preview · Size ${referenceSize}`)}</dt>
      <dd data-provisional={Boolean(caption) || undefined}>
        <PriceAmount amount={price?.total ?? null} fallback="—" variant="display" compactCurrency className={styles.amount} />
      </dd>
    </div>
    {price && <div className={styles.savings}>
      <dt className="sr-only">Lunar savings preview</dt>
      <dd><span><span className="sr-only">Original price </span><PriceAmount amount={price.original} variant="original" /></span>
        <span>You save <PriceAmount amount={price.savings} /></span></dd>
    </div>}
    {deposit !== undefined && <div className={styles.deposit}>
      <dt>{simulated ? "Simulated first deposit" : "Preview first deposit"}</dt>
      <dd><PriceAmount amount={deposit} variant="deposit" /></dd>
    </div>}
  </dl>;
}
