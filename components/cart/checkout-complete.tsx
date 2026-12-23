"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { PriceAmount } from "@/components/ui/price-amount";
import { scrollToPageTop } from "@/components/landing/lenis-scroll-bridge";
import styles from "./checkout.module.css";

const animatedResults = new Set<string>();

export type CompletionProduct = { id: string; name: string; thumbnail?: ReactNode };

type CheckoutResult = {
  reference: string; products: readonly CompletionProduct[]; paid: number; remaining?: number; animationKey?: string;
  documentAction?: ReactNode;
} & ({ orderHref: string; guidance: string } | { orderHref?: never; guidance?: never });

export function CheckoutComplete({ reference, products, paid, remaining, orderHref, guidance, documentAction, animationKey = reference }: CheckoutResult) {
  const heading = useRef<HTMLHeadingElement>(null);
  const complete = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (animatedResults.has(animationKey)) return;
    animatedResults.add(animationKey);
    try {
      const key = `memora:checkout-celebrated:${animationKey}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch { /* The active app still remembers the animation. */ }
    complete.current?.setAttribute("data-animate-complete", "");
  }, [animationKey]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    scrollToPageTop();
  }, []);

  return <section ref={complete} className={styles.complete} data-product-imagery={products.some(({ thumbnail }) => thumbnail) ? "" : undefined}
    aria-labelledby="checkout-complete-title">
    <MemoraBrandLogo variant="ocean" className={styles.completeLogo} />
    <div className={styles.completeMessage}>
      <p className={styles.completeStatus}>
        <svg className={styles.completeSymbol} viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
          <circle cx="12" cy="12" r="10" strokeWidth="1.2" pathLength="1" transform="rotate(-90 12 12)" />
          <path d="m7.7 12.1 2.9 2.9 5.7-6" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
        </svg>
        <span className={styles.completeLabel}>{orderHref ? "Deposit successfully received" : "Demo · Simulated payment"}</span>
      </p>
      <h1 id="checkout-complete-title" ref={heading} tabIndex={-1}>Your memory begins here.</h1>
      <p>{orderHref ? "Thank you for choosing MEMORA." : "This preview created no order or payment."}</p>
    </div>
    {products.length > 0 && <div className={styles.completeProducts}>
      <p className="text-sm text-customer-muted">{products.length} {products.length === 1 ? "piece" : "pieces"}</p>
      <ul aria-label="Order pieces">
        {products.map(({ id, name, thumbnail }) => <li key={id}>
          {thumbnail && <div className={styles.completeImage}>{thumbnail}</div>}
          <p>{name}</p>
        </li>)}
      </ul>
    </div>}
    <div className={styles.completeDocument}>
      <dl className={styles.completeReceipt}>
        <div className={styles.completeDeposit}><dt>{orderHref ? "Deposit received" : "Simulated deposit"}</dt>
          <dd><PriceAmount amount={paid} variant="display" compactCurrency /></dd>
        </div>
        <div><dt>{orderHref ? "Order reference" : "Demo reference"}</dt><dd>{reference}</dd></div>
        {remaining !== undefined && <div><dt>{orderHref ? "Remaining balance" : "Preview remaining balance"}</dt>
          <dd><PriceAmount amount={remaining} variant="deposit" compactCurrency /></dd>
        </div>}
      </dl>
      <div className={styles.completeActions}>
        {orderHref ? <Button asChild variant="customer-primary" size="customer"><Link href={orderHref}>View order</Link></Button>
          : <Button asChild variant="customer-primary" size="customer"><Link href="/collection">Continue shopping</Link></Button>}
        {documentAction}
        {orderHref && <Button asChild variant="customer-tertiary" size="customer"><Link href="/collection">Continue shopping</Link></Button>}
      </div>
      {guidance && <section className={styles.completeNext} aria-label="What happens next">
        <h2>What happens next</h2>
        <p>{guidance}</p>
      </section>}
    </div>
  </section>;
}
