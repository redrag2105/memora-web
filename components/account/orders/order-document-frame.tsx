"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { PriceAmount } from "@/components/ui/price-amount";
import { actionClass } from "./order-actions";

export function OrderDocumentFrame({ title, orderNo, back, backLabel = "Back to order", backDisabled, children }: {
  title: string; orderNo?: string; back: () => void; backLabel?: string; backDisabled?: boolean; children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [title]);
  return <section className="mx-auto max-w-4xl">
    <header className="flex flex-wrap items-center justify-between gap-x-4 border-b border-customer-border/35 pb-3">
      <button type="button" className={actionClass} disabled={backDisabled} onClick={back}><ArrowLeft aria-hidden size={16} /> {backLabel}</button>
      <MemoraLogo size="sm" />
    </header>
    <div className="border-b border-customer-border/35 py-5">
      {orderNo && <p className="text-sm font-semibold wrap-anywhere text-customer-muted">Order {orderNo}</p>}
      <h1 ref={heading} className="mt-1 font-serif text-4xl font-semibold sm:text-5xl" tabIndex={-1}>{title}</h1>
    </div>
    <div className="py-5">{children}</div>
  </section>;
}

export function DocumentAmount({ caption, amount }: { caption: string; amount: string }) {
  return <dl className="grid gap-1 border-b border-customer-border/35 pb-4">
    <dt className="text-sm text-customer-muted">{caption}</dt>
    <dd><PriceAmount formatted={amount} variant="display" /></dd>
  </dl>;
}
