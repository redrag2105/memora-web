import type { ReactNode, Ref } from "react";
import type { z } from "zod";
import type { fulfillmentModeChangeSchema } from "@/lib/account-orders";
import { ChevronDown } from "lucide-react";
import { orderCustomerStatus, orderStageNote } from "@/lib/orders/order-customer-status";
import { galleryOrderDate } from "@/lib/orders/order-gallery-query";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { OrderRingArtwork } from "./order-journal-row";

export const detailSection = "min-w-0 border-t border-customer-border/35 py-4";
const grid = "grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)] lg:gap-x-10";

export function orderMoney(amount: number, currency: string) {
  return new Intl.NumberFormat(currency === "VND" ? "vi-VN" : "en-GB", { style: "currency", currency }).format(amount);
}

type OrderHeading = { orderNo: string; status: string; createdAt: string; fulfillmentMode?: string | null;
  fulfillmentModeChange?: z.infer<typeof fulfillmentModeChangeSchema> | null };

export function OrderDetailLayout({ order, back, heading, priority, rings, children, links, finance, ringCount }: {
  order: OrderHeading; back: ReactNode; heading: Ref<HTMLHeadingElement>; priority?: ReactNode; rings?: ReactNode; children: ReactNode;
  links: { id: string; label: string }[]; finance?: { label: string; amount: number; currency: string }; ringCount: number;
}) {
  const status = orderCustomerStatus(order.status);
  const note = orderStageNote(order.status);
  const method = order.fulfillmentMode === "DELIVERY" ? "Home delivery" : order.fulfillmentMode === "PICKUP" ? "Store pickup" : undefined;
  return <div className="min-w-0">
    <header className="border-b border-customer-border/35 pb-5 sm:pb-6">
      {back}
      <p className="mt-3 text-sm font-semibold tracking-wider wrap-anywhere text-customer-secondary">Order {order.orderNo}</p>
      <h1 ref={heading} tabIndex={-1} className="mt-1 font-serif text-4xl leading-tight font-medium wrap-anywhere sm:text-5xl">{status.label}</h1>
      <p className="mt-1.5 text-sm text-customer-muted">
        Placed <time dateTime={order.createdAt}>{galleryOrderDate.format(new Date(order.createdAt))}</time>{method && <> · {method}</>}
      </p>
    </header>
    <div className={cn(grid, "mt-5")}>
      <div className="grid min-w-0 gap-5 lg:col-start-1 lg:row-start-1">
        {priority}
        {!priority && note && <p className="border-l-2 border-ring-accent/70 pl-4 text-sm leading-relaxed text-customer-muted">{note}</p>}
        {rings}
      </div>
      <aside aria-label="Order summary" className="min-w-0 border-t border-ring-accent/65 bg-ring-background-warm px-4 py-4 sm:px-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <h2 className="font-serif text-2xl font-semibold">Order summary</h2>
        <dl className="mt-3 grid gap-2 text-sm">
          {finance && <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <dt className="text-customer-muted">{finance.label}</dt>
            <dd className="font-semibold wrap-anywhere tabular-nums">{orderMoney(finance.amount, finance.currency)}</dd>
          </div>}
          <div className="flex flex-wrap justify-between gap-x-3"><dt className="text-customer-muted">Rings</dt><dd>{ringCount}</dd></div>
          {method && <div className="flex flex-wrap justify-between gap-x-3"><dt className="text-customer-muted">Receiving</dt><dd>{method}</dd></div>}
        </dl>
        {order.fulfillmentModeChange && <p className="mt-3 text-sm leading-relaxed text-customer-muted">
          {order.fulfillmentModeChange.reason === "DELIVERY_DECLINES_EXHAUSTED"
            ? "This order moved to Store pickup after two delivery windows were declined."
            : "This order moved to Store pickup after two unsuccessful delivery attempts."}
        </p>}
        <nav aria-label="In this order" className="mt-4 flex flex-wrap gap-x-4 border-t border-customer-border/35 pt-1">
          {links.map(({ id, label }) => <a key={id} href={`#${id}`} className={cn(customerUi.focus, "inline-flex min-h-11 items-center rounded-sm text-sm underline-offset-4 hover:underline")}>{label}</a>)}
        </nav>
      </aside>
      <div className="grid min-w-0 gap-5 lg:col-start-1 lg:row-start-2">{children}</div>
    </div>
  </div>;
}

export function OrderSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={id} aria-labelledby={id + "-title"} className={cn(detailSection, "scroll-mt-24")}>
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

export function OrderDisclosure({ title, children }: { title: string; children: ReactNode }) {
  return <details className="group/order border-b border-customer-border/30">
    <summary className={cn(customerUi.disclosure, "flex list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden")}>
      {title}<ChevronDown size={16} aria-hidden className="shrink-0 group-open/order:rotate-180 motion-safe:transition-transform motion-safe:duration-220" />
    </summary>
    <div className="pb-3 motion-safe:animate-in motion-safe:duration-220 motion-safe:fade-in-0">{children}</div>
  </details>;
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
