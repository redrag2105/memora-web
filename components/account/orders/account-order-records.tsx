import type { ReactNode } from "react";
import { AccountDocumentDownload } from "@/components/account/account-document-download";
import { ConsentWithdrawal } from "@/components/account/consent-withdrawal";
import type { AccountOrderView } from "@/lib/account-orders";
import { orderCustomerStatus } from "@/lib/orders/order-customer-status";
import { OrderDisclosure, orderMoney as money } from "./order-detail-layout";
import { actionClass, primaryAction } from "./order-actions";
import { openOrderTask } from "./order-gallery-navigation";
export { actionClass, primaryAction } from "./order-actions";

export const orderDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });
export const orderTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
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

function LineItems({ items, currency }: {
  items: { componentType: string; description?: string | null; quantity: number; unitAmount: number; lineAmount: number }[];
  currency: string;
}) {
  return items.length > 0 && (
    <ul className="mt-3 grid divide-y divide-ring-primary/12 border-y border-ring-primary/12">
      {items.map((item, index) => (
        <li key={index} className="flex flex-wrap items-start justify-between gap-x-5 gap-y-1 py-2 text-sm">
          <div className="min-w-0 wrap-anywhere">
            {item.description ?? label(item.componentType)}
            <span className="block text-ring-primary/75">{item.quantity} × {money(item.unitAmount, currency)}</span>
          </div>
          <span className="shrink-0 font-medium">{money(item.lineAmount, currency)}</span>
        </li>
      ))}
    </ul>
  );
}

function Records<T>({ title, record, empty, children }: {
  title: string;
  record: { state: "ready"; value: T } | { state: "absent" | "unavailable" };
  empty: string;
  children: (value: T) => ReactNode;
}) {
  return (
    <OrderDisclosure title={title}>
      {record.state === "unavailable" ? <p className="mt-2 text-sm">This section is temporarily unavailable.</p>
        : record.state === "ready" && (!Array.isArray(record.value) || record.value.length) ? children(record.value)
        : <p className="mt-2 text-sm">{empty}</p>}
    </OrderDisclosure>
  );
}

export function NextPayment({ record, refresh, emphasized = true }: {
  record: AccountOrderView["nextPayment"]; refresh: () => void; emphasized?: boolean;
}) {
  if (record.state === "absent") return null;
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
          {record.value.amountDue > 0 && !record.value.canPay && (
            <p className="mt-3 text-sm">Payment is currently unavailable for this stage.</p>
          )}
          {record.value.amountDue > 0 && record.value.canPay && record.value.currency === "VND" && (
            <button type="button" className={`${emphasized ? primaryAction : actionClass} mt-3`} onClick={() => openOrderTask("payment")}>
              Review payment
            </button>
          )}
        </>
      ) : <>
        <p className="mt-2 text-sm" role="status">The current payment amount is temporarily unavailable.</p>
        <button type="button" className={actionClass} onClick={refresh}>Refresh order</button>
      </>}
    </section>
  );
}

export function OrderRecords({ result, openReceipt, openPayment, refresh, group, excludedQuote }: {
  result: AccountOrderView; openReceipt: (transactionId: string) => void; openPayment: (transactionId: string) => void;
  refresh: () => void; group: "personalization" | "payments" | "documents"; excludedQuote?: string;
}) {
  const quotes = result.quotes.state === "ready"
    ? { ...result.quotes, value: result.quotes.value.filter(({ id }) => id !== excludedQuote) } : result.quotes;
  return (
    <div className="min-w-0">
      {group === "personalization" && <><Records title="Personalization consent" record={result.consents} empty="No consent records are available.">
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
      <Records title="Personalization sources" record={result.personalizationSources} empty="No personalization sources are available.">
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
      {group === "payments" && !(excludedQuote && quotes.state === "ready" && !quotes.value.length) &&
        <Records title="Quote history" record={quotes} empty="No published quotes are available.">
        {(quotes) => (
          <ul className="mt-2 grid divide-y divide-ring-primary/12">
            {quotes.map((quote) => (
              <li key={quote.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm wrap-anywhere">{quote.quoteNo} · Version {quote.versionNo} · {label(quote.status)}</p>
                  <button type="button" className={actionClass} onClick={() => openOrderTask("quote", quote)}>View quote</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Records>}
      {group === "documents" && <Records title="Final confirmations" record={result.confirmations} empty="No final confirmations are available.">
        {(confirmations) => (
          <ul className="mt-2 grid divide-y divide-ring-primary/12">
            {confirmations.map((confirmation) => (
              <li key={confirmation.id} className="py-3 text-sm wrap-anywhere">
                <p className="font-medium">{confirmation.quoteNo} · {label(confirmation.status)}</p>
                <p className="mt-1 text-ring-primary/75">Confirmed {orderTime.format(new Date(confirmation.confirmedAt))}</p>
                {confirmation.invalidatedAt && <p className="mt-1 text-ring-primary/75">Invalidated {orderTime.format(new Date(confirmation.invalidatedAt))}</p>}
              </li>
            ))}
          </ul>
        )}
      </Records>}
      {group === "payments" && <Records title="Payment activity" record={result.payments} empty="No payment transactions are available.">
        {(payments) => (
          <ul className="mt-2 grid divide-y divide-ring-primary/12">
            {payments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                <div className="min-w-0 wrap-anywhere">
                  <p className="font-medium">{label(payment.paymentStage)} · {label(payment.transactionType)} · {label(payment.status)}</p>
                  <p className="mt-1 text-ring-primary/75">{money(payment.amount, payment.currency)} · {orderTime.format(new Date(payment.completedAt ?? payment.requestedAt))}</p>
                  {payment.paymentMethod && <p className="mt-1 text-ring-primary/75">{label(payment.paymentMethod)}</p>}
                  {payment.receiptNo && <p className="mt-1 text-ring-primary/75">Receipt {payment.receiptNo}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={actionClass} onClick={() => openPayment(payment.id)}>View payment details</button>
                  {payment.status === "SUCCEEDED" && payment.transactionType === "PAYMENT" && payment.amount > 0 && (
                    <button type="button" className={actionClass} onClick={() => openReceipt(payment.id)}>View receipt</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Records>}
      {group === "documents" && <Records title="Invoice summary" record={result.invoice} empty="An invoice summary is not available yet.">
        {(invoice) => (
          <>
            <p className="mt-2 text-sm font-medium wrap-anywhere">{invoice.invoiceNo} · {orderDate.format(new Date(invoice.issuedAt))}</p>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <Info caption="Total">{money(invoice.totalAmount, invoice.currency)}</Info>
              <Info caption="Paid">{money(invoice.totalPaidAmount, invoice.currency)}</Info>
              <Info caption="Remaining">{money(invoice.remainingAmount, invoice.currency)}</Info>
            </dl>
            <LineItems items={invoice.items} currency={invoice.currency} />
            <AccountDocumentDownload orderId={result.order.id} className={actionClass} />
          </>
        )}
      </Records>}
    </div>
  );
}
