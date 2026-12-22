"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { formatVND } from "@/lib/formatters";
import { scrollToPageTop } from "@/components/landing/lenis-scroll-bridge";
import styles from "./checkout.module.css";

const animatedResults = new Set<string>();

export function CheckoutComplete({ reference, names, paid, remaining, orderHref, animationKey = reference }: {
  reference: string; names: string[]; paid: number; remaining?: number; orderHref?: string; animationKey?: string;
}) {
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

  return <section ref={complete} className={styles.complete} aria-labelledby="checkout-complete-title">
    <div className={styles.completeSymbol} aria-hidden="true">
      <svg viewBox="0 0 112 112" fill="none" stroke="currentColor">
        <circle cx="56" cy="56" r="46" strokeWidth="1.4" pathLength="1" transform="rotate(-90 56 56)" />
        <path d="m37 57 13 13 25-28" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
      </svg>
    </div>
    <div className={styles.completeMessage}>
      <p className={styles.completeLabel}>{orderHref ? "Deposit successfully received" : "DEMO · SIMULATED PAYMENT"}</p>
      <h2 id="checkout-complete-title" ref={heading} tabIndex={-1}>Your memory begins here.</h2>
      <p>{orderHref ? "Thank you for choosing MEMORA." : "This preview created no order or payment."}</p>
    </div>
    <dl className={styles.completeReceipt}>
      <div><dt>{orderHref ? "Order reference" : "Demo reference"}</dt><dd>{reference}</dd></div>
      {names.length > 0 && <div><dt>Design</dt><dd>{names.join(" · ")}</dd></div>}
      <div><dt>{orderHref ? "Deposit received" : "Simulated deposit"}</dt><dd>{formatVND(paid)}</dd></div>
      {remaining !== undefined && <div><dt>{orderHref ? "Remaining balance" : "Preview remaining balance"}</dt><dd>{formatVND(remaining)}</dd></div>}
    </dl>
    <div className={styles.completeActions}>
      {orderHref && <Button asChild variant="customer-primary" size="customer"><Link href={orderHref}>View order</Link></Button>}
      <Button asChild variant={orderHref ? "customer-secondary" : "customer-primary"} size="customer"><Link href="/collection">Continue shopping</Link></Button>
    </div>
  </section>;
}
