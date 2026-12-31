import { useRef, useState, type ReactNode } from "react";
import { PriceAmount } from "@/components/ui/price-amount";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ArrowUpRight, AudioLines, Check, ChevronRight, Clock3, Fingerprint, Gem, Layers, MoveHorizontal, PenLine, Wrench } from "lucide-react";
import type { BagQuote } from "@/lib/catalog/account-cart";
import bag from "./shopping-bag.module.css";
import { CheckoutRingThumbnail } from "./checkout-summary";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";

import styles from "./cart.module.css";

const updatedDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Ho_Chi_Minh",
});

export function CartItemCard({ draftId, targeted, name, preview, price, selected, onToggle, disableToggle, checkoutUnavailable, physical, services, actions, options, updatedAt, quote, children }: {
  draftId?: string; targeted?: boolean; name: string; preview?: DesignPreviewDescriptor; price: number | null; selected: boolean; onToggle?: () => void;
  disableToggle?: boolean; checkoutUnavailable?: boolean; physical: string[]; services: string[]; actions: ReactNode; options: ReactNode; updatedAt?: string; quote?: BagQuote; children?: ReactNode;
}) {
  const [panel, setPanel] = useState<"spec" | "quote">();
  const quoteTrigger = useRef<HTMLButtonElement | null>(null);
  const PersonalizationIcon = services[0] === "Fingerprint" ? Fingerprint : services[0] === "SoundWave" ? AudioLines : PenLine;
  const action = quote ? <button type="button" className={bag.review} aria-haspopup="dialog" onClick={event => {
    if (!panel) quoteTrigger.current = event.currentTarget;
    setPanel("quote");
  }}>
    Review quote <ArrowUpRight size={16} aria-hidden />
  </button> : actions;
  const split = name.lastIndexOf(" ");
  const thumbnail = <CheckoutRingThumbnail design={preview} materialName={physical[0]} />;
  return <article className={bag.row} id={draftId ? `bag-item-${draftId}` : undefined} tabIndex={targeted ? -1 : undefined}
    data-selected={selected || undefined}>
    <label className={bag.choose}>
      <input type="checkbox" checked={selected} aria-label={`Select ${[name, ...physical.slice(0, 2)].join(", ")}`}
        disabled={!onToggle || disableToggle} onChange={onToggle} />
      <Check size={16} strokeWidth={2.6} aria-hidden />
    </label>
    <div className={bag.photo}>{thumbnail}</div>
    <div className={bag.copy}>
      <span className={bag.type} data-custom={quote ? "" : undefined}>
        <svg aria-hidden viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="2">
          {quote ? <path d="M6 30C10 9 19 5 30 5C30 15 23 23 10 25L26 9M16 15V22L23 20M19 9V16L27 14M4 31Q9 28 16 30T32 27" /> :
          <path d="M18 3Q25 10 31 9V25Q24 26 18 33Q12 26 5 25V9Q11 10 18 3Z M10 21L8 13L15 17L18 10L21 17L28 13L26 21ZM11 24H25" />}
        </svg>{quote ? "Custom" : "Preset"}
      </span>
      <Dialog open={Boolean(panel)} onOpenChange={open => setPanel(open ? "spec" : undefined)}>
        <h3><DialogTrigger className={bag.inspect} aria-label={`View specifications for ${name}`}>
          {split > 0 ? <>{name.slice(0, split)} <em>{name.slice(split + 1)}</em></> : name}
          <ChevronRight size={17} aria-hidden />
        </DialogTrigger></h3>
        <p>{physical.slice(0, 2).join(" · ")}</p>
        <DialogContent className={bag.spec} overlayClassName={bag.veil} onCloseAutoFocus={event => {
          const trigger = quoteTrigger.current;
          quoteTrigger.current = null;
          if (trigger?.isConnected) {
            event.preventDefault();
            trigger.focus({ preventScroll: true });
          }
        }}>
          <div className={bag.sheet}>
            <div className={bag.art}>
              {thumbnail}
            </div>
            <div className={bag.facts}>
              <div className={bag.reference}>{quote ? "Custom" : "Preset"} <span>Shopping Bag</span></div>
              <DialogTitle>{panel === "quote" ? <>Your <em>quote</em></> : <>Ring <em>specifications</em></>}</DialogTitle>
              <DialogDescription>{name}</DialogDescription>
              {panel === "quote" && quote ? <QuoteDetails quote={quote} /> : <>
                <dl>
                  <div><dt><Layers strokeWidth={1.5} aria-hidden />Material</dt><dd>{physical[0]}</dd></div>
                  <div><dt><MoveHorizontal strokeWidth={1.5} aria-hidden />Ring size</dt><dd>{physical[1]?.replace(/^Size /, "")}</dd></div>
                  <div><dt><PersonalizationIcon strokeWidth={1.5} aria-hidden />Personalization</dt><dd>{services[0]}</dd></div>
                  <div><dt><Gem strokeWidth={1.5} aria-hidden />Gemstones</dt><dd>{physical[2]?.replace("gemstone", "stone") ?? "None"}</dd></div>
                  {services.length > 1 && <div><dt><Wrench strokeWidth={1.5} aria-hidden />Services</dt><dd>{services.slice(1).join(" · ")}</dd></div>}
                  {updatedAt && <div><dt><Clock3 strokeWidth={1.5} aria-hidden />Updated</dt><dd>{updatedDate.format(new Date(updatedAt))}</dd></div>}
                </dl>
                <div className={bag.actions}>{action}{options}</div>
              </>}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    <div className={bag.calls}>
      {price === null || price <= 0 ? <span>Estimate unavailable</span> :
        <PriceAmount amount={price} variant="display" compactCurrency className={bag.price} />}
      {action}
    </div>
    <div className={bag.notes}>
      {checkoutUnavailable && <p>Unavailable for checkout</p>}
      {children}
    </div>
  </article>;
}

export function CartCardSkeleton() {
  return <div aria-hidden className={styles.row}>
    <div className="grid size-11 place-items-center"><Skeleton className="size-5" /></div>
    <Skeleton className={styles.thumbnail + " aspect-square"} />
    <div className={styles.details + " grid min-h-18 content-start gap-2"}>
      <Skeleton className="h-6 w-40 max-w-full" />
      <Skeleton className="h-4 w-32 max-w-full" />
    </div>
    <Skeleton className={styles.itemPrice + " h-6 w-24 max-w-full"} />
    <Skeleton className={styles.itemActions + " h-8 w-36 max-w-full"} />
  </div>;
}

function QuoteDetails({ quote }: { quote: BagQuote }) {
  return <div className={bag.quote}>
    <p>{quote.explanation}</p>
    <dl>
      {quote.lines.map((line, i) => <div key={i}><dt>{line.label}</dt><dd><PriceAmount amount={line.amount} /></dd></div>)}
      <div><dt>Quoted price</dt><dd><PriceAmount amount={quote.amount} /></dd></div>
    </dl>
  </div>;
}
