"use client";

import { useId, useState, type ReactNode, type Ref } from "react";
import type { z } from "zod";
import type { fulfillmentModeChangeSchema } from "@/lib/account-orders";
import { Check, ChevronDown, MessageCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useStorefrontSupport } from "@/components/ui/storefront-support";
import { storeContactLink, storefrontLinks } from "@/lib/ui/storefront-links";
import { orderCustomerStatus, orderStageNote } from "@/lib/orders/order-customer-status";
import { galleryOrderDate } from "@/lib/orders/order-gallery-query";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { OrderRingArtwork } from "./order-journal-row";
import { Skeleton } from "@/components/ui/skeleton";
import type { AccountQuoteSummary } from "@/lib/account-order-quote";

export const detailSection = "min-w-0 border-t border-customer-border/35 py-4";
const grid = "grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)] lg:gap-x-10";
export const orderTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export function OrderSupportActions({ children }: { children: ReactNode }) {
  const support = useStorefrontSupport();
  const action = storeContactLink(support) ?? (support.consultation ? storefrontLinks.consultation : undefined);
  return <div className="flex flex-wrap items-start gap-3
    [&>section]:w-full [&>section]:border-0 [&>section]:p-0
    sm:[&>section:has(>button):not(:has(>p,>form))]:w-auto
    [&>section>button]:min-h-11 [&>section>button]:w-full sm:[&>section>button]:w-48">
    {children}
    {action && <StorefrontLink href={action.href} className={buttonVariants({
      variant: "customer-secondary", size: "customer", className: "min-h-11 w-full sm:w-48",
    })}>
      <MessageCircle aria-hidden size={17} />
      {action.label}
    </StorefrontLink>}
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

const journey = [
  { label: "Initial payment", statuses: ["AWAITING_P1"] },
  { label: "Design & quote", statuses: ["DESIGN_IN_PROGRESS", "PENDING_FINAL_QUOTE", "AWAITING_FINAL_CONFIRMATION", "AWAITING_P2"] },
  { label: "Crafting", statuses: ["PRODUCTION_AUTHORIZED", "IN_PRODUCTION"] },
  { label: "Receiving", statuses: ["AWAITING_P3", "READY_FOR_HANDOVER"] },
] as const;
const progressSurface = "rounded-xl border border-ring-primary/20 bg-ring-secondary text-ring-background";

function OrderJourney({ code, personalized }: { code: string; personalized: boolean }) {
  const steps = personalized ? journey : journey.filter(({ label }) => label !== "Design & quote");
  const current = code === "COMPLETED" ? steps.length : steps.findIndex(({ statuses }) => statuses.some((status) => status === code));
  if (current < 0) return null;
  return <ol aria-label="Order progress" className="mt-5 flex gap-2 border-t border-ring-background/20 pt-4 sm:gap-5">
    {steps.map(({ label }, index) => <li key={label} aria-current={index === current ? "step" : undefined}
      className={cn("min-w-0 flex-1 border-t-2 pt-2 text-xs leading-snug sm:text-sm", index <= current ? "border-ring-accent-soft text-ring-background" : "border-ring-background/28 text-ring-background/75",
        index === current && "font-semibold text-ring-accent-soft")}>
      <span className="flex items-start gap-1.5">
        {index < current && <><Check size={13} aria-hidden className="mt-px hidden shrink-0 sm:block" /><span className="sr-only">Completed </span></>}
        {label}
      </span>
    </li>)}
  </ol>;
}

export function OrderDetailLayout({ order, back, heading, priority, rings, children, links, finance, ringCount, statusTitle, personalized }: {
  order: OrderHeading; back: ReactNode; heading: Ref<HTMLHeadingElement>; priority?: ReactNode; rings?: ReactNode; children: ReactNode;
  links: { id: string; label: string }[]; finance?: OrderFinance; ringCount: number; statusTitle?: string; personalized?: boolean;
}) {
  const status = orderCustomerStatus(order.status);
  const note = orderStageNote(order.status);
  const method = order.fulfillmentMode === "DELIVERY" ? "Home delivery" : order.fulfillmentMode === "PICKUP" ? "Store pickup" : undefined;
  const hasJourney = personalized !== undefined;
  const meta = <><span className="wrap-anywhere tabular-nums">{order.orderNo}</span><span aria-hidden>·</span>
    <time dateTime={order.createdAt}>{galleryOrderDate.format(new Date(order.createdAt))}</time>{method && <><span aria-hidden>·</span><span>{method}</span></>}</>;
  return <div className="min-w-0" data-order-detail>
    <header className={cn(!hasJourney && "border-b border-customer-border/35 pb-4")}>
      {back}
      <div className={hasJourney ? cn(progressSurface, "mt-2 px-4 py-4 sm:px-7 sm:py-6 lg:px-9") : undefined}>
        <h1 ref={heading} tabIndex={-1} className={cn("font-serif leading-tight font-medium wrap-anywhere", hasJourney ? "text-3xl sm:text-5xl" : "mt-3 text-3xl sm:text-4xl")}>{statusTitle ?? status.label}</h1>
        <p className={cn("mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm", hasJourney ? "text-ring-background/80" : "text-customer-muted")}>{meta}</p>
        {hasJourney && note && <p className="mt-2 max-w-prose text-sm leading-relaxed text-ring-background/85">{note}</p>}
        {personalized !== undefined && <OrderJourney code={order.status} personalized={personalized} />}
      </div>
    </header>
    <div className={cn(grid, "mt-4")}>
      <div className="grid min-w-0 gap-5 lg:col-start-1 lg:row-start-1">
        {priority}
        {!hasJourney && !priority && note && <p className="border-l-2 border-ring-accent/70 pl-4 text-sm leading-relaxed text-customer-muted">{note}</p>}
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

export function OrderDetailSkeleton({ back, account = false }: { back?: ReactNode; account?: boolean } = {}) {
  return <div>
    {back}
    <span role="status" className="sr-only">Loading order details…</span>
    <div aria-hidden className={account ? cn(progressSurface, "mt-2 grid gap-3 px-4 py-4 sm:px-7 sm:py-6 lg:px-9") : "mt-2 grid gap-3"}>
      <Skeleton tone={account ? "inverse" : undefined} className="h-9 w-80 max-w-full sm:h-12" />
      <Skeleton tone={account ? "inverse" : undefined} className="h-4 w-60 max-w-full" />
      {account && <div className="mt-3 grid grid-cols-4 gap-3 border-t border-ring-background/20 pt-4 sm:gap-5">
        {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} tone="inverse" className="h-6 w-full" />)}
      </div>}
    </div>
    <div className={cn(grid, "mt-4")} aria-hidden>
      <div className="grid min-w-0 gap-3 rounded-xl border border-customer-border/55 bg-customer-surface/65 p-3.5 sm:p-5">
        <Skeleton className="h-6 w-32" />
        <div className="flex min-w-0 items-start gap-3">
          <Skeleton className="size-16 shrink-0 sm:size-20" />
          <div className="grid min-w-0 flex-1 gap-3 pt-2"><Skeleton className="h-6 w-64 max-w-full" /><Skeleton className="h-4 w-36 max-w-full" /></div>
        </div>
      </div>
      <aside className="grid gap-4 rounded-xl border border-ring-accent/35 bg-ring-background-warm p-4">
        <h2 className="font-serif text-[1.75rem] leading-tight font-semibold">Order summary</h2>
        <Skeleton className="h-4 w-44 max-w-full" /><Skeleton className="h-4 w-36 max-w-full" />
      </aside>
    </div>
  </div>;
}
