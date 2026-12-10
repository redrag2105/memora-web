"use client";

import { useId, useState, type ReactNode, type Ref } from "react";
import type { z } from "zod";
import type { fulfillmentModeChangeSchema } from "@/lib/account-orders";
import { ChevronDown, MessageCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { orderCustomerStatus, orderStageNote } from "@/lib/orders/order-customer-status";
import { galleryOrderDate } from "@/lib/orders/order-gallery-query";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { OrderRingArtwork } from "./order-journal-row";
import type { AccountQuoteSummary } from "@/lib/account-order-quote";

export const detailSection = "min-w-0 border-t border-customer-border/35 py-4";
const grid = "grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)] lg:gap-x-10";
export const orderTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export function OrderSupportActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-start gap-3
    [&>section]:w-full [&>section]:border-0 [&>section]:p-0
    sm:[&>section:has(>button):not(:has(>p,>form))]:w-auto
    [&>section>button]:min-h-11 [&>section>button]:w-full sm:[&>section>button]:w-48">
    {children}
    <StorefrontLink href="/#contact" className={buttonVariants({
      variant: "customer-secondary", size: "customer", className: "min-h-11 w-full sm:w-48",
    })}>
      <MessageCircle aria-hidden size={17} />
      Contact Memora
    </StorefrontLink>
  </div>;
}

export function orderMoney(amount: number, currency: string) {
  return new Intl.NumberFormat(currency === "VND" ? "vi-VN" : "en-GB", { style: "currency", currency }).format(amount);
}

type OrderHeading = { orderNo: string; status: string; createdAt: string; fulfillmentMode?: string | null;
  fulfillmentModeChange?: z.infer<typeof fulfillmentModeChangeSchema> | null };

export type OrderFinance = {
  label: string; amount: number; currency: string;
  breakdown?: { label: string; amount: number }[]; paid?: number; remaining?: number; due?: number;
};

export function quoteFinance(quote: AccountQuoteSummary): OrderFinance {
  const { status, currency, totalAmount, subtotalAmount, deliveryAmount, adjustmentAmount } = quote;
  const breakdown = subtotalAmount + deliveryAmount + adjustmentAmount === totalAmount ? [
    { label: "Rings and services", amount: subtotalAmount },
    ...(deliveryAmount ? [{ label: "Delivery", amount: deliveryAmount }] : []),
    ...(adjustmentAmount ? [{ label: "Adjustment", amount: adjustmentAmount }] : []),
  ] : undefined;
  return { label: ["ACCEPTED", "CONFIRMED"].includes(status) ? "Confirmed quote total" : "Quoted total",
    amount: totalAmount, currency, breakdown };
}

export function OrderDetailLayout({ order, back, heading, priority, rings, children, links, finance, ringCount, statusTitle }: {
  order: OrderHeading; back: ReactNode; heading: Ref<HTMLHeadingElement>; priority?: ReactNode; rings?: ReactNode; children: ReactNode;
  links: { id: string; label: string }[]; finance?: OrderFinance; ringCount: number; statusTitle?: string;
}) {
  const status = orderCustomerStatus(order.status);
  const note = orderStageNote(order.status);
  const method = order.fulfillmentMode === "DELIVERY" ? "Home delivery" : order.fulfillmentMode === "PICKUP" ? "Store pickup" : undefined;
  return <div className="min-w-0" data-order-detail>
    <header className="border-b border-customer-border/35 pb-4">
      {back}
      <p className="mt-3 text-sm font-semibold tracking-wider wrap-anywhere text-customer-secondary">Order {order.orderNo}</p>
      <h1 ref={heading} tabIndex={-1} className="mt-1 font-serif text-3xl leading-tight font-medium wrap-anywhere sm:text-4xl">{statusTitle ?? status.label}</h1>
      <p className="mt-1.5 text-sm text-customer-muted">
        Placed <time dateTime={order.createdAt}>{galleryOrderDate.format(new Date(order.createdAt))}</time>{method && <> · {method}</>}
      </p>
    </header>
    <div className={cn(grid, "mt-4")}>
      <div className="grid min-w-0 gap-5 lg:col-start-1 lg:row-start-1">
        {priority}
        {!priority && note && <p className="border-l-2 border-ring-accent/70 pl-4 text-sm leading-relaxed text-customer-muted">{note}</p>}
        {rings}
      </div>
      <aside aria-label="Order summary" className="min-w-0 rounded-xl border border-ring-accent/35 bg-ring-background-warm px-4 py-4 sm:px-5 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
        <h2 className="font-serif text-[1.75rem] leading-tight font-semibold">Order summary</h2>
        <dl className="mt-3 grid gap-2 text-sm">
          {finance && <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-customer-border/35 pb-2">
            <dt className="text-customer-muted">{finance.label}</dt>
            <dd className="font-serif text-[1.55rem] font-semibold wrap-anywhere tabular-nums">{orderMoney(finance.amount, finance.currency)}</dd>
          </div>}
          <div className="flex flex-wrap justify-between gap-x-3"><dt className="text-customer-muted">Rings</dt><dd>{ringCount}</dd></div>
          {method && <div className="flex flex-wrap justify-between gap-x-3"><dt className="text-customer-muted">Receiving</dt><dd>{method}</dd></div>}
          {finance?.paid !== undefined && <div className="flex flex-wrap justify-between gap-x-3"><dt className="text-customer-muted">Paid</dt><dd className="tabular-nums">{orderMoney(finance.paid, finance.currency)}</dd></div>}
          {finance?.remaining !== undefined && <div className="flex flex-wrap justify-between gap-x-3 font-semibold"><dt>Balance</dt><dd className="tabular-nums">{orderMoney(finance.remaining, finance.currency)}</dd></div>}
          {finance?.due !== undefined && <div className="flex flex-wrap justify-between gap-x-3 font-semibold"><dt>Due now</dt><dd className="tabular-nums">{orderMoney(finance.due, finance.currency)}</dd></div>}
        </dl>
        {Boolean(finance?.breakdown?.length) && finance && <div className="mt-3 border-t border-customer-border/35 pt-1">
          <OrderDisclosure title="Price breakdown" borderless>
            <dl className="grid gap-2 pb-1 text-sm">
              {finance.breakdown?.map(({ label, amount }, index) => <div key={index} className="flex min-w-0 items-baseline justify-between gap-3">
                <dt className="min-w-0 wrap-anywhere text-customer-muted">{label}</dt>
                <dd className="shrink-0 font-medium tabular-nums">{orderMoney(amount, finance.currency)}</dd>
              </div>)}
            </dl>
          </OrderDisclosure>
        </div>}
        {order.fulfillmentModeChange && <p className="mt-3 text-sm leading-relaxed text-customer-muted">
          {order.fulfillmentModeChange.reason === "DELIVERY_DECLINES_EXHAUSTED"
            ? "This order moved to Store pickup after two delivery windows were declined."
            : "This order moved to Store pickup after two unsuccessful delivery attempts."}
        </p>}
        {links.length > 0 && <nav aria-label="In this order" className="mt-4 flex flex-wrap gap-x-4 border-t border-customer-border/35 pt-1">
          {links.map(({ id, label }) => <a key={id} href={`#${id}`} data-anchor-replace
            className={cn(customerUi.focus, "inline-flex min-h-11 items-center rounded-sm text-sm underline-offset-4 hover:underline")}>{label}</a>)}
        </nav>}
      </aside>
      <div className="grid min-w-0 gap-5 lg:col-start-1 lg:row-start-2">{children}</div>
    </div>
  </div>;
}

export function OrderSection({ id, title, children, borderless }: { id: string; title: string; children: ReactNode; borderless?: boolean }) {
  return <section id={id} aria-labelledby={id + "-title"} className={cn(detailSection, "scroll-mt-24", borderless && "border-t-0 pt-1")}>
    <h2 id={id + "-title"} className="mb-2 font-serif text-[1.7rem] leading-tight font-semibold">{title}</h2>
    {children}
  </section>;
}

export function OrderRingRow({ itemNo, name, multiple, children, details }: {
  itemNo: number; name: string; multiple: boolean; children?: ReactNode; details?: ReactNode;
}) {
  return <li className="grid min-w-0 grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-3 py-3 sm:grid-cols-[4.75rem_minmax(0,1fr)] sm:gap-4">
    <OrderRingArtwork />
    <div className="min-w-0">
      {multiple && <p className="text-xs font-semibold text-customer-muted">Ring {String(itemNo).padStart(2, "0")}</p>}
      <h3 className="font-serif text-xl leading-tight font-semibold wrap-anywhere sm:text-2xl">{name}</h3>
      {details && <p className="mt-1 text-sm text-customer-muted">{details}</p>}
      {children && <div className="mt-1.5 flex min-w-0 flex-wrap items-start gap-x-2">{children}</div>}
    </div>
  </li>;
}

export function OrderDisclosure({ title, children, onOpen, defaultOpen = false, borderless = false }: {
  title: string; children: ReactNode; onOpen?: () => void; defaultOpen?: boolean; borderless?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panel = useId();
  return <div className={borderless ? undefined : "border-b border-customer-border/30"}>
    <button type="button" aria-expanded={open} aria-controls={panel}
      className={cn(customerUi.disclosure, "flex w-full items-center justify-between gap-2 rounded-md px-2 text-left hover:bg-customer-disabled/35 hover:no-underline")}
      onClick={() => { if (!open) onOpen?.(); setOpen(!open); }}>
      {title}<ChevronDown size={16} aria-hidden className={cn("shrink-0 motion-safe:transition-transform motion-safe:duration-200", open && "rotate-180")} />
    </button>
    <div id={panel} inert={!open} className={cn("grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-200",
      open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
      <div className="min-h-0 overflow-hidden"><div className="px-2 pb-3">{children}</div></div>
    </div>
  </div>;
}

export function OrderDetailSkeleton() {
  const bar = "rounded-sm bg-customer-border/20";
  return <div role="status">
    <span className="sr-only">Loading order details…</span>
    <div aria-hidden className="grid gap-3 motion-safe:animate-pulse">
      <div className={cn(bar, "h-5 w-28")} />
      <div className={cn(bar, "h-9 w-64 max-w-full")} />
      <div className={cn(bar, "h-4 w-48")} />
      <div className={cn(grid, "mt-3 border-t border-customer-border/30 pt-5")}>
        <div className="grid gap-5">
          <div className="grid gap-3 border-t border-ring-accent/65 bg-ring-background-warm p-4">
            <div className={cn(bar, "h-5 w-40")} /><div className={cn(bar, "h-4 w-52 max-w-full")} /><div className={cn(bar, "h-10 w-40")} />
          </div>
          <div className="flex items-center gap-3 border-t border-customer-border/30 pt-5">
            <div className={cn(bar, "size-16")} /><div className={cn(bar, "h-5 w-40")} />
          </div>
        </div>
        <div className="grid gap-4 bg-ring-background-warm p-4">
          <div className={cn(bar, "h-6 w-36")} /><div className={cn(bar, "h-4 w-44 max-w-full")} />
        </div>
      </div>
    </div>
  </div>;
}
