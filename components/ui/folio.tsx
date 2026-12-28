import type { ReactNode } from "react";
import { folioDocumentRows, type FolioDocument, type FolioLine } from "@/lib/ui/folio-document";
import { cn } from "@/lib/utils";
import { lunarCampaign } from "@/lib/ui/lunar-campaign";
import { MemoraBrandLogo } from "./memora-brand-logo";
import { PriceAmount } from "./price-amount";
import styles from "./folio.module.css";

export type FolioItem = {
  id: string;
  name: string;
  metadata: readonly string[];
  quantity: number;
  amount: number | null;
  lines?: readonly FolioLine[];
};

export function FolioSurface({ header, introduction, sidebar, sidebarLabel, checkout, children }: {
  header?: ReactNode; introduction?: ReactNode; sidebar?: ReactNode; sidebarLabel?: string; checkout?: boolean; children: ReactNode;
}) {
  return <div className={cn(styles.theme, styles.surface)} data-checkout-workspace={checkout ? "" : undefined}>
    <div className={styles.shell} data-split={sidebar ? "" : undefined} data-masthead={header ? "" : undefined}>
      {header && <div className={styles.masthead}>{header}</div>}
      {introduction && <div className={styles.introduction}>{introduction}</div>}
      {sidebar && <aside className={styles.sidebar} aria-label={sidebarLabel}>{sidebar}</aside>}
      <div className={styles.transaction}>{children}</div>
    </div>
  </div>;
}

export function FolioSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className={styles.section}><h2>{title}</h2>{children}</section>;
}

export function FolioPaper({ children, compact, presentation, studioReview }: {
  children: ReactNode; compact?: boolean; presentation?: "cart"; studioReview?: boolean;
}) {
  return <div className={cn(styles.theme, styles.paper)} data-compact={compact ? "" : undefined} data-presentation={presentation}
    data-studio-review-bill={studioReview || undefined}>{children}</div>;
}

export function FolioBillHeader({ title, count, reference, presentation, bagCount }: {
  title?: string; count?: number; reference?: string; presentation?: "cart"; bagCount?: number;
}) {
  return <header className={styles.billHeader}>
    {presentation !== "cart" && <MemoraBrandLogo size="sm" variant="ocean" />}
    {title && <h2 className={styles.billTitle}>{title}</h2>}
    {(count !== undefined || reference) && <div className={cn(styles.metadata, presentation === "cart" && styles.receiptMeta)}>
      {count !== undefined && <span>{presentation === "cart" ? `${count} of ${bagCount ?? count} ${(bagCount ?? count) === 1 ? "ring" : "rings"} selected`
        : `${count} ${count === 1 ? "piece" : "pieces"}`}</span>}
      {reference && <span>Reference {reference}</span>}
    </div>}
  </header>;
}

export function FolioBillItem({ item, thumbnail, detail, expanded }: {
  item: FolioItem; thumbnail?: ReactNode; detail?: ReactNode; expanded?: boolean;
}) {
  return <li className={styles.item} data-image={thumbnail ? "" : undefined}>
    {thumbnail && <div className={styles.image} aria-hidden="true">{thumbnail}</div>}
    <div>
      <h3>{item.name}</h3>
      {item.metadata.length > 0 && <p className={styles.metadata}>{item.metadata.join(" · ")}</p>}
      <div className={styles.line}><span>Qty {item.quantity}</span><PriceAmount className={styles.money} amount={item.amount} /></div>
      {detail}
      {expanded && item.lines && <dl className={styles.itemCharges}>
        {item.lines.map(({id, label, amount}) => <div className={styles.line} key={id}>
          <dt>{label}</dt><dd>{amount === 0 ? "Included" : <PriceAmount amount={amount} />}</dd>
        </div>)}
      </dl>}
    </div>
  </li>;
}

export function FolioBillTotals({ document, live, presentation }: { document: FolioDocument; live?: boolean; presentation?: "salon" }) {
  const rows = folioDocumentRows(document);
  const visibleRows = document.kind === "cart-estimate" && !document.preview
    ? rows.filter(({ id }) => id !== "subtotal") : rows;
  return <dl className={styles.totals} aria-live={live ? "polite" : undefined}>
    {visibleRows.map(({ id, label, amount, emphasis, unavailableLabel, zeroLabel, priceStyle }, index) => {
      const style = priceStyle ?? (presentation === "salon" && ["deposit", "due", "paid"].includes(id) ? "deposit"
        : presentation === "salon" && emphasis ? "total" : undefined);
      return <div key={`${id}:${index}`} className={styles.line} data-emphasis={emphasis ? "" : undefined} data-price-style={style}>
        <dt>{label}</dt><dd>{amount === 0 && zeroLabel ? zeroLabel :
          <PriceAmount key={document.kind === "cart-estimate" && id === "total" ? amount ?? "unavailable" : id}
            className={styles.money} amount={amount} fallback={unavailableLabel}
            variant={style ?? (emphasis ? "total" : "inline")} compactCurrency={style === "total" || style === "deposit"} />}</dd>
      </div>;
    })}
  </dl>;
}

type BillProducts = {
  items: readonly FolioItem[];
  thumbnail?: (item: FolioItem) => ReactNode;
  itemDetail?: (item: FolioItem) => ReactNode;
};
type ProductDisclosure = { id: string; expanded: boolean; onToggle: () => void };

export function FolioBillItems({ items, thumbnail, itemDetail, compact = false, productDisclosure }: BillProducts & {
  compact?: boolean; productDisclosure?: ProductDisclosure;
}) {
  const visible = compact ? items.slice(0, 2) : items;
  if (!visible.length) return null;
  return <div className={styles.productGroup} data-multiple={items.length > 1 ? "" : undefined}>
    {productDisclosure && <button type="button" className={styles.productToggle}
      aria-controls={productDisclosure.id} aria-expanded={productDisclosure.expanded} onClick={productDisclosure.onToggle}>
      {productDisclosure.expanded ? "Hide order items" : `View ${items.length} ${items.length === 1 ? "piece" : "pieces"}`}
    </button>}
    <ul id={productDisclosure?.id} className={styles.products}
      data-compact-hide={productDisclosure && !productDisclosure.expanded ? "" : undefined} aria-label="Ring details">
      {visible.map((item) => <FolioBillItem key={item.id} item={item} thumbnail={thumbnail?.(item)}
        detail={itemDetail?.(item)} expanded={!compact} />)}
    </ul>
    {visible.length < items.length && <p className={styles.metadata}>{items.length - visible.length} more in the full bill</p>}
  </div>;
}

export function FolioBill({ title, document, compact = false, productDisclosure, actions, presentation, cartItems, selectedCount, bagCount, ...products }: BillProducts & {
  title?: string; document: FolioDocument; compact?: boolean; actions?: ReactNode; productDisclosure?: ProductDisclosure;
  presentation?: "cart"; cartItems?: ReactNode; selectedCount?: number; bagCount?: number;
}) {
  const { items } = products;
  const reference = document.kind === "issued-invoice" ? document.invoiceReference
    : document.kind === "issued-receipt" ? document.receiptReference
      : "orderReference" in document ? document.orderReference : undefined;
  const cart = presentation === "cart";
  const cartPreview = document.kind === "cart-estimate" ? document.preview : undefined;
  const promotion = cart && Boolean(cartPreview?.campaignDiscount);
  return <FolioPaper compact={compact} presentation={presentation}>
    {promotion && <div className={styles.receiptCampaign}>
      <span>Lunar New Year offer <small>Pricing preview</small></span>
      <strong>−{lunarCampaign.proposedRate}%</strong>
    </div>}
    <FolioBillHeader title={title} count={selectedCount ?? (items.length || cart ? items.reduce((total, item) => total + item.quantity, 0) : undefined)}
      reference={reference} presentation={presentation} bagCount={bagCount} />
    {(document.kind === "checkout-preview" || cartPreview && !promotion) &&
      <p className={styles.metadata}>Development pricing preview</p>}
    {!cart && <FolioBillItems {...products} compact={compact} productDisclosure={productDisclosure} />}
    {cart && cartItems}
    <FolioBillTotals document={document} live={compact} />
    {actions && <div className={styles.actions}>{actions}</div>}
  </FolioPaper>;
}
