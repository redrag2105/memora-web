import type { ReactNode } from "react";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { ConsentWithdrawal } from "@/components/account/consent-withdrawal";
import { OrderPayOsPayment, type PaymentConfirmation } from "@/components/account/order-pay-os-payment";
import type { AccountOrderView } from "@/lib/account-orders";
import type { AccountQuoteSummary } from "@/lib/account-order-quote";
import { orderCustomerStatus } from "@/lib/orders/order-customer-status";
import { OrderDisclosure, orderMoney as money, orderTime } from "./order-detail-layout";
import styles from "./order-detail.module.css";
import { actionClass } from "./order-actions";
import { QuoteReviewButton } from "./order-quote-review";
export { actionClass, primaryAction, secondaryAction } from "./order-actions";

export const orderDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });
export { orderTime } from "./order-detail-layout";
const knownLabels = new Map(Object.entries({
  DELIVERY: "Home delivery", PICKUP: "Store pickup", PAYOS: "PayOS",
  P1: "Initial payment", DEPOSIT_P1: "Initial payment", P2: "Production payment", MILESTONE_P2: "Production payment",
  P3: "Final payment", FINAL_P3: "Final payment", FULL_PAYMENT: "Full payment",
  DRAFT: "Draft", READY_FOR_REVIEW: "Ready to send", SUBMITTED: "Awaiting review", IN_REVIEW: "Under review",
  MANAGER_APPROVED: "Approved by Memora", CHANGES_REQUESTED: "Changes requested", DISCARDED: "Discarded draft",
}));
export const personalizationLabels = {
  FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave",
  FINGERPRINT_PROCESSING: "Fingerprint", SOUNDWAVE_PROCESSING: "SoundWave",
};

function ringScope(count: number) {
  if (count === 0) return "No rings linked";
  return `${count} ${count === 1 ? "ring" : "rings"}`;
}

export function label(code: string) {
  return orderCustomerStatus(code).tab !== undefined ? orderCustomerStatus(code).label :
    knownLabels.get(code) ?? code.toLowerCase().replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
}


export function Info({ caption, children }: { caption: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="font-medium">{caption}</dt><dd className="mt-1 wrap-anywhere">{children}</dd></div>;
}

export function OrderRecordGroup({ title, icon: Icon, children }: {
  title: string; icon: LucideIcon; children: ReactNode;
}) {
  return <div className={styles.recordGroup}>
    <h3 className={styles.recordTitle}>
      <span className={styles.recordIcon}><Icon size={19} aria-hidden /></span>{title}
    </h3>
    {children}
  </div>;
}

function Records<T>({ title, record, children, defaultOpen }: {
  title: string;
  record: { state: "ready"; value: T } | { state: "absent" | "unavailable" };
  children: (value: T) => ReactNode;
  defaultOpen?: boolean;
}) {
  if (record.state === "absent" || (record.state === "ready" && Array.isArray(record.value) && record.value.length === 0)) return null;
  const content = record.state === "unavailable" ? <p className="mt-2 text-sm">This section is temporarily unavailable.</p>
    : record.state === "ready" && children(record.value);
  return <OrderDisclosure title={title} defaultOpen={defaultOpen} borderless>{content}</OrderDisclosure>;
}

export function NextPayment({ orderId, record, refresh, emphasized = true, onPaymentConfirmed }: {
  orderId: string; record: AccountOrderView["nextPayment"]; refresh: () => void; emphasized?: boolean;
  onPaymentConfirmed?: (payment: PaymentConfirmation) => void;
}) {
  if (record.state === "absent" || (record.state === "ready" && record.value.amountDue <= 0)) return null;
  if (record.state === "ready" && record.value.canPay && record.value.currency === "VND") {
    return <OrderPayOsPayment key={orderId} scope="account" orderId={orderId} due={record.value}
      emphasized={emphasized} onAccessExpired={refresh} onOrderUpdated={refresh} onPaymentConfirmed={onPaymentConfirmed} />;
  }
  return (
    <section className={emphasized ? "border-t border-ring-accent/70 bg-ring-background-warm px-4 py-4 sm:px-5" : "border-t border-customer-border/35 py-4"}>
      <h2 className="font-serif text-2xl font-semibold">Next payment</h2>
      {record.state === "ready" ? (
        <>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <Info caption="Payment stage">{label(record.value.stage)}</Info>
            <Info caption="Amount due">{money(record.value.amountDue, record.value.currency)}</Info>
            <Info caption="Amount credited">{money(record.value.paidAmount, record.value.currency)}</Info>
            {record.value.expiresAt && <Info caption="Payment deadline"><time dateTime={record.value.expiresAt}>{orderTime.format(new Date(record.value.expiresAt))}</time> (Vietnam time)</Info>}
            {record.value.pendingAttempt && <Info caption="Payment status">A payment is already in progress</Info>}
          </dl>
          <p className="mt-3 text-sm">Online payment is currently unavailable for this stage.</p>
        </>
      ) : <>
        <p className="mt-2 text-sm" role="status">The current payment amount is temporarily unavailable.</p>
        <button type="button" className={actionClass} onClick={refresh}>Refresh order</button>
      </>}
    </section>
  );
}

export function PaymentActivityRows({ payments, openPayment }: {
  payments: { id: string; paymentStage: string; transactionType?: string; status: string; amount: number; currency: string;
    requestedAt: string; completedAt?: string | null }[];
  openPayment: (id: string) => void;
}) {
  return <ul className={styles.paymentRows}>{payments.map((payment) => {
    const stage = label(payment.paymentStage);
    const amount = money(payment.amount, payment.currency);
    const status = payment.status === "SUCCEEDED" ? payment.transactionType === "REFUND" ? "Refunded" : "Paid" : label(payment.status);
    const date = payment.completedAt ?? payment.requestedAt;
    return <li key={payment.id}>
      <button type="button" aria-haspopup="dialog" className={styles.paymentRow} aria-label={`View transaction for ${stage}, ${amount}, ${status}, ${orderTime.format(new Date(date))}`}
        onClick={() => openPayment(payment.id)}>
        <span className={styles.paymentLabel}>
          <strong>{stage}{payment.transactionType && payment.transactionType !== "PAYMENT" && ` · ${label(payment.transactionType)}`}</strong>
          <time dateTime={date}>{orderTime.format(new Date(date))}</time>
        </span>
        <span className={styles.paymentValue}>
          <strong className="tabular-nums">{amount}</strong>
          <span className={styles.paymentState} data-status={payment.status}>{status}</span>
        </span>
        <ArrowUpRight aria-hidden size={17} />
      </button>
    </li>;
  })}</ul>;
}

export function OrderQuoteHistory({ quotes, unavailable, reviewedQuote, disabled }: {
  quotes: AccountQuoteSummary[]; unavailable?: boolean; reviewedQuote?: { id: string; versionNo: number }; disabled?: boolean;
}) {
  if (!quotes.length && !unavailable) return null;
  return <OrderDisclosure title="Quote history" flush defaultOpen={quotes.some(({ id }) => id === reviewedQuote?.id)}>
    {unavailable ? <p className="text-sm">Quotes are temporarily unavailable.</p> :
      <ul className={styles.quoteHistory}>
        {quotes.map((quote) => <li key={quote.id}>
          <div className="min-w-0 wrap-anywhere">
            <p className="font-semibold">{quote.quoteNo} · Version {quote.versionNo}</p>
            <p className="text-customer-muted">{label(quote.status)} · <span className="tabular-nums">{money(quote.totalAmount, quote.currency)}</span></p>
          </div>
          <QuoteReviewButton quote={quote} reviewedQuote={reviewedQuote} disabled={disabled} className={actionClass}
            label={`View quote ${quote.quoteNo}, version ${quote.versionNo}`}>View quote</QuoteReviewButton>
        </li>)}
      </ul>}
  </OrderDisclosure>;
}

export function OrderRecords({ result, openPayment, refresh, group, excludedQuote, reviewedQuote }: {
  result: AccountOrderView; openPayment: (transactionId: string) => void;
  reviewedQuote?: { id: string; versionNo: number };
  refresh: () => void; group: "personalization" | "payments"; excludedQuote?: string;
}) {
  if (group === "payments") return <>
    {(result.payments.state === "unavailable" || (result.payments.state === "ready" && result.payments.value.length > 0)) &&
      <OrderDisclosure title="Transactions" flush>
        {result.payments.state === "ready" ? <PaymentActivityRows payments={result.payments.value} openPayment={openPayment} /> :
          <div className="text-sm">Payment activity is temporarily unavailable. <button type="button" className={actionClass} onClick={refresh}>Retry</button></div>}
      </OrderDisclosure>}
    <OrderQuoteHistory quotes={result.quotes.state === "ready" ? result.quotes.value.filter(({ id }) => id !== excludedQuote) : []}
      unavailable={result.quotes.state === "unavailable"} reviewedQuote={reviewedQuote} />
  </>;
  return (
    <div className="grid min-w-0 gap-2.5 empty:hidden">
      {group === "personalization" && <><Records title="Personalization consent" record={result.consents} defaultOpen>
        {(consents) => (
          <ul className="mt-2 grid divide-y divide-ring-primary/12">
            {consents.map((consent, index) => (
              <li key={consent.withdrawal?.proof ?? index} className="py-3 text-sm">
                <p className="font-medium">{personalizationLabels[consent.consentType]} · {label(consent.status)} · {ringScope(consent.ringCount)}</p>
                <p className="mt-1 text-ring-primary/75">Accepted {orderTime.format(new Date(consent.acceptedAt))}</p>
                {consent.revokedAt && <p className="mt-1 text-ring-primary/75">Revoked {orderTime.format(new Date(consent.revokedAt))}</p>}
                {consent.withdrawal && <ConsentWithdrawal orderId={result.order.id} review={consent.withdrawal} refresh={refresh} />}
              </li>
            ))}
          </ul>
        )}
      </Records>
      <Records title="Personalization sources" record={result.personalizationSources}>
        {(sources) => (
          <ul className="mt-2 grid divide-y divide-ring-primary/12">
            {sources.map((source, index) => (
              <li key={index} className="py-3 text-sm">
                <p className="font-medium">{personalizationLabels[source.sourceType]} · {source.status === "ACCEPTED" ? "Uploaded" : label(source.status)} · {ringScope(source.ringCount)}</p>
                {source.acceptedAt && <p className="mt-1 text-ring-primary/75">Received {orderTime.format(new Date(source.acceptedAt))}</p>}
              </li>
            ))}
          </ul>
        )}
      </Records></>}
    </div>
  );
}

export function OrderConfirmations({ record }: { record: AccountOrderView["confirmations"] }) {
  if (record.state !== "ready") return <p>Confirmation history is temporarily unavailable.</p>;
  return <ul className="grid gap-3">
    {record.value.map((confirmation) => <li key={confirmation.id} className="text-sm wrap-anywhere">
      <p className="font-semibold">{confirmation.quoteNo} · {label(confirmation.status)}</p>
      <p>Confirmed {orderTime.format(new Date(confirmation.confirmedAt))}</p>
      {confirmation.invalidatedAt && <p>Invalidated {orderTime.format(new Date(confirmation.invalidatedAt))}</p>}
    </li>)}
  </ul>;
}
