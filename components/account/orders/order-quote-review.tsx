"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ChevronDown, X } from "lucide-react";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { closeOrderTask, openOrderTask } from "./order-gallery-navigation";
import { actionClass } from "./order-actions";
import styles from "./order-detail.module.css";

type QuoteReference = { id: string; versionNo: number };
export type InlineQuoteReview = { quote: QuoteReference; content: ReactNode };

export function sameQuote(a: QuoteReference | undefined, b: QuoteReference | undefined) {
  return Boolean(a && b && a.id === b.id && a.versionNo === b.versionNo);
}

function triggerKey(quote: QuoteReference) { return `${quote.id}/${quote.versionNo}`; }

export function QuoteReviewButton({ quote, reviewedQuote, children, className, disabled, label }: {
  quote: QuoteReference; reviewedQuote?: QuoteReference; children: ReactNode; className: string; disabled?: boolean; label?: string;
}) {
  const expanded = sameQuote(quote, reviewedQuote);
  return <button type="button" className={className} aria-label={label} aria-expanded={expanded}
    aria-controls={expanded ? "order-quote-review" : undefined} disabled={disabled} hidden={expanded}
    data-quote-trigger={triggerKey(quote)} onClick={() => openOrderTask("quote", quote)}>
    {children} <ChevronDown aria-hidden size={16} />
  </button>;
}

export function OrderQuoteReview({ quote, closeDisabled, children }: {
  quote: QuoteReference; closeDisabled?: boolean; children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);
  const key = triggerKey(quote);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "instant" : "smooth" });
    });
    return () => {
      cancelAnimationFrame(frame);
      if (new URLSearchParams(window.location.search).has("task")) return;
      requestAnimationFrame(() => [...document.querySelectorAll<HTMLButtonElement>("[data-quote-trigger]")]
        .find((button) => button.dataset.quoteTrigger === key)?.focus({ preventScroll: true }));
    };
  }, [key]);

  return <section ref={panel} id="order-quote-review" className={styles.quoteReview} aria-labelledby="order-quote-title">
    <div className={styles.quoteReviewHeader}>
      <h3 id="order-quote-title" tabIndex={-1} ref={heading}>Quote details</h3>
      <button type="button" className={actionClass} disabled={closeDisabled} onClick={closeOrderTask}>
        <X aria-hidden size={16} /> Close quote
      </button>
    </div>
    {children}
  </section>;
}
