import type { ReactNode, Ref } from "react";
import { AccountDocumentDownload } from "@/components/account/account-document-download";
import { AccountOrderClaim } from "@/components/account/account-order-claim";
import { ResumePayOs } from "@/components/account/resume-pay-os";
import { canStartOrderClaim } from "@/lib/account-claim-submission";
import type { AccountOrderReceipt, AccountPaymentView, AccountRingHistory, OrderStatusSelection as Selection } from "@/lib/account-orders";
import { actionClass, primaryAction, Info, label, orderTime } from "./account-order-records";
import { RingFolio } from "./ring-folio";
import { DocumentAmount, OrderDocumentFrame } from "./order-document-frame";
import { detailSection as panelClass, orderMoney as money } from "./order-detail-layout";

export function AccountOrderSubview({ view, selection, select, back, heading, refresh, pendingRingId }: {
  view: { state: "receipt"; result: AccountOrderReceipt } | { state: "payment"; result: AccountPaymentView } | { state: "ring"; result: AccountRingHistory };
  selection: Selection; select: (target: Selection) => void; back: ReactNode; heading: Ref<HTMLHeadingElement>;
  refresh: () => Promise<AccountRingHistory | undefined>;
  pendingRingId?: string;
}) {
  const claimVersion = view.state === "ring" && selection.claim && canStartOrderClaim(view.result.order)
    ? view.result.versions.find(({ isCurrent }) => isCurrent) : undefined;
  return <>
      {view.state === "receipt" && selection.orderId && selection.transactionId && (
        <OrderDocumentFrame title="Payment receipt" orderNo={view.result.orderNo}
          back={() => select({ page: selection.page, status: selection.status, orderId: selection.orderId })}>
          <p className="mb-3 wrap-anywhere text-sm font-semibold">{view.result.receiptNo}</p>
          <DocumentAmount caption="Amount paid" amount={money(view.result.amount, view.result.currency)} />
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <Info caption="Payment">{label(view.result.paymentStage)}</Info>
            <Info caption="Method">{label(view.result.paymentMethod)}</Info>
            <Info caption="Paid">{orderTime.format(new Date(view.result.completedAt))}</Info>
            <Info caption="Receipt issued">{orderTime.format(new Date(view.result.issuedAt))}</Info>
          </dl>
          <AccountDocumentDownload orderId={selection.orderId} transactionId={selection.transactionId} className={actionClass} />
        </OrderDocumentFrame>
      )}
      {view.state === "payment" && (
        <div className={panelClass}>
          {back}
          <h1 ref={heading} tabIndex={-1} className="mt-4 font-serif text-3xl font-semibold sm:text-4xl">Payment details</h1>
          <p className="mb-3 mt-1 text-sm text-ring-primary/75 wrap-anywhere">Order {view.result.order.orderNo}</p>
          <DocumentAmount caption="Transaction amount" amount={money(view.result.payment.amount, view.result.payment.currency)} />
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <Info caption="Payment stage">{label(view.result.payment.paymentStage)}</Info>
            <Info caption="Type">{label(view.result.payment.transactionType)}</Info>
            <Info caption="Status"><span aria-live="polite">{label(view.result.payment.status)}</span></Info>
            {view.result.payment.paymentMethod && <Info caption="Method">{label(view.result.payment.paymentMethod)}</Info>}
            <Info caption="Requested">{orderTime.format(new Date(view.result.payment.requestedAt))}</Info>
            {view.result.payment.completedAt && <Info caption="Completed">{orderTime.format(new Date(view.result.payment.completedAt))}</Info>}
            {view.result.payment.failedAt && <Info caption="Failed">{orderTime.format(new Date(view.result.payment.failedAt))}</Info>}
            {view.result.payment.receiptNo && <Info caption="Receipt">{view.result.payment.receiptNo}</Info>}
            {view.result.payment.receiptIssuedAt && <Info caption="Receipt issued">{orderTime.format(new Date(view.result.payment.receiptIssuedAt))}</Info>}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={actionClass} onClick={refresh}>Refresh payment status</button>
            {view.result.canResumePayOs && <ResumePayOs key={view.result.payment.id} scope="account" orderId={view.result.order.id}
              paymentId={view.result.payment.id} amount={view.result.payment.amount} buttonClass={primaryAction} />}
            {view.result.payment.status === "SUCCEEDED" && view.result.payment.transactionType === "PAYMENT" && view.result.payment.amount > 0 && (
              <button type="button" className={actionClass}
                onClick={() => select({ ...selection, paymentId: undefined, transactionId: view.result.payment.id })}>
                View receipt
              </button>
            )}
          </div>
        </div>
      )}
      {view.state === "ring" && !selection.claim && <RingFolio result={view.result}
        heading={heading} openRing={(ringId) => select({ ...selection, ringId })} refresh={refresh} pendingRingId={pendingRingId}
        backToOrder={() => select({ page: selection.page, status: selection.status, orderId: selection.orderId })} />}
      {view.state === "ring" && selection.claim && (
        <div className={panelClass}>
          {back}
          <h1 ref={heading} tabIndex={-1} className="mt-4 font-serif text-3xl font-semibold sm:text-4xl wrap-anywhere">
            Start a claim for ring {view.result.ring.itemNo}
          </h1>
          <p className="mt-1 text-sm text-ring-primary/75 wrap-anywhere">Order {view.result.order.orderNo} · {view.result.ring.templateName}</p>
          {claimVersion ? (
            <AccountOrderClaim key={claimVersion.id} orderId={view.result.order.id} ringItemId={view.result.ring.id}
              versionId={claimVersion.id} buttonClass={actionClass} />
          ) : <p className="mt-4 text-sm" role="status">This ring cannot start a claim from this order.</p>}
        </div>
      )}

  </>;
}
