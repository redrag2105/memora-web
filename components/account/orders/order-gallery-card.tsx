import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { AccountOrdersPage } from "@/lib/account-orders";
import { orderCustomerStatus } from "@/lib/orders/order-customer-status";
import { galleryOrderDate } from "@/lib/orders/order-gallery-query";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export const orderGalleryGrid = "grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1000px]:grid-cols-3 lg:gap-5";
const frame = "flex h-full min-w-0 flex-col rounded-[14px] border border-customer-border/35 bg-customer-surface p-3";
const artwork = "relative grid aspect-[2.1/1] place-items-center overflow-hidden rounded-lg";
const orderMeta = "mt-3 mb-3 grid min-w-0 gap-1";
const orderFooter = "mt-auto border-t border-customer-border/30 pt-3";
const footerLine = "mt-2 flex min-h-6 items-center justify-between gap-3";
const statusTones = {
  neutral: "text-customer-muted", progress: "text-customer-ink/80", success: "text-customer-success",
  warning: "text-customer-warning", error: "text-customer-error",
};
const artworkColors = ["bg-customer-disabled/60", "bg-customer-accent/12", "bg-customer-success/8"];

function OrderRingArtwork({ id, count }: { id: string; count: number }) {
  const tone = Number.parseInt(id.slice(-4), 16) % artworkColors.length;
  return (
    <div aria-hidden className={cn(artwork, artworkColors[tone])}>
      <svg viewBox="0 0 240 132" fill="none" className="h-full max-w-[78%] text-customer-accent motion-safe:transition-transform motion-safe:duration-250 motion-safe:group-hover:scale-[1.025]">
        <circle cx="120" cy="66" r="50" stroke="currentColor" opacity=".31" />
        <circle cx="120" cy="66" r="57" stroke="currentColor" opacity=".16" />
        <g stroke="currentColor" strokeWidth="1.1">
          {count === 2 && (
            <g transform="translate(26 -10) rotate(18 120 66)">
              <ellipse cx="120" cy="66" rx="42" ry="24" />
              <path d="M78 66v5c0 13 19 24 42 24s42-11 42-24v-5M84 68c3 8 18 16 36 16s33-8 36-16" />
            </g>
          )}
          <g transform={count === 2 ? "translate(-24 12) rotate(-22 120 66)" : "rotate(-20 120 66)"}>
            <ellipse cx="120" cy="66" rx="43" ry="25" />
            <ellipse cx="120" cy="66" rx="37" ry="19" />
            <path d="M77 66v6c0 14 19 25 43 25s43-11 43-25v-6" />
          </g>
        </g>
      </svg>
      <span className="absolute top-2.5 right-2.5 grid size-8 place-items-center rounded-full border border-customer-border/20 bg-customer-surface/90 text-customer-ink">
        <ArrowUpRight size={15} className="motion-safe:transition-transform motion-safe:duration-250 motion-safe:group-hover:translate-x-px motion-safe:group-hover:-translate-y-px" />
      </span>
    </div>
  );
}

export function OrderGalleryCard({ order, href, open }: {
  order: AccountOrdersPage["orders"][number]; href: string; open: () => void;
}) {
  const status = orderCustomerStatus(order.status);
  const amount = order.totalAmount === null ? "Awaiting quote"
    : new Intl.NumberFormat("en-GB", { style: "currency", currency: order.currency }).format(order.totalAmount);
  return (
    <li className="min-w-0">
      <Link href={href} prefetch={false} scroll={false} data-order-id={order.id} aria-label={`View order ${order.orderNo}`}
        onNavigate={(event) => { event.preventDefault(); open(); }}
        className={cn(frame, customerUi.focus, "group hover:border-customer-border/65 motion-safe:transition-[border-color,translate] motion-safe:duration-250 motion-safe:hover:-translate-y-0.5")}>
        <OrderRingArtwork id={order.id} count={order.itemsCount} />
        <div className={orderMeta}>
          <time dateTime={order.createdAt} className="text-xs leading-5 text-customer-muted tabular-nums">{galleryOrderDate.format(new Date(order.createdAt))}</time>
          <h2 className="font-sans text-[1.0625rem] leading-6 font-semibold tracking-normal wrap-anywhere">{order.orderNo}</h2>
          <p className="text-sm leading-5 text-customer-muted">{order.itemsCount} {order.itemsCount === 1 ? "ring" : "rings"}</p>
        </div>
        <div className={orderFooter}>
          <div className={cn("flex min-h-5 items-baseline gap-2 text-sm leading-5 font-medium wrap-anywhere", statusTones[status.tone])}>
            <span aria-hidden className="relative -top-px size-1.5 shrink-0 rounded-full bg-current" />{status.label}
          </div>
          <div className={footerLine}>
            <span className={cn("min-w-0 font-semibold wrap-anywhere tabular-nums", order.totalAmount === null && "text-sm text-customer-muted")}>{amount}</span>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium" aria-hidden>Details <ArrowRight size={14} /></span>
          </div>
        </div>
      </Link>
    </li>
  );
}

export function OrderGalleryCardSkeleton() {
  const bar = "rounded-sm bg-customer-border/14";
  return (
    <div className={frame}>
      <div className={cn(artwork, "bg-customer-disabled")} />
      <div className={orderMeta}>
        <div className="flex h-5 items-center"><span className={cn(bar, "h-2.5 w-18")} /></div>
        <div className="flex h-6 items-center"><span className={cn(bar, "h-3.5 w-32")} /></div>
        <div className="flex h-5 items-center"><span className={cn(bar, "h-2.5 w-10")} /></div>
      </div>
      <div className={orderFooter}>
        <div className="flex h-5 items-center"><span className={cn(bar, "h-2.5 w-24")} /></div>
        <div className={footerLine}><span className={cn(bar, "h-3 w-24")} /><span className={cn(bar, "h-2.5 w-13")} /></div>
      </div>
    </div>
  );
}

export function OrderGallerySkeleton({ count = 6 }: { count?: number }) {
  return (
    <div aria-hidden className={cn(orderGalleryGrid, "motion-safe:animate-[pulse_1.65s_ease-in-out_infinite]")}>
      {Array.from({ length: count }, (_, index) => <OrderGalleryCardSkeleton key={index} />)}
    </div>
  );
}

export function OrderDetailSkeleton() {
  return (
    <div role="status" className="grid gap-4">
      <span className="sr-only">Loading order details…</span>
      {[30, 44].map((height) => (
        <div key={height} aria-hidden className={cn(customerUi.panel, "grid content-start gap-4 motion-safe:animate-[pulse_1.65s_ease-in-out_infinite]",
          height === 30 ? "min-h-30" : "min-h-44")}>
          <div className="h-5 w-36 rounded-sm bg-customer-disabled" />
          <div className="h-3 w-3/5 max-w-56 rounded-sm bg-customer-disabled" />
          <div className="h-3 w-2/5 max-w-44 rounded-sm bg-customer-disabled" />
        </div>
      ))}
    </div>
  );
}
