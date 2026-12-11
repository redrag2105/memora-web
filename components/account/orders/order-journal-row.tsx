import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfiguredDesignThumbnail } from "@/components/cart/configured-design-thumbnail";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { orderRingThumbnailPath } from "@/lib/catalog/order-ring-thumbnail";
import { orderDesignPhase, type AccountOrdersPage, type OrderDesignSnapshot } from "@/lib/account-orders";
import { orderCustomerStatus, orderDesignProgress, orderJournalAction, orderStageNote } from "@/lib/orders/order-customer-status";
import { galleryOrderDate } from "@/lib/orders/order-gallery-query";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

const row = "grid min-w-0 grid-cols-[3.75rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 border-b border-customer-border/35 px-2 py-4 sm:grid-cols-[6.75rem_minmax(0,1fr)_minmax(8.5rem,auto)] sm:items-center sm:gap-x-5 sm:px-3 sm:py-5";
const tile = "grid aspect-square w-full place-items-center self-start bg-ring-background-warm sm:self-center";
const artLayout = "row-span-2 grid items-center gap-1 sm:row-span-1 sm:grid-cols-2";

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

export function OrderRingThumbnail({ design, materialName, className }: { design?: DesignPreviewDescriptor; materialName?: string; className?: string }) {
  const source = design && orderRingThumbnailPath(design, materialName);
  if (source) return <div className={cn(tile, "overflow-hidden rounded-md", className)} data-order-ring-preview>
    <Image src={source} alt="" width={192} height={192} unoptimized className="size-full object-contain" />
  </div>;
  return design ? <ConfiguredDesignThumbnail design={design} className={cn("w-full rounded-md", className)} />
    : <OrderRingArtwork className={cn("rounded-md", className)} />;
}

export function OrderJournalRow({ order, design, pending, href, open }: {
  order: AccountOrdersPage["orders"][number]; design?: OrderDesignSnapshot; pending?: boolean; href: string; open: () => void;
}) {
  const stage = design?.status ?? order.status;
  const status = orderCustomerStatus(stage);
  const progress = stage === orderDesignPhase && design ? orderDesignProgress(design.rings) : undefined;
  const title = progress?.title ?? status.label;
  const action = stage === "AWAITING_P2" && design?.issuedP2QuoteId
    ? "Review quote and pay P2" : progress?.action ?? orderJournalAction(stage);
  const note = stage === "PENDING_FINAL_QUOTE" ? orderStageNote(stage) : undefined;
  const amount = order.totalAmount === null ? "Amount unavailable"
    : new Intl.NumberFormat(order.currency === "VND" ? "vi-VN" : "en-GB", { style: "currency", currency: order.currency }).format(order.totalAmount);
  const rings = design?.rings.filter(({ templateName }) => templateName);
  return <li className="min-w-0">
    <Link href={href} prefetch={false} scroll={false} data-order-id={order.id}
      aria-label={[action, order.orderNo, ...(rings?.map(({ templateName }) => templateName) ?? []), title].join(" · ")}
      onNavigate={(event) => { event.preventDefault(); open(); }}
      className={cn(row, customerUi.focus, "group -outline-offset-2 hover:bg-ring-accent/7 motion-safe:transition-colors motion-safe:duration-150")}>
      <div className={cn(artLayout, rings?.length !== 2 && "sm:grid-cols-1 sm:justify-self-stretch sm:px-2")} aria-hidden>
        {rings?.length ? rings.map((ring) => <OrderRingThumbnail key={ring.id} design={ring.preview} materialName={ring.materialName} />)
          : pending ? <Skeleton className={cn(tile, "rounded-md")} /> : <OrderRingArtwork count={order.itemsCount} className="rounded-md" />}
      </div>
      <div className="grid min-w-0 gap-1.5">
        {rings?.length ? <ul className="grid min-w-0 gap-1" aria-label="Rings in this order">
          {rings.map(({ id, templateName, materialName, targetSize }) => <li key={id} className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="font-serif text-xl leading-tight font-semibold wrap-anywhere sm:text-[1.5rem]">{templateName}</span>
            {(materialName || targetSize) && <span className="text-xs text-customer-muted">{[materialName, targetSize && `Size ${targetSize}`].filter(Boolean).join(" · ")}</span>}
          </li>)}
        </ul> : pending ? <Skeleton className="h-6 w-60 max-w-full" /> : <h2 className="font-serif text-xl leading-tight font-semibold">{order.itemsCount === 1 ? "1 ring" : `${order.itemsCount} rings`}</h2>}
        <p className={cn("text-sm font-semibold", status.tone === "error" && "text-customer-error", status.tone === "success" && "text-customer-success")}>{title}</p>
        {note && <p className="text-sm leading-relaxed text-customer-muted">{note}</p>}
        <p className="text-xs leading-5 wrap-anywhere text-customer-muted sm:text-sm">
          <span className="tabular-nums">{order.orderNo}</span> · <time dateTime={order.createdAt}>{galleryOrderDate.format(new Date(order.createdAt))}</time>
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
      <Skeleton className={cn(tile, "row-span-2 rounded-md sm:row-span-1 sm:mx-auto sm:w-22")} />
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
