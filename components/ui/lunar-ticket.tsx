"use client";

import { useEffect, useRef } from "react";
import { Sparkle } from "lucide-react";
import { lunarCampaign, type LunarPresentation, type lunarPreviewPrice } from "@/lib/ui/lunar-campaign";
import { estimateFirstDeposit } from "@/lib/catalog/cart-checkout-quote";
import { formatVND } from "@/lib/formatters";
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
      <span><Sparkle size={12} strokeWidth={1.5} aria-hidden />{lunarCampaign.editionLabel}</span>
      <p>{lunarCampaign.headline}.</p>
    </div>
    {mode === "preview" && <p className={styles.lunarOffer}>
      <span>Preview only</span>
      <span><strong>{lunarCampaign.proposedRate}%</strong> OFF</span>
    </p>}
  </div>;
}

export function LunarPreviewFigures({ price, showDeposit, referenceSize, simulated, reserve, caption }: {
  price: ReturnType<typeof lunarPreviewPrice>;
  showDeposit: boolean;
  referenceSize?: number;
  simulated?: boolean;
  reserve?: boolean;
  caption?: string;
}) {
  const deposit = showDeposit && price ? estimateFirstDeposit({ finalTotal: price.total }) : undefined;
  return <dl className={styles.figures} aria-label="Lunar promotion preview">
    <div className={styles.total}>
      <dt>{caption ?? (simulated ? "Simulated Lunar estimate" : referenceSize === undefined ? "Lunar preview total" : `Lunar preview · Size ${referenceSize}`)}</dt>
      <dd className={styles.amount} data-provisional={Boolean(caption) || undefined}>
        {price ? <>{formatVND(price.total).replace(/\s*₫$/u, "")} <small>₫</small></> : "—"}
      </dd>
      <dd className={styles.savings}>
        {price && <><s className={styles.original}><span className="sr-only">Original price </span>{formatVND(price.original)}</s>
          <span>You save {formatVND(price.savings)}</span></>}
      </dd>
    </div>
    {(reserve || deposit !== undefined) && <div className={styles.deposit} aria-hidden={deposit === undefined || undefined}>
      <dt>{deposit === undefined ? null : simulated ? "Simulated first deposit" : "Preview first deposit"}</dt>
      <dd>{deposit !== undefined ? formatVND(deposit) : null}</dd>
    </div>}
  </dl>;
}
