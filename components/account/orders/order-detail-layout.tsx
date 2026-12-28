"use client";

import { Children, useId, useState, type ComponentProps, type ReactNode, type Ref } from "react";
import { OrderTurntable } from "./order-turntable";
import { OrderSelect } from "./order-fields";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import type { z } from "zod";
import type { fulfillmentModeChangeSchema } from "@/lib/account-orders";
import { ArrowDown, ChevronLeft, ChevronRight, PenTool, Gem, ReceiptText, ChevronDown, MessageCircle, Package, Truck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useStorefrontSupport } from "@/components/ui/storefront-support";
import { storeContactLink, storefrontLinks } from "@/lib/ui/storefront-links";
import { orderCustomerStatus, orderStageNote } from "@/lib/orders/order-customer-status";
import { galleryOrderDate } from "@/lib/orders/order-gallery-query";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { OrderRingThumbnail } from "./order-journal-row";
import { Skeleton } from "@/components/ui/skeleton";
import type { AccountQuoteSummary } from "@/lib/account-order-quote";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import galleryStyles from "./order-gallery.module.css";
import styles from "./order-detail.module.css";

export const detailSection = "min-w-0 border-t border-customer-border/35 py-4";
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
  { label: "Deposit", statuses: ["AWAITING_P1"] },
  { label: "Engraving", statuses: ["DESIGN_IN_PROGRESS", "PENDING_FINAL_QUOTE", "AWAITING_FINAL_CONFIRMATION", "AWAITING_P2"] },
  { label: "Crafting", statuses: ["PRODUCTION_AUTHORIZED", "IN_PRODUCTION"] },
  { label: "Receiving", statuses: ["AWAITING_P3", "READY_FOR_HANDOVER"] },
] as const;

function orderStage(code: string) {
  return journey.find(({ statuses }) => statuses.some((status) => status === code));
}

// The guide and the centres of the settings share the parabola y = (2x - 1)².
function JourneyArc({ progress = 0 }: { progress?: number }) {
  const gold = useId();
  const curve = "M80 70.56 Q500 -70.56 920 70.56";
  return <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden className={styles.arc}>
    {progress > 0 && <defs>
      <linearGradient id={gold}>
        <stop stopColor="#97612b" /><stop offset=".24" stopColor="#db9f48" />
        <stop offset=".5" stopColor="#98612b" /><stop offset=".78" stopColor="#e5b664" />
        <stop offset="1" stopColor="#925722" />
      </linearGradient>
    </defs>}
    <path d={curve} vectorEffect="non-scaling-stroke" stroke="#50728b" strokeWidth="1.5" opacity=".6" />
    {progress > 0 && <path d={curve} vectorEffect="non-scaling-stroke" stroke={`url(#${gold})`}
      strokeWidth="2.5" className={styles.reached} style={{clipPath:`inset(-6% ${(1-progress)*100}% -6% 0)`}} />}
  </svg>;
}

function OrderJourney({ code, personalized }: { code: string; personalized: boolean }) {
  const steps = personalized ? journey : journey.filter(({ label }) => label !== "Engraving");
  const stage = orderStage(code);
  const current = code === "COMPLETED" ? steps.length : stage ? steps.indexOf(stage) : -1;
  if (current < 0) return null;
  const icons = [ReceiptText, PenTool, Gem, Package];
  const position = (index: number) => .08 + .84 * index / (steps.length - 1);
  return <div className={styles.journeyScene}>
    <p className={styles.stepCount}>{current === steps.length ? "All steps complete" : `Step ${current + 1} of ${steps.length}`}</p>
    <JourneyArc progress={Math.min(1, current / (steps.length - 1))} />
    <ol aria-label="Order progress" className={styles.journey}>
      {steps.map((step, index) => {
        const x = position(index);
        const Icon = icons[journey.indexOf(step)];
        return <li key={step.label} aria-current={index === current ? "step" : undefined} data-past={index < current ? "" : undefined}
          style={{ left: `${x * 100}%`, top: `${(2*x-1)**2 * 100}%` }}>
          <span className={styles.marker} data-step-marker><Icon aria-hidden strokeWidth={1.6} /></span>
          <span>{index < current && <span className="sr-only">Completed </span>}{step.label}</span>
          {index === current && <span className={styles.currentStep}>In progress</span>}
        </li>;
      })}
    </ol>
  </div>;
}

type PreviewRing = ComponentProps<typeof OrderTurntable>["ring"] & { itemNo: number };

function OrderPortrait({ pieces }: { pieces: PreviewRing[] }) {
  const [selected, setSelected] = useState(() => {
    const initial = typeof window !== "undefined" && window.history.state?.previewRing;
    return pieces.find(piece => piece.itemNo === initial)?.itemNo ?? pieces[0]?.itemNo;
  });
  const index = Math.max(0, pieces.findIndex(piece => piece.itemNo === selected));
  const ring = pieces[index];
  if (!ring) return null;
  return <div className={styles.showcase}>
    <div className={styles.model} key={ring.itemNo}>
      <OrderTurntable ring={ring} number={ring.itemNo} wheelZoom />
    </div>
    {pieces.length > 1 && <div className={styles.picker}>
      <button type="button" aria-label="Previous ring" disabled={!index} onClick={() => setSelected(pieces[index - 1].itemNo)}><ChevronLeft /></button>
      <OrderSelect label="Ring in order" value={String(ring.itemNo)} onChange={value => setSelected(Number(value))}
        options={pieces.map(piece => [String(piece.itemNo), `Ring ${piece.itemNo} · ${piece.templateName}`] as const)}>
        Ring {index + 1} / {pieces.length}
      </OrderSelect>
      <button type="button" aria-label="Next ring" disabled={index === pieces.length - 1} onClick={() => setSelected(pieces[index + 1].itemNo)}><ChevronRight /></button>
      <span aria-live="polite" className="sr-only">{ring.templateName}</span>
    </div>}
  </div>;
}

function jumpToSection(id: string) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "instant" : "smooth" });
}

export function OrderDetailLayout({ order, back, heading, priority, rings, children, financialRecords, archivedQuote, finance, statusTitle, personalized, pieces, nextAction, directPayment }: {
  order: OrderHeading; back: ReactNode; heading: Ref<HTMLHeadingElement>; priority?: ReactNode; rings?: ReactNode; children: ReactNode;
  financialRecords?: ReactNode; archivedQuote?: ReactNode; finance?: OrderFinance; statusTitle?: string; personalized?: boolean;
  pieces: PreviewRing[]; nextAction?: string; directPayment?: boolean;
}) {
  const status = orderCustomerStatus(order.status);
  const note = orderStageNote(order.status);
  const method = order.fulfillmentMode === "DELIVERY" ? "Home delivery" : order.fulfillmentMode === "PICKUP" ? "Store pickup" : undefined;
  const paidShare = finance?.paid !== undefined && finance.amount > 0 && finance.paid >= 0 && finance.paid <= finance.amount
    ? finance.paid / finance.amount : undefined;
  const title = statusTitle ?? status.label;
  const split = title.lastIndexOf(" ") + 1;
  const inlinePayment = directPayment && priority;
  return <div className={styles.detail} data-order-detail>
    <div className={styles.body}>
      <header className={styles.statusIntro} data-order-scene-ready>
        <div className={styles.toolbar}>
          {back}
          <button type="button" onClick={() => jumpToSection("order-payments")}><ReceiptText size={18} aria-hidden /> Order summary</button>
        </div>
        <div className={styles.stage}>
          {personalized !== undefined && <OrderJourney code={order.status} personalized={personalized} />}
          <OrderPortrait pieces={pieces} key={order.orderNo} />
        </div>
        <div className={styles.statusCopy}>
          <p className={styles.meta}><span className="wrap-anywhere tabular-nums">{order.orderNo}</span>
            <time dateTime={order.createdAt}>{galleryOrderDate.format(new Date(order.createdAt))}</time></p>
          <h1 ref={heading} tabIndex={-1} className={styles.statusTitle} data-long={title.length > 18}>{title.slice(0, split)}<em>{title.slice(split)}</em></h1>
          {note && <p className={styles.note}>{note}</p>}
          {!inlinePayment && <button type="button" className={styles.nextAction} onClick={() => jumpToSection(priority ? "order-next" : "order-overview")}>
            {priority ? nextAction ?? "View next step" : "View details"}
            <ArrowDown size={18} aria-hidden />
          </button>}
        </div>
        {inlinePayment && <div className={styles.directPayment}>{priority}</div>}
      </header>
      {!inlinePayment && priority && <div className={styles.priority} id="order-next" tabIndex={-1}>{priority}</div>}
      <div className={styles.overview} id="order-overview" tabIndex={-1}>
        <aside tabIndex={-1} id="order-payments" className={styles.summary} aria-labelledby="order-summary-title">
          <div className={styles.summaryHeading}>
            <h2 id="order-summary-title" className={styles.summaryTitle}>Order summary</h2>
            {method && <p className={styles.receivingMethod}>
              {order.fulfillmentMode === "DELIVERY" ? <Truck aria-hidden size={19} /> : <Package aria-hidden size={19} />}
              {method}
            </p>}
          </div>
          {finance && (
            <dl className={styles.finances}>
              <div className={styles.financeTotal}>
                <dt>{finance.label}</dt>
                <dd>
                  <span className={cn(styles.summaryTotal, "wrap-anywhere tabular-nums")}>{orderMoney(finance.amount, finance.currency)}</span>
                  {paidShare !== undefined && <span className={styles.balanceTrack} aria-hidden="true">
                    <span style={{ inlineSize: `${paidShare * 100}%` }} />
                  </span>}
                </dd>
              </div>
              {finance.paid !== undefined && <div className={styles.financeFact}><dt>Paid</dt><dd className="tabular-nums">{orderMoney(finance.paid, finance.currency)}</dd></div>}
              {finance.remaining !== undefined && finance.remaining !== finance.due && <div className={styles.financeBalance}><dt>Balance</dt><dd className="tabular-nums">{orderMoney(finance.remaining, finance.currency)}</dd></div>}
              {finance.due !== undefined && <div className={styles.financeBalance}><dt>Due now</dt><dd className="tabular-nums">{orderMoney(finance.due, finance.currency)}</dd></div>}
            </dl>)}
          <div className={styles.financialControls}>
            {Boolean(finance?.breakdown?.length) && finance && <OrderDisclosure title="Price breakdown" flush>
              <dl className={styles.breakdownItems}>
                {finance.breakdown?.map(({ label, amount }, index) => <div key={index} className="flex min-w-0 items-baseline justify-between gap-3">
                  <dt className="min-w-0 wrap-anywhere">{label}</dt>
                  <dd className="font-semibold tabular-nums">{orderMoney(amount, finance.currency)}</dd>
                </div>)}
              </dl>
            </OrderDisclosure>}
            {financialRecords}
          </div>
          {order.fulfillmentModeChange && <p className={styles.fulfillmentChange}>
            {order.fulfillmentModeChange.reason === "DELIVERY_DECLINES_EXHAUSTED"
              ? "This order moved to Store pickup after two delivery windows were declined."
              : "This order moved to Store pickup after two unsuccessful delivery attempts."}
          </p>}
        </aside>
        {rings}
      </div>
      {archivedQuote}
      <div className={styles.records}>{children}</div>
    </div>
  </div>;
}

export function OrderSection({ id, title, children, borderless, split }: { id: string; title: string; children: ReactNode; borderless?: boolean; split?: boolean }) {
  return <section id={id} aria-labelledby={id + "-title"} className={cn(styles.recordSection, "scroll-mt-24", borderless && "border-t-0!", split && styles.splitSection)}>
    <h2 id={id + "-title"} className={styles.sectionTitle}>{title}</h2>
    {split ? <div className={styles.sectionContent}>{children}</div> : children}
  </section>;
}

export function OrderRingGallery({ children }: { children: ReactNode }) {
  return <section id="order-rings" aria-labelledby="order-rings-title" className={styles.ringPanel}>
    <h2 id="order-rings-title" className={styles.ringTitle}>Your <em>rings</em> <sup aria-hidden>{Children.count(children)}</sup></h2>
    <ul className={styles.ringPlates}>{children}</ul>
  </section>;
}

export function OrderRingRow({ itemNo, name, multiple, children, details, preview, materialName, review }: {
  itemNo: number; name: string; multiple: boolean; children?: ReactNode; details?: ReactNode;
  preview?: DesignPreviewDescriptor; materialName?: string; review?: string;
}) {
  return <li className={styles.ring}>
    <div className={cn(galleryStyles.media, styles.ringArt)} aria-hidden>
      <OrderRingThumbnail design={preview} materialName={materialName} exhibition className={styles.portrait} />
    </div>
    <div className={styles.ringCopy}>
      {(multiple || review) && <p className={styles.ringReference}>
        {multiple && `Ring ${String(itemNo).padStart(2, "0")}`}{multiple && review && " · "}{review}
      </p>}
      <h3>{name}</h3>
      {details && <p className={styles.ringMeta}>{details}</p>}
      {children && <div className={styles.ringActions}>{children}</div>}
    </div>
  </li>;
}

export function OrderDisclosure({ title, children, onOpen, defaultOpen = false, borderless = false, flush = false }: {
  title: string; children: ReactNode; onOpen?: () => void; defaultOpen?: boolean; borderless?: boolean; flush?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panel = useId();
  return <div className={flush ? styles.disclosureRow : borderless ? undefined : "border-b border-customer-border/30"}>
    <button type="button" aria-expanded={open} aria-controls={panel}
      className={cn(customerUi.disclosure, "flex w-full items-center justify-between gap-2 text-left hover:no-underline", flush ? styles.disclosureButton : "rounded-md px-2 hover:bg-customer-disabled/35")}
      onClick={() => { if (!open) onOpen?.(); setOpen(!open); }}>
      {title}<ChevronDown size={16} aria-hidden className={cn("shrink-0 motion-safe:transition-transform motion-safe:duration-200", open && "rotate-180")} />
    </button>
    <div id={panel} inert={!open} className={cn("grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-200",
      open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
      <div className="min-h-0 overflow-hidden"><div className={flush ? styles.disclosureContent : "px-2 pb-3"}>{children}</div></div>
    </div>
  </div>;
}

export function OrderDetailSkeleton({ back }: { back?: ReactNode } = {}) {
  return <div className={styles.detail}>
    <span role="status" className="sr-only">Loading order details…</span>
    <div className={styles.body}>
      <div className={styles.statusIntro}>
        <div className={styles.toolbar}>{back}</div>
        <div className={styles.stage} aria-hidden>
          <div className={styles.journeyScene}>
            <JourneyArc />
          </div>
          <div className={styles.loadingRing} />
        </div>
        <div className={styles.statusCopy} aria-hidden>
          <Skeleton className="h-4 w-56 max-w-full" />
          <Skeleton className="h-12 w-96 max-w-full rounded-lg sm:h-20" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
      </div>
    </div>
  </div>;
}
