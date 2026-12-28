import { useState, type Ref } from "react";
import type { z } from "zod";
import { finalQuoteAwaitingConfirmation, finalQuoteAwaitingP1, finalQuoteAwaitingP2, type finalQuoteReviewSchema } from "@/lib/account-final-confirmation";
import { AccountDocumentDownload } from "@/components/account/account-document-download";
import { RetryProductionAuthorization } from "@/components/account/retry-production-authorization";
import { actionClass as buttonClass, primaryAction, orderDate, label } from "./account-order-records";
import { orderMoney as money } from "./order-detail-layout";
import { type LoadGuestOrder, type QuoteConfirmation, type View } from "./guest-order-view";
import { QuoteBreakdown, ReviewConfiguration } from "./quote-document";
import { DocumentAmount, OrderDocumentFrame } from "./order-document-frame";
import { OrderTransaction } from "./order-transaction";
import { openOrderTask } from "./order-gallery-navigation";
import { useOrderWritesBlocked } from "./order-write-scope";
import styles from "./order-folio.module.css";

function GuestQuoteReview({ review, disabled, confirm }: {
  review: z.output<typeof finalQuoteReviewSchema>; disabled: boolean; confirm: () => void;
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  return (
    <form className="mt-4 grid gap-3 border-t border-ring-primary/12 pt-4 text-sm" onSubmit={(event) => {
      event.preventDefault();
      if (acknowledged && !disabled) confirm();
    }}>
      <h3 className="text-base font-semibold">Review the final quote</h3>
      <ReviewConfiguration review={review} />
      <label className="flex items-start gap-2">
        <input type="checkbox" required checked={acknowledged} disabled={disabled}
          onChange={(event) => setAcknowledged(event.target.checked)} className="mt-1 size-4 shrink-0 accent-ring-primary" />
        I approve this final quote and ring configuration
      </label>
      <button type="submit" className={primaryAction} disabled={!acknowledged || disabled}>Confirm final quote</button>
    </form>
  );
}


export function GuestOrderSubviews({ view, pending, checkingPayment, load, quoteConfirmation, confirmationFeedback, confirmQuote, setQuoteConfirmation }: {
  view: Extract<View, { state: "quote" | "invoice" | "payment" }>;
  pending: boolean; checkingPayment: boolean; confirmationFeedback: Ref<HTMLParagraphElement>;
  load: LoadGuestOrder;
  quoteConfirmation?: QuoteConfirmation; confirmQuote: () => void; setQuoteConfirmation: (value: QuoteConfirmation) => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const receipt = view.state === "quote"
    ? quoteConfirmation?.state === "confirmed" ? quoteConfirmation.receipt : view.result.confirmation
    : undefined;
  const authorizationSnapshot = view.state === "quote" ? view.result.confirmation?.snapshot ?? view.result.review?.snapshot : undefined;

  return <>
      {view.state === "quote" && (
        <OrderDocumentFrame>
          <div>
            <h2 className={styles.documentReference}>Quote {view.result.quote.quoteNo}</h2>
            <p className="mt-1 text-sm text-customer-muted">Version {view.result.quote.versionNo} · {label(receipt ? "ACCEPTED" : view.result.quote.status)}</p>
          </div>
          <QuoteBreakdown detail={view.result} />
          {view.result.review && !quoteConfirmation && !receipt && (
            <GuestQuoteReview key={view.result.review.snapshot} review={view.result.review} disabled={pending || writesBlocked}
              confirm={confirmQuote} />
          )}
          {quoteConfirmation?.state === "sending" && <p role="status" className="mt-3 text-sm">Confirming final quote…</p>}
          {quoteConfirmation?.state === "check" && (
            <div className="mt-3 grid justify-items-start gap-2 text-sm">
              <p ref={confirmationFeedback} tabIndex={-1} role="alert" className="wrap-anywhere">{quoteConfirmation.message}</p>
              <button type="button" className={buttonClass} disabled={pending} onClick={() => load(view.selection, "confirmation")}>Check confirmation status</button>
            </div>
          )}
          {receipt && quoteConfirmation?.state !== "check" && (
            <p ref={confirmationFeedback} tabIndex={-1} role="status" className="mt-3 text-sm">
              <span className="block font-semibold">Final quote confirmed.</span>
              {receipt.orderStatus === finalQuoteAwaitingP1 ? "Your deposit is due before production can begin."
                : receipt.orderStatus === finalQuoteAwaitingP2 ? "Your production payment is due."
                  : receipt.orderStatus === finalQuoteAwaitingConfirmation ? "Production authorization is pending." : label(receipt.orderStatus)}
            </p>
          )}
          {(receipt?.orderStatus === finalQuoteAwaitingP1 || receipt?.orderStatus === finalQuoteAwaitingP2) && quoteConfirmation?.state !== "check" && (
            <div className="mt-3">
              <button type="button" className={primaryAction} onClick={() => openOrderTask("payment")}>Review payment</button>
            </div>
          )}
          {receipt?.orderStatus === finalQuoteAwaitingConfirmation && quoteConfirmation?.state !== "check" && authorizationSnapshot && (
              <RetryProductionAuthorization key={receipt.confirmationId} scope="guest" receipt={receipt} quoteVersion={view.result.quote.versionNo}
                snapshot={authorizationSnapshot} buttonClass={buttonClass}
                onAuthorized={(updated) => setQuoteConfirmation({ state: "confirmed", receipt: updated })}
                onCheckStatus={() => load(view.selection, "confirmation")} />
          )}
        </OrderDocumentFrame>
      )}
      {view.state === "invoice" && (
        <OrderDocumentFrame>
          {view.result.state === "ready" ? <>
            <DocumentAmount caption="Invoice total" amount={money(view.result.value.totalAmount, view.result.value.currency)} />
            <dl data-order-facts>
              <div><dt className="font-medium">Invoice number</dt><dd className="wrap-anywhere">{view.result.value.invoiceNo}</dd></div>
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
        </OrderDocumentFrame>
      )}
      {view.state === "payment" && <OrderTransaction guest orderId={view.result.orderId} payment={view.result.payment}
        lookupReceipt={view.result.receiptAvailable} canResume={view.result.canResumePayOs}
        refresh={() => load(view.selection, false)} refreshing={checkingPayment} />}
  </>;
}
