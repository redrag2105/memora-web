import { AccountDocumentDownload } from "@/components/account/account-document-download";
import { actionClass as buttonClass, primaryAction, orderDate } from "./account-order-records";
import { orderMoney as money } from "./order-detail-layout";
import { type LoadGuestOrder, type View } from "./guest-order-view";
import { DocumentAmount } from "./order-document-frame";
import { PaymentArt } from "./order-seal";
import { OrderTransaction } from "./order-transaction";
import styles from "./order-folio.module.css";
export function GuestOrderSubviews({ orderNo, view, pending, checkingPayment, load }: {
  orderNo?: string;
  view: Extract<View, { state: "invoice" | "payment" }>;
  pending: boolean; checkingPayment: boolean;
  load: LoadGuestOrder;
}) {
  return <>
      {view.state === "invoice" && (
        <div className={styles.transaction}>
          <PaymentArt kind="invoice" />
          <div className={styles.transactionLedger}>
            {view.result.state === "ready" && <p className={styles.dialogRingReference}><b>{view.result.value.invoiceNo}</b><span>{orderNo}</span></p>}
            <h3 className={styles.documentTitle}>Order <em>invoice</em></h3>
            {view.result.state === "ready" ? <>
              <DocumentAmount caption="Invoice total" amount={money(view.result.value.totalAmount, view.result.value.currency)} />
              <dl className={styles.transactionFacts}>
                <div><dt className="font-medium">Issued</dt><dd><time dateTime={view.result.value.issuedAt}>{orderDate.format(new Date(view.result.value.issuedAt))}</time></dd></div>
                <div><dt className="font-medium">Paid</dt><dd>{money(view.result.value.totalPaidAmount, view.result.value.currency)}</dd></div>
                <div><dt className="font-medium">Remaining</dt><dd>{money(view.result.value.remainingAmount, view.result.value.currency)}</dd></div>
              </dl>
            </> : <p role="status">No invoice has been issued for this order yet.</p>}
            <div className={styles.documentActions}>
              {view.result.state === "ready" && view.selection.orderId && (
                <AccountDocumentDownload key={view.selection.orderId} guest orderId={view.selection.orderId} className={primaryAction} />
              )}
              <button type="button" className={buttonClass} disabled={pending}
                onClick={() => load(view.selection)}>Refresh invoice summary</button>
            </div>
          </div>
        </div>
      )}
      {view.state === "payment" && <OrderTransaction guest orderNo={orderNo} orderId={view.result.orderId} payment={view.result.payment}
        lookupReceipt={view.result.receiptAvailable} canResume={view.result.canResumePayOs}
        refresh={() => load(view.selection, false)} refreshing={checkingPayment} />}
  </>;
}
