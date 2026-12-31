"use client";

import { Children, createContext, useContext, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode, type Ref } from "react";
import { OrderTurntable } from "./order-turntable";
import { OrderSelect } from "./order-fields";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import type { z } from "zod";
import type { fulfillmentModeChangeSchema } from "@/lib/account-orders";
import { ArrowDown, ChevronLeft, ChevronRight, PenTool, Gem, ReceiptText, ChevronUp, ChevronDown, MessageCircle, Package, Truck } from "lucide-react";
import { useConciergeEntry } from "../concierge-entry";
import { ConciergeMascot } from "../concierge-mascot";
import { ReceivingCard } from "./receiving-card";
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
import styles from "./order-detail.module.css";

export const detailSection = "min-w-0 border-t border-customer-border/35 py-4";
export const orderTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export function OrderSupportActions({ children }: { children: ReactNode }) {
  const support = useStorefrontSupport();
  const concierge = useConciergeEntry();
  const contact = storeContactLink(support);
  const invitation = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const card = invitation.current;
    if (!card) return;
    const observer = new IntersectionObserver(([entry]) => {
      card.toggleAttribute("data-chat-visible", entry.isIntersecting);
    });
    observer.observe(card);
    return () => observer.disconnect();
  }, [support.consultation]);
  const chat = <><MessageCircle aria-hidden size={19} />{storefrontLinks.consultation.label}</>;
  return <>
    {support.consultation && <div ref={invitation} className={styles.invitation}>
      <ConciergeMascot expression="guiding" sizes="420px" className={styles.guide} />
      <div className={styles.invitationCopy}>
        <h3>Questions about <em>your order?</em></h3>
        <p>Ask about your ring, payments or what happens next.</p>
      </div>
      {concierge
        ? <button type="button" aria-haspopup="dialog" aria-expanded={concierge.open}
          onClick={event => concierge.show(event.currentTarget, "ai")}>{chat}</button>
        : <StorefrontLink href={storefrontLinks.consultation.href}>{chat}</StorefrontLink>}
    </div>}
    <div className="flex flex-wrap items-start gap-3
    [&>section]:w-full [&>section]:border-0 [&>section]:p-0
    sm:[&>section:has(>button):not(:has(>p,>form))]:w-auto
    [&>section>button]:min-h-11 [&>section>button]:w-full sm:[&>section>button]:w-48">
    {children}
    {contact && <StorefrontLink href={contact.href} className="inline-flex items-center gap-2">
      <MessageCircle aria-hidden size={17} />{contact.label}
    </StorefrontLink>}
    </div>
  </>;
}

export function orderMoney(amount: number, currency: string) {
  return new Intl.NumberFormat(currency === "VND" ? "vi-VN" : "en-GB", { style: "currency", currency }).format(amount);
}

type OrderHeading = { orderNo: string; status: string; createdAt: string; fulfillmentMode?: string | null;
  fulfillmentModeChange?: z.infer<typeof fulfillmentModeChangeSchema> | null };

export type OrderFinance = {
  label: string; amount: number; currency: string;
  breakdown?: { label: string; amount: number; ringNumber?: number }[]; paid?: number; remaining?: number; due?: number;
};

export function quoteFinance(quote: AccountQuoteSummary): OrderFinance {
  const { currency, totalAmount, subtotalAmount, deliveryAmount, adjustmentAmount } = quote;
  const breakdown = subtotalAmount + deliveryAmount + adjustmentAmount === totalAmount ? [
    { label: "Rings and services", amount: subtotalAmount },
    ...(deliveryAmount ? [{ label: "Delivery", amount: deliveryAmount }] : []),
    ...(adjustmentAmount ? [{ label: "Adjustment", amount: adjustmentAmount }] : []),
  ] : undefined;
  return { label: "Order total",
    amount: totalAmount, currency, breakdown };
}

const journey = [
  { label: "Deposit", statuses: ["AWAITING_P1"] },
  { label: "Fingerprint", statuses: ["DESIGN_IN_PROGRESS", "AWAITING_FINGERPRINT"] },
  { label: "Crafting", statuses: ["PRODUCTION_AUTHORIZED", "IN_PRODUCTION"] },
  { label: "Receiving", statuses: ["AWAITING_P3", "READY_FOR_FULFILLMENT", "READY_FOR_PICKUP", "WAITING_FOR_RESCHEDULE", "DELIVERY_FAILED", "READY_FOR_HANDOVER", "IN_TRANSIT", "OUT_FOR_DELIVERY"] },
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
  const steps = personalized ? journey : journey.filter(({ label }) => label !== "Fingerprint");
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

function initialRing(pieces: PreviewRing[]) {
  const initial = typeof window !== "undefined" && window.history.state?.previewRing;
  return pieces.find(piece => piece.itemNo === initial)?.itemNo ?? pieces[0]?.itemNo;
}

const pageSize = 3;

function ringOffset(pieces: PreviewRing[], itemNo: number) {
  return Math.max(0, Math.floor(pieces.findIndex(piece => piece.itemNo === itemNo) / pageSize)) * pageSize;
}

function OrderPortrait({ pieces, selected, setSelected }: {
  pieces: PreviewRing[]; selected: number; setSelected: (itemNo: number) => void;
}) {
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

const RingPage = createContext<{ offset: number; count: number; move: (offset: number) => void } | null>(null);
const SummaryPanels = createContext<{ active?: string | null; select: (id: string | null) => void } | null>(null);

function RingPager({ prices = false }: { prices?: boolean }) {
  const page = useContext(RingPage);
  if (!page || page.count <= pageSize) return null;
  const { offset, count, move } = page;
  const end = Math.min(offset + pageSize, count);
  const Previous = prices ? ChevronLeft : ChevronUp;
  const Next = prices ? ChevronRight : ChevronDown;
  return <div className={styles.pager}>
    <button type="button" aria-label={prices ? "Previous ring prices" : "Previous rings"}
      disabled={!offset} onClick={() => move(offset - pageSize)}><Previous aria-hidden size={17} /></button>
    <span aria-live={prices ? "off" : "polite"}>{prices && "Rings "}{offset + 1}–{end} <span>of {count}</span></span>
    <button type="button" aria-label={prices ? "Next ring prices" : "Next rings"}
      disabled={end === count} onClick={() => move(end)}><Next aria-hidden size={17} /></button>
  </div>;
}

function PriceBreakdown({ lines, currency, pieces }: {
  lines: NonNullable<OrderFinance["breakdown"]>; currency: string; pieces: PreviewRing[];
}) {
  const page = useContext(RingPage);
  const numbers = new Set(pieces.map(piece => piece.itemNo));
  const linked = new Set(lines.flatMap(line => line.ringNumber ? [line.ringNumber] : []));
  // Keep aggregate invoices and ambiguous lines intact. Their order is not a ring identifier.
  const paged = page && page.count > pageSize && linked.size === numbers.size && [...linked].every(n => numbers.has(n));
  const visible = paged && new Set(pieces.slice(page.offset, page.offset + pageSize).map(piece => piece.itemNo));
  return <>
    {paged && <RingPager prices />}
    <dl className={styles.breakdownItems}>
      {lines.map(({ label, amount, ringNumber }, index) => {
        if (visible && ringNumber && !visible.has(ringNumber)) return null;
        return <div key={index}>
          <dt>{ringNumber ? <em><span className="sr-only">Ring </span>{String(ringNumber).padStart(2, "0")}</em>
            : /delivery/i.test(label) && <Truck size={18} aria-hidden />}{label}</dt>
          <dd>{orderMoney(amount, currency)}</dd>
        </div>;
      })}
    </dl>
  </>;
}

export function OrderDetailLayout({ order, invoice, support, hasHandover, receiving, back, heading, priority, rings, children, financialRecords, archivedQuote, finance, statusTitle, personalized, pieces, nextAction, payment }: {
  order: OrderHeading; back: ReactNode; heading: Ref<HTMLHeadingElement>; priority?: ReactNode; rings?: ReactNode; children: ReactNode;
  invoice?: ReactNode; support?: ReactNode; hasHandover: boolean; receiving?: ReactNode; financialRecords?: ReactNode; archivedQuote?: ReactNode; finance?: OrderFinance; statusTitle?: string; personalized?: boolean;
  pieces: PreviewRing[]; nextAction?: string; payment?: ReactNode;
}) {
  const [selected, select] = useState(() => initialRing(pieces));
  const [start, move] = useState(() => ringOffset(pieces, selected));
  const offset = Math.min(start, Math.max(0, Math.floor((pieces.length - 1) / pageSize) * pageSize));
  const [active, selectPanel] = useState<string | null>();
  const status = orderCustomerStatus(order.status);
  const note = orderStageNote(order.status);
  const paidShare = finance?.paid !== undefined && finance.amount > 0 && finance.paid >= 0 && finance.paid <= finance.amount
    ? finance.paid / finance.amount : undefined;
  const title = statusTitle ?? status.label;
  const split = title.lastIndexOf(" ") + 1;
  const statusCopy = useRef<HTMLDivElement>(null);
  const priorityPanel = useRef<HTMLDivElement>(null);
  const hasPriority = Boolean(priority);
  useEffect(() => {
    const targets = [statusCopy.current, priorityPanel.current];
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.toggleAttribute("data-order-action-visible", entry.isIntersecting);
    });
    for (const target of targets) if (target) observer.observe(target);
    return () => {
      observer.disconnect();
      for (const target of targets) if (target) target.removeAttribute("data-order-action-visible");
    };
  }, [hasPriority]);
  const destination = priority ? "order-next" : hasHandover ? "order-handover" : "order-overview";
  return <div className={styles.detail} data-order-detail>
    <div className={styles.body}>
      <header className={styles.statusIntro} data-order-scene-ready>
        <div className={styles.toolbar}>
          {back}
        </div>
        <div className={styles.stage}>
          {personalized !== undefined && <OrderJourney code={order.status} personalized={personalized} />}
          <OrderPortrait pieces={pieces} selected={selected} setSelected={itemNo => {
            select(itemNo);
            move(ringOffset(pieces, itemNo));
          }} />
        </div>
        <div ref={statusCopy} className={styles.statusCopy}>
          <p className={styles.meta}><span className="wrap-anywhere tabular-nums">{order.orderNo}</span>
            <time dateTime={order.createdAt}>{galleryOrderDate.format(new Date(order.createdAt))}</time></p>
          <h1 ref={heading} tabIndex={-1} className={styles.statusTitle} data-long={title.length > 18}>{title.slice(0, split)}<em>{title.slice(split)}</em></h1>
          {payment && <div className={styles.settlement}>{payment}</div>}
          {!payment && note && <p className={styles.note}>{note}</p>}
          {(!payment || priority) && <button type="button" className={styles.nextAction} onClick={() => jumpToSection(destination)}>
            {nextAction ?? "View details"}
            <ArrowDown size={18} aria-hidden />
          </button>}
        </div>
      </header>
      {priority && <div ref={priorityPanel} className={styles.priority} id="order-next" tabIndex={-1}>{priority}</div>}
      <RingPage.Provider value={{ offset, count: pieces.length, move }}>
        <div className={styles.overview} id="order-overview" tabIndex={-1}>
          {rings}
          <div className={styles.paper}>
            <aside tabIndex={-1} id="order-payments" className={styles.summary} aria-labelledby="order-summary-title">
              <div className={styles.receiptBody}>
                <div className={styles.summaryHeading}>
                  <h2 id="order-summary-title" className={styles.summaryTitle}>Order <em>summary</em></h2>
                </div>
                {!finance && !invoice && <p className={styles.noTotal}>No order total is available yet.</p>}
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
                    {finance.due !== undefined && <div className={styles.financeBalance}><dt>{order.status === "AWAITING_P1" ? "50% deposit" : "Due now"}</dt><dd className="tabular-nums">{orderMoney(finance.due, finance.currency)}</dd></div>}
                  </dl>)}
                <SummaryPanels.Provider value={{ active, select: selectPanel }}>
                  <div className={styles.financialControls} onKeyDown={event => {
                    if (event.key !== "Escape" || event.defaultPrevented) return;
                    const trigger = event.currentTarget.querySelector<HTMLButtonElement>("button[aria-expanded=true]");
                    if (trigger) {
                      event.preventDefault();
                      trigger.focus({ preventScroll: true });
                      selectPanel(null);
                    }
                  }}>
                    {!!finance?.breakdown?.length && <OrderDisclosure title="Price breakdown" flush>
                      <PriceBreakdown lines={finance.breakdown} currency={finance.currency} pieces={pieces} />
                    </OrderDisclosure>}
                    {financialRecords}
                  </div>
                </SummaryPanels.Provider>
              </div>
              {invoice}
            </aside>
          </div>
        </div>
      </RingPage.Provider>
      {archivedQuote}
      <div className={styles.records}>
        {children}
        <ReceivingCard order={order} balanceDue={(finance?.remaining ?? finance?.due ?? 0) > 0}>
          {receiving}
        </ReceivingCard>
        {support}
      </div>
    </div>
  </div>;
}

export function OrderSection({ id, title, children, borderless, split }: { id: string; title: string; children: ReactNode; borderless?: boolean; split?: boolean }) {
  return <section id={id} aria-labelledby={id + "-title"} className={cn(styles.recordSection, "scroll-mt-24", borderless && "border-t-0!")}>
    <h2 id={id + "-title"} className={styles.sectionTitle}>{title}</h2>
    {split ? <div className={styles.sectionContent}>{children}</div> : children}
  </section>;
}

const LiveTray = createContext(false);

export function OrderRingGallery({ children }: { children: ReactNode }) {
  const offset = useContext(RingPage)?.offset ?? 0;
  const items = Children.toArray(children);
  const tray = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const hasItems = items.length > 0;
  useEffect(() => {
    if (!tray.current || near) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setNear(true);
        observer.disconnect();
      }
    }, { rootMargin: "280px 0px" });
    observer.observe(tray.current);
    return () => observer.disconnect();
  }, [hasItems, near]);
  // Retain just the outgoing group until its exit ends. A reversal reuses the
  // keyed page, and a rapid jump never accumulates hidden interactive controls.
  const [slide, setSlide] = useState<{ current: number; leaving?: number }>({ current: offset });
  if (slide.current !== offset) {
    setSlide({ current: offset, leaving: prefersReducedMotion() ? undefined : slide.current });
  }
  if (!items.length) return null;
  const pages = slide.leaving === undefined ? [offset] : [slide.leaving, offset];
  return <section id="order-rings" aria-labelledby="order-rings-title" className={styles.ringPanel}>
    <div className={styles.trayHeader}>
      <h2 id="order-rings-title" className={styles.ringTitle}>Your <em>rings</em> <sup aria-hidden>{items.length}</sup></h2>
    </div>
    <div ref={tray} className={styles.ringDeck}>
      <RingPager />
      <div className={styles.ringWindow} data-paged={items.length > pageSize}
        data-direction={slide.leaving === undefined ? undefined : offset > slide.leaving ? "up" : "down"}>
        {pages.map(start => <ul key={start} inert={start !== offset} className={styles.ringPlates}
          onAnimationEnd={event => {
            if (event.target === event.currentTarget && start === offset) setSlide({ current: offset });
          }}>
          {/* Keep the outgoing canvases until the slide ends. The incoming
              group uses the matching posters during motion, then shares the
              hero's catalog cache and GLTFLoader geometry, not its camera. */}
          <LiveTray.Provider value={near && start === (slide.leaving ?? offset)}>
            {items.slice(start, start + pageSize)}
          </LiveTray.Provider>
        </ul>)}
      </div>
    </div>
  </section>;
}

export function OrderRingRow({ itemNo, name, multiple, children, details, preview, materialName, review }: {
  itemNo: number; name: string; multiple: boolean; children?: ReactNode; details?: ReactNode;
  preview?: DesignPreviewDescriptor; materialName?: string; review?: string;
}) {
  const live = useContext(LiveTray);
  const poster = <OrderRingThumbnail design={preview} materialName={materialName} exhibition className={styles.portrait} />;
  return <li className={styles.ring}>
    <div className={styles.ringArt}>
      {live && preview ? <OrderTurntable number={itemNo} ring={{ templateName: name, materialName, preview }}
        fallbackArtwork={() => poster} /> : poster}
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
  const [expanded, setExpanded] = useState(defaultOpen);
  const panels = useContext(SummaryPanels);
  const panel = useId();
  const open = panels?.active === undefined ? expanded : panels.active === panel;
  return <div className={flush ? styles.disclosureRow : borderless ? undefined : "border-b border-customer-border/30"}>
    <button type="button" aria-expanded={open} aria-controls={panel}
      className={cn(customerUi.disclosure, "flex w-full items-center justify-between gap-2 text-left hover:no-underline", flush ? styles.disclosureButton : "rounded-md px-2 hover:bg-customer-disabled/35")}
      onClick={() => {
        if (!open) onOpen?.();
        if (panels) panels.select(open ? null : panel);
        else setExpanded(!open);
      }}>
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
