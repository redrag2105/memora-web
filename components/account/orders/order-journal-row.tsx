import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { orderDesignPhase, type AccountOrdersPage, type OrderDesignSnapshot } from "@/lib/account-orders";
import { orderCustomerStatus, orderDesignProgress, orderJournalAction, orderStageNote } from "@/lib/orders/order-customer-status";
import { galleryOrderDate } from "@/lib/orders/order-gallery-query";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

const row = "grid min-w-0 grid-cols-[3.75rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 border-b border-customer-border/35 px-1 py-4 sm:grid-cols-[5rem_minmax(0,1fr)_minmax(8.5rem,auto)] sm:items-center sm:gap-x-5 sm:py-5";
const tile = "grid aspect-square w-full place-items-center self-start bg-ring-background-warm sm:self-center";

export function OrderRingArtwork({ count = 1, className }: { count?: number; className?: string }) {
  return <div aria-hidden className={cn(tile, className)}>
    <svg viewBox="0 0 96 96" fill="none" className="size-full max-w-23 text-customer-warning">
      <circle cx="48" cy="48" r="33" stroke="currentColor" opacity=".24" />
      <g stroke="currentColor" strokeWidth="1.25">
        {count > 1 && <g transform="translate(11 -7) rotate(19 48 48)" opacity=".58">
          <ellipse cx="48" cy="48" rx="24" ry="13" />
          <path d="M24 48v3c0 7 11 13 24 13s24-6 24-13v-3" />
        </g>}
        <g transform={count > 1 ? "translate(-8 7) rotate(-21 48 48)" : "rotate(-21 48 48)"}>
          <ellipse cx="48" cy="48" rx="25" ry="14" />
          <ellipse cx="48" cy="48" rx="20" ry="10" />
          <path d="M23 48v4c0 8 11 14 25 14s25-6 25-14v-4" />
        </g>
      </g>
    </svg>
  </div>;
}

export function OrderJournalRow({ order, design, href, open }: {
  order: AccountOrdersPage["orders"][number]; design?: OrderDesignSnapshot; href: string; open: () => void;
}) {
  const stage = design?.status ?? order.status;
  const status = orderCustomerStatus(stage);
  const progress = stage === orderDesignPhase && design ? orderDesignProgress(design.rings) : undefined;
  const title = progress?.title ?? status.label;
  const action = progress?.action ?? orderJournalAction(stage);
  const note = stage === "PENDING_FINAL_QUOTE" ? orderStageNote(stage) : undefined;
  const amount = order.totalAmount === null ? "Amount unavailable"
    : new Intl.NumberFormat(order.currency === "VND" ? "vi-VN" : "en-GB", { style: "currency", currency: order.currency }).format(order.totalAmount);
  return <li className="min-w-0">
    <Link href={href} prefetch={false} scroll={false} data-order-id={order.id}
      aria-label={`${action} · ${order.orderNo} · ${title}`}
      onNavigate={(event) => { event.preventDefault(); open(); }}
      className={cn(row, customerUi.focus, "group -outline-offset-2 hover:bg-ring-accent/7 motion-safe:transition-colors motion-safe:duration-150")}>
      <OrderRingArtwork count={order.itemsCount} className="row-span-2 sm:row-span-1" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <time dateTime={order.createdAt} className="order-3 text-xs leading-5 text-customer-muted sm:order-none">{galleryOrderDate.format(new Date(order.createdAt))}</time>
        <h2 className={cn("font-serif text-xl leading-tight font-semibold wrap-anywhere sm:text-[1.65rem]",
          status.tone === "error" && "text-customer-error", status.tone === "success" && "text-customer-success")}>{title}</h2>
        {note && <p className="text-sm leading-relaxed text-customer-muted">{note}</p>}
        <p className="text-xs leading-5 wrap-anywhere text-customer-muted sm:text-sm">
          <span className="font-semibold text-customer-ink tabular-nums">{order.orderNo}</span> · {order.itemsCount} {order.itemsCount === 1 ? "ring" : "rings"}
        </p>
      </div>
      <div className="col-start-2 grid justify-items-start gap-1 sm:col-start-3 sm:justify-items-end sm:text-right">
        <p className="font-sans text-sm font-semibold wrap-anywhere tabular-nums sm:text-base">{amount}</p>
        <span className={cn("flex min-h-8 items-center gap-2 text-sm font-medium", status.tone === "warning" && "underline underline-offset-4")}>
          {action} <ArrowRight aria-hidden size={15} className="shrink-0 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  </li>;
}

export function OrderJournalSkeleton({ count = 5 }: { count?: number }) {
  return <div aria-hidden>
    {Array.from({ length: count }, (_, index) => <div key={index} className={row}>
      <Skeleton className={tile} />
      <div className="grid gap-2">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-5 w-40 max-w-full" />
        <Skeleton className="h-3 w-28 max-w-full" />
      </div>
      <div className="col-start-2 grid gap-2 sm:col-start-3 sm:justify-items-end">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-3 w-24" />
      </div>
    </div>)}
  </div>;
}
