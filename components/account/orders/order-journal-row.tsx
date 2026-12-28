import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { PriceAmount } from "@/components/ui/price-amount";
import { ConfiguredDesignThumbnail } from "@/components/cart/configured-design-thumbnail";
import { publishedAtelierPortrait } from "@/components/showcase/atelier-materials";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { orderRingThumbnailPath } from "@/lib/catalog/order-ring-thumbnail";
import { orderDesignPhase, type AccountOrdersPage, type OrderDesignSnapshot } from "@/lib/account-orders";
import type { GuestOrderArtwork } from "@/lib/guest-orders";
import { orderCustomerStatus, orderDesignProgress, orderJournalAction, orderStageNote } from "@/lib/orders/order-customer-status";
import { galleryOrderDate } from "@/lib/orders/order-gallery-query";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import styles from "./order-gallery.module.css";

const tile = "grid aspect-square w-full place-items-center self-start bg-ring-background-warm sm:self-center";

export function OrderRingArtwork({ count = 1, className }: { count?: number; className?: string }) {
  return <div aria-hidden className={cn(tile, className)}>
    <svg viewBox="0 0 96 96" fill="none" className="size-full max-w-23 text-customer-warning">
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

export function OrderRingThumbnail({ design, materialName, className, exhibition }: {
  design?: DesignPreviewDescriptor; materialName?: string; className?: string; exhibition?: boolean;
}) {
  const portrait = exhibition && design?.stones.length === 0 ? publishedAtelierPortrait(design.templateCode, materialName) : undefined;
  const source = portrait ?? (design && orderRingThumbnailPath(design, materialName));
  if (source) return <div className={cn(tile, "overflow-hidden rounded-md", className)} data-order-ring-preview>
    <Image src={source} alt="" width={portrait ? 585 : 192} height={portrait ? 585 : 192} unoptimized className="size-full object-contain" />
  </div>;
  return design ? <ConfiguredDesignThumbnail design={design} className={cn("w-full rounded-md", className)} />
    : <OrderRingArtwork className={cn("rounded-md", className)} />;
}

type Order = AccountOrdersPage["orders"][number];
type GuestArtwork = GuestOrderArtwork["rings"];
type ArtworkRing = Omit<OrderDesignSnapshot["rings"][number], "id"> & { id?: string };

export function describeOrderExhibit(order: Order, record?: OrderDesignSnapshot | GuestOrderArtwork, guestArtwork?: GuestArtwork) {
  const design = record && "status" in record ? record : undefined;
  const stage = design?.status ?? order.status;
  const status = orderCustomerStatus(stage);
  const progress = stage === orderDesignPhase && design ? orderDesignProgress(design.rings) : undefined;
  const title = progress?.title ?? status.label;
  const action = stage === "AWAITING_P2" && design?.issuedP2QuoteId
    ? "Review quote and pay P2" : progress?.action ?? orderJournalAction(stage);
  const note = stage === "PENDING_FINAL_QUOTE" ? orderStageNote(stage) : undefined;
  const rings: ArtworkRing[] = record?.rings.filter(({ templateName }) => templateName) ?? guestArtwork ?? [];
  return { title, tone: status.tone, action, note, rings, ringCountLabel: order.itemsCount === 1 ? "1 ring" : `${order.itemsCount} rings` };
}

function OrderStateLabel({ tone, children }: { tone: string; children: string }) {
  return <span className={styles.status} data-tone={tone}>{children}</span>;
}

export function OrderAmount({ order }: { order: Order }) {
  if (order.totalAmount === null) return <span className={styles.unavailableAmount}>Amount unavailable</span>;
  if (order.currency === "VND") return <PriceAmount variant="total" amount={order.totalAmount} />;
  return <PriceAmount variant="total" formatted={new Intl.NumberFormat("en-GB", {
    style: "currency", currency: order.currency,
  }).format(order.totalAmount)} />;
}

function OrderExhibitArtwork({ order, rings, pending }: {
  order: Order; rings: ArtworkRing[]; pending?: boolean;
}) {
  const visible = rings.filter(({ preview }) => preview).slice(0, 4);
  const remaining = order.itemsCount - visible.length;
  return <div className={styles.media} data-order-artwork aria-hidden>
    <div className={styles.art} data-image-layout data-portraits={visible.length || undefined}>
      {visible.length ? visible.map((ring) => <OrderRingThumbnail key={ring.id ?? ring.itemNo} design={ring.preview} materialName={ring.materialName}
        exhibition className={styles.ringMount} />)
        : pending ? <Skeleton className={styles.imageSkeleton} /> : <OrderRingArtwork count={order.itemsCount} className={styles.ringMount} />}
    </div>
    {visible.length > 0 && remaining > 0 && <span className={styles.moreRings}>+{remaining}</span>}
  </div>;
}

export function OrderJournalRow({ order, design, guestArtwork, pending, href, open, preview, featured }: {
  order: Order; design?: OrderDesignSnapshot; pending?: boolean; href: string; open: () => void;
  guestArtwork?: GuestArtwork; preview?: () => void; featured?: boolean;
}) {
  const { title, tone, action, note, rings, ringCountLabel } = describeOrderExhibit(order, design, guestArtwork);
  const mainRing = rings[0];
  return <li className="min-w-0" data-preview-current={featured || undefined}>
    <Link href={href} prefetch={false} scroll={false} data-order-id={order.id}
      data-preview-index={Boolean(preview) || undefined}
      aria-label={[action, order.orderNo, ringCountLabel, mainRing?.templateName, title].filter(Boolean).join(" · ")}
      onNavigate={(event) => { event.preventDefault(); open(); }}
      onPointerEnter={preview && ((event) => { if (event.pointerType === "mouse") preview(); })}
      onFocus={preview}
      className={cn(styles.row, customerUi.focus)}>
      <OrderExhibitArtwork order={order} rings={rings} pending={pending} />
      <div className={styles.caption}>
        <div className={styles.orderTop}>
          <p className={styles.orderMeta}>
            <span className={styles.orderNumber}>{order.orderNo}</span>
            <time className={styles.orderDate} dateTime={order.createdAt}>{galleryOrderDate.format(new Date(order.createdAt))}</time>
          </p>
          <OrderStateLabel tone={tone}>{title}</OrderStateLabel>
        </div>
        <div className={styles.designCopy}>
          {mainRing ? <>
            <h2 className={styles.ringName}>{mainRing.templateName}</h2>
            <p className={styles.ringSpec}>{order.itemsCount > 1 ? ringCountLabel :
              [mainRing.materialName, mainRing.targetSize && `Size ${mainRing.targetSize}`].filter(Boolean).join(" · ") || ringCountLabel}</p>
          </> : pending ? <Skeleton className="h-6 w-60 max-w-full" /> : <h2 className={styles.ringName}>{ringCountLabel}</h2>}
          {note && <p className={styles.ringSpec}>{note}</p>}
        </div>
        <div className={styles.orderEnd}>
          <OrderAmount order={order} />
          <span className={styles.orderAction}>{action}<span><ArrowUpRight size={15} aria-hidden /></span></span>
        </div>
      </div>
    </Link>
  </li>;
}

export function OrderJournalSkeleton({ count = 3 }: { count?: number; strip?: boolean }) {
  return <div className={styles.ledger} aria-hidden>
    {Array.from({ length: count }, (_, index) => <div key={index}>
      <div className={styles.row}>
        <div className={styles.media}><Skeleton className={styles.imageSkeleton} /></div>
        <div className={styles.caption}>
          <div className={styles.orderTop}>
            <Skeleton className="h-3 w-36 max-w-full" />
            <Skeleton className="h-4 w-22 max-w-full rounded-full" />
          </div>
          <div className={styles.designCopy}>
            <Skeleton className="h-6 w-60 max-w-full" />
            <Skeleton className="h-4 w-36 max-w-full" />
          </div>
          <div className={styles.orderEnd}>
            <Skeleton className="h-5 w-24 max-w-full" />
            <Skeleton className="h-4 w-26 max-w-full" />
          </div>
        </div>
      </div>
    </div>)}
  </div>;
}
