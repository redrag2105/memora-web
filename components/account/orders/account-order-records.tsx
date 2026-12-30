import { engravingNames } from "@/lib/orders/mainflow";
import { useId, type ReactNode } from "react";
import { ArrowUpRight, Check, ChevronDown, Clock3, CircleAlert, type LucideIcon } from "lucide-react";
import { ConsentWithdrawal } from "@/components/account/consent-withdrawal";
import { OrderPayOsPayment, type PaymentConfirmation } from "@/components/account/order-pay-os-payment";
import type { AccountOrderView } from "@/lib/account-orders";
import { orderCustomerStatus } from "@/lib/orders/order-customer-status";
import { OrderDisclosure, orderMoney as money, orderTime } from "./order-detail-layout";
import styles from "./order-detail.module.css";
import { actionClass } from "./order-actions";
export { actionClass, primaryAction, secondaryAction } from "./order-actions";

export const orderDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });
export { orderTime } from "./order-detail-layout";
const knownLabels = new Map(Object.entries({
  DELIVERY: "Home delivery", PICKUP: "Store pickup", PAYOS: "PayOS",
  P1: "Deposit", DEPOSIT_P1: "Deposit",
  P3: "Balance", FINAL_P3: "Balance", FULL_PAYMENT: "Full payment",
  DRAFT: "Draft", READY_FOR_REVIEW: "Ready to send", SUBMITTED: "Submitted", IN_REVIEW: "Submitted",
  MANAGER_APPROVED: "Submitted", CHANGES_REQUESTED: "Check fingerprint status", DISCARDED: "Discarded draft",
}));
export const personalizationLabels = {
  ...engravingNames,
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

export function NextPayment({ orderId, record, refresh, deliveryHold, emphasized = true, onPaymentConfirmed }: {
  orderId: string; record: AccountOrderView["nextPayment"]; deliveryHold?: { date: string; payBy: string }; refresh: () => void; emphasized?: boolean;
  onPaymentConfirmed?: (payment: PaymentConfirmation) => void;
}) {
  if (record.state === "absent" || (record.state === "ready" && record.value.amountDue <= 0)) return null;
  if (record.state === "ready" && record.value.canPay && record.value.currency === "VND") {
    return <OrderPayOsPayment key={orderId} scope="account" orderId={orderId} due={record.value} deliveryHold={deliveryHold}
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
    paymentMethod?: string | null; receiptNo?: string | null; requestedAt: string; completedAt?: string | null }[];
  openPayment: (id: string) => void;
}) {
  const group = useId();
  const time = (p: (typeof payments)[number]) => Date.parse(p.completedAt ?? p.requestedAt);
  const sorted = [...payments].sort((a, b) => time(b) - time(a));
  return <ul className={styles.paymentRows}>{sorted.map((payment, index) => {
    const stage = label(payment.paymentStage);
    const amount = money(payment.amount, payment.currency);
    const status = payment.status === "SUCCEEDED" ? payment.transactionType === "REFUND" ? "Refunded" : "Paid" : label(payment.status);
    const date = payment.completedAt ?? payment.requestedAt;
    const Icon = payment.status === "SUCCEEDED" ? Check : payment.status === "FAILED" ? CircleAlert : Clock3;
    const paid = status === "Paid";
    const title = paid && stage === "Deposit" ? "Deposit paid" : paid && stage === "Balance" ? "Balance paid"
      : `${payment.transactionType === "REFUND" ? "Refund" : stage} · ${status}`;
    return <li key={payment.id}>
      <details name={group} open={index === 0}>
        <summary className={styles.paymentRow}>
          <span className={styles.paymentMark} data-status={payment.status}><Icon size={19} aria-hidden /></span>
          <span className={styles.paymentLabel}>
            <strong>{title}</strong>
            <time dateTime={date}>{orderTime.format(new Date(date))}</time>
          </span>
          <strong className={styles.paymentValue}>{amount}</strong>
          <ChevronDown aria-hidden size={16} />
        </summary>
        <div className={styles.paymentDetail}>
          {payment.paymentMethod && <p>Payment method <strong>{label(payment.paymentMethod)}</strong></p>}
          {payment.receiptNo && <p>Receipt number <strong>{payment.receiptNo}</strong></p>}
          <button type="button" aria-haspopup="dialog" aria-label={`View transaction for ${stage}, ${amount}, ${status}, ${orderTime.format(new Date(date))}`}
            onClick={() => openPayment(payment.id)}>
            {payment.receiptNo ? "View receipt" : "View transaction"} <ArrowUpRight aria-hidden size={16} />
          </button>
        </div>
      </details>
    </li>;
  })}</ul>;
}

export function OrderRecords({ result, openPayment, refresh, group }: {
  result: AccountOrderView; openPayment: (transactionId: string) => void;
  refresh: () => void; group: "personalization" | "payments";
}) {
  if (group === "payments") return <>
      <OrderDisclosure title="Transactions" flush>
        {result.payments.state === "ready" ? (result.payments.value.length
          ? <PaymentActivityRows payments={result.payments.value} openPayment={openPayment} />
          : <p>No transactions are listed for this order.</p>) :
          <div className="text-sm">Payment activity is temporarily unavailable. <button type="button" className={actionClass} onClick={refresh}>Retry</button></div>}
      </OrderDisclosure>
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
