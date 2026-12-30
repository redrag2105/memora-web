import { useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft, Fingerprint, Check } from "lucide-react";
import { orderMoney } from "@/components/account/orders/order-detail-layout";
import { scrollToPageTop } from "@/components/landing/lenis-scroll-bridge";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import { useStorefrontChromeScreen } from "@/components/ui/storefront-chrome-state";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { hasFingerprint } from "@/lib/orders/mainflow";
import type { DepositOrder } from "./checkout-deposit";
import s from "./deposit.module.css";

function Stamp() {
  return <div className={s.postage} aria-hidden>
    <svg viewBox="0 0 170 130" fill="none">
      <g transform="translate(72 5) rotate(5 44 55)">
        <rect x="1" y="1" width="86" height="108" fill="#1b364e" stroke="currentColor" strokeWidth="7" strokeDasharray="4 4" />
        <rect x="6" y="6" width="76" height="98" stroke="#dec69b" strokeWidth=".7" />
        <g stroke="#f6deaf" transform="translate(44 47)">
          {Array.from({ length: 8 }, (_, n) => <ellipse key={n} rx="27" ry="11.7" transform={`rotate(${n * 22.5})`} strokeWidth=".9" />)}
          <path d="M-4 0Q0 0 0-6Q0 0 4 0Q0 0 0 6Q0 0-4 0Z" fill="#f6deaf" />
        </g>
        <text x="45" y="93" textAnchor="middle" fontSize="9" fill="#f6deaf" letterSpacing="2">SÀI GÒN</text>
      </g>
      <g transform="rotate(-11 57 79)" stroke="#374551" opacity=".7">
        <circle cx="58" cy="81" r="27" />
        <circle cx="58" cy="81" r="23" />
        {[73, 79, 85, 91].map(y => <path key={y} d={`M1 ${y}q12 -6 24 0t24 0t24 0t24 0t24 0`} />)}
      </g>
    </svg>
  </div>;
}

function Envelope({ result, complete }: { result?: DepositOrder | null; complete: boolean }) {
  const pickup = result?.fulfillmentMode === "PICKUP";
  const delivery = result?.fulfillmentMode === "DELIVERY";
  const contact = result?.contact;
  const fingerprint = result?.items.some(item => hasFingerprint(item.service));
  return <div className={s.envelope} data-sealed={complete || undefined} aria-hidden={complete || !result || undefined}>
    <div className={s.bundle}>
      <div className={s.backing} />
      {!complete && <>
        <div className={s.inner} />
        <section className={s.paper} aria-label="Order summary">
          <Stamp />
          <span>{contact ? "Prepared for" : "Receiving method"}</span>
          <h2>{contact?.name || (pickup ? "Store pickup" : delivery ? "Home delivery" : "Your rings")}</h2>
          {contact && <p>{[contact.phone, contact.email].filter(Boolean).join(" · ")}</p>}
          {(pickup || delivery) && <p>
            {contact && <strong>{pickup ? "Store pickup" : "Home delivery"}</strong>}
            {contact?.address && <span>{contact.address}</span>}
            {pickup ? "We’ll let you know when your rings are ready for pickup."
              : "Choose a delivery date and time after your rings pass the final quality check."}
          </p>}
          {fingerprint && <p className={s.note}><Fingerprint aria-hidden />Visit Memora after your deposit to provide your fingerprint.</p>}
          <p className={s.note}><Check aria-hidden />The deposit covers 50% of the product total. {delivery ? "Delivery is included in the remaining balance." : "The balance is payable after the final quality check."}</p>
        </section>
      </>}
      <div className={s.front} />
      {complete && <><div className={s.flap} /><div className={s.seal} /></>}
      {!complete && <div className={s.insignia}><MemoraBrandLogo variant="gold" layout="stacked" decorative /></div>}
    </div>
  </div>;
}

export function DepositPresentation({ result, complete, back, locked, paid, remaining, thumbnail, children }: {
  result?: DepositOrder | null; complete: boolean; back: string | (() => void); locked?: boolean; paid?: number; remaining?: number;
  thumbnail: (item: DepositOrder["items"][number]) => ReactNode; children: ReactNode;
}) {
  useStorefrontChromeScreen(complete ? "checkout-complete" : "payment-processing");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!complete) return;
    heading.current?.focus({ preventScroll: true });
    scrollToPageTop();
  }, [complete]);

  const delivery = result?.fulfillmentMode === "DELIVERY";
  const fee = delivery ? result?.estimatedDeliveryFee : 0;
  const total = result?.productTotal;
  const amount = complete ? paid : result?.due;
  const balance = remaining ?? (total != null && amount != null ? total - amount + (fee ?? 0) : undefined);
  const money = (value: number | null | undefined) => value == null ? "Pending" : orderMoney(value, "VND");

  return <main className={s.page} aria-busy={result === undefined} data-checkout-layout="stationery" data-checkout-stage={complete ? "complete" : "review"}>
    <svg className={s.orbits} viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <g transform="rotate(-29 1120 545)" fill="none" stroke="currentColor">
        {Array.from({ length: 17 }, (_, n) =>
          <ellipse key={n} cx={1170 + 6 * n} cy={525 - n} rx={805 + n * 9} ry={281 + n * 13} strokeWidth=".72" />)}
        <ellipse cx="1150" cy="470" rx="996" ry="437" opacity=".75" strokeDasharray="3 7" />
        <ellipse cx="1180" cy="522" rx="975" ry="566" />
      </g>
    </svg>
    <header className={s.header}>
      {typeof back === "function"
        ? <button type="button" disabled={locked} onClick={back}><ArrowLeft size={17} aria-hidden />Edit details</button>
        : <Link href={back}><ArrowLeft size={17} aria-hidden />{complete ? "My orders" : "Back to cart"}</Link>}
      <MemoraBrandLogo variant="ocean" />
    </header>
    <div className={s.spread}>
      <div className={s.copy}>
        <div className={s.heading}>
          <p>{complete ? "Order" : "Checkout"} · {result?.reference || "Review & pay"}</p>
          <h1 tabIndex={-1} ref={heading}>{complete ? <>Deposit <em>received.</em></> : <>One last <em>look.</em></>}</h1>
        </div>
        {complete ? <div className={s.thanks}>
          <p>Thank you{result?.contact?.name && `, ${result.contact.name}`}. We’ve received your deposit{amount != null && <> of <strong>{money(amount)}</strong></>}.</p>
          {balance != null && <p>{remaining == null && delivery ? "Your estimated balance" : "Your remaining balance"} of <strong>{money(balance)}</strong>{fee == null && remaining == null ? " (excluding delivery)" : ""} is payable after the final quality check.</p>}
        </div> : result && <>
          <ul className={s.rings} aria-label="Order pieces">
            {result.items.map(item => <li key={item.id}>
              {item.design && <div className={s.ring}>{thumbnail(item)}</div>}
              <div><strong>{item.name}</strong><p>{item.metadata.join(" · ")}</p></div>
              {item.amount != null && <b>{money(item.amount)}</b>}
            </li>)}
          </ul>
          {delivery && <p className={s.freight}>Estimated delivery <b>{fee == null ? "To be confirmed" : money(fee)}</b></p>}
          <dl className={s.totals}>
            <div><dt>Product total</dt><dd>{money(total)}</dd></div>
            <div><dt>50% deposit</dt><dd>{money(amount)}</dd></div>
            <div><dt>{delivery ? fee == null ? "Before delivery fee" : "Est. balance" : "Balance"}</dt><dd>{money(balance)}</dd></div>
          </dl>
        </>}
        <div className={s.actions}>{children}</div>
      </div>
      <Envelope result={result} complete={complete} />
    </div>
  </main>;
}
