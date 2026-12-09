import { useState, type Ref } from "react";
import type { z } from "zod";
import { quoteGemstoneDetails } from "@/lib/account-order-quote";
import { finalQuoteAwaitingConfirmation, type finalQuoteReviewSchema } from "@/lib/account-final-confirmation";
import { AccountDocumentDownload } from "@/components/account/account-document-download";
import { RetryProductionAuthorization } from "@/components/account/retry-production-authorization";
import { ResumePayOs } from "@/components/account/resume-pay-os";
import { OrderPayOsPayment } from "@/components/account/order-pay-os-payment";
import { actionClass as buttonClass, primaryAction, orderDate, orderTime, label } from "./account-order-records";
import { detailSection as panelClass, orderMoney as money } from "./order-detail-layout";
import { orderSelection, type LoadGuestOrder, type QuoteConfirmation, type View } from "./guest-order-view";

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
      <ul className="grid gap-2 sm:grid-cols-2">
        {review.rings.map((ring) => (
          <li key={ring.itemNo} className="min-w-0 wrap-anywhere">
            <p className="font-medium">Ring {ring.itemNo} · {ring.templateName}</p>
            <p>{ring.materialName} · Size {ring.targetSize} · Version {ring.versionNo}</p>
            {ring.memoryEnabled && <p>Memory enabled</p>}
          </li>
        ))}
      </ul>
      <p className="wrap-anywhere">{review.fulfillment.mode === "PICKUP" ? "Store pickup" : `Deliver to ${review.fulfillment.address.join(", ")}`}</p>
      <label className="flex items-start gap-2">
        <input type="checkbox" required checked={acknowledged} disabled={disabled}
          onChange={(event) => setAcknowledged(event.target.checked)} className="mt-1 size-4 shrink-0 accent-ring-primary" />
        I approve this final quote and ring configuration
      </label>
      <button type="submit" className={primaryAction} disabled={!acknowledged || disabled}>Confirm final quote</button>
    </form>
  );
}


export function GuestOrderSubviews({ view, pending, heading, load, quoteConfirmation, confirmationFeedback, confirmQuote, setQuoteConfirmation }: {
  view: Extract<View, { state: "quote" | "invoice" | "payments" | "payment" | "receipt" }>;
  pending: boolean; heading: Ref<HTMLHeadingElement>; confirmationFeedback: Ref<HTMLParagraphElement>;
  load: LoadGuestOrder;
  quoteConfirmation?: QuoteConfirmation; confirmQuote: () => void; setQuoteConfirmation: (value: QuoteConfirmation) => void;
}) {
  const receipt = view.state === "quote"
    ? quoteConfirmation?.state === "confirmed" ? quoteConfirmation.receipt : view.result.confirmation
    : undefined;
  const authorizationSnapshot = view.state === "quote" ? view.result.confirmation?.snapshot ?? view.result.review?.snapshot : undefined;

  return <>
      {view.state === "quote" && (
        <div className={panelClass}>
          <button type="button" className={buttonClass} disabled={pending} onClick={() => load(orderSelection(view.selection))}>Back to order</button>
          <h1 ref={heading} tabIndex={-1} className="mt-4 font-serif text-3xl font-semibold sm:text-4xl wrap-anywhere">Quote {view.result.quote.quoteNo}</h1>
          <p className="mt-1 text-sm">Version {view.result.quote.versionNo} · {label(receipt ? "ACCEPTED" : view.result.quote.status)}</p>
          {view.result.lines.length > 0 && (
            <ul className="mt-3 divide-y divide-ring-primary/12 border-y border-ring-primary/12 text-sm">
              {view.result.lines.map((line, index) => (
                <li key={index} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="min-w-0 wrap-anywhere">{line.ringNumber && <strong>Ring {line.ringNumber} · </strong>}{line.gemstone?.optionName || line.description?.trim() || label(line.componentType)}
                    {line.gemstone && <span className="block text-ring-primary/75">{quoteGemstoneDetails(line.gemstone)}</span>}
                    <span className="block">{line.quantity} × {money(line.unitAmount, view.result.quote.currency)}</span>
                  </span>
                  <span>{money(line.lineAmount, view.result.quote.currency)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm font-semibold">Quote total · {money(view.result.quote.totalAmount, view.result.quote.currency)}</p>
          {view.result.review && !quoteConfirmation && !receipt && (
            <GuestQuoteReview key={view.result.review.snapshot} review={view.result.review} disabled={pending}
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
              {receipt.orderStatus === "AWAITING_P1" ? "Your deposit is due before production can begin."
                : receipt.orderStatus === finalQuoteAwaitingConfirmation ? "Production authorization is pending." : label(receipt.orderStatus)}
            </p>
          )}
          {receipt?.orderStatus === "AWAITING_P1" && quoteConfirmation?.state !== "check" && (
            <div className="mt-3">
              <OrderPayOsPayment key={receipt.orderId} scope="guest" orderId={receipt.orderId} buttonClass={primaryAction} />
            </div>
          )}
          {receipt?.orderStatus === finalQuoteAwaitingConfirmation && quoteConfirmation?.state !== "check" && authorizationSnapshot && (
              <RetryProductionAuthorization key={receipt.confirmationId} scope="guest" receipt={receipt} quoteVersion={view.result.quote.versionNo}
                snapshot={authorizationSnapshot} buttonClass={buttonClass}
                onAuthorized={(updated) => setQuoteConfirmation({ state: "confirmed", receipt: updated })}
                onCheckStatus={() => load(view.selection, "confirmation")} />
          )}
        </div>
      )}
      {view.state === "invoice" && (
        <div className={panelClass}>
          <button type="button" className={buttonClass} disabled={pending}
            onClick={() => load(orderSelection(view.selection))}>Back to order</button>
          <h1 ref={heading} tabIndex={-1} className="mt-4 font-serif text-3xl font-semibold sm:text-4xl">Invoice summary</h1>
          {view.result.state === "ready" ? (
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="font-medium">Invoice number</dt><dd className="wrap-anywhere">{view.result.value.invoiceNo}</dd></div>
              <div><dt className="font-medium">Issued</dt><dd><time dateTime={view.result.value.issuedAt}>{orderDate.format(new Date(view.result.value.issuedAt))}</time></dd></div>
              <div><dt className="font-medium">Total</dt><dd>{money(view.result.value.totalAmount, view.result.value.currency)}</dd></div>
              <div><dt className="font-medium">Paid</dt><dd>{money(view.result.value.totalPaidAmount, view.result.value.currency)}</dd></div>
              <div><dt className="font-medium">Remaining</dt><dd>{money(view.result.value.remainingAmount, view.result.value.currency)}</dd></div>
            </dl>
          ) : <p className="mt-3 text-sm" role="status">No invoice has been issued for this order yet.</p>}
          {view.result.state === "ready" && view.selection.orderId && (
            <AccountDocumentDownload key={view.selection.orderId} guest orderId={view.selection.orderId} className={`${buttonClass} gap-2`} />
          )}
          <button type="button" className={`${buttonClass} mt-4`} disabled={pending}
            onClick={() => load(view.selection)}>Refresh invoice summary</button>
        </div>
      )}
      {view.state === "payments" && (
        <div className={panelClass}>
          <button type="button" className={buttonClass} disabled={pending}
            onClick={() => load(orderSelection(view.selection))}>Back to order</button>
          <h1 ref={heading} tabIndex={-1} className="mt-4 font-serif text-3xl font-semibold sm:text-4xl">Payment activity</h1>
          {view.result.length > 0 ? (
            <ul className="mt-2 divide-y divide-ring-primary/12">
              {view.result.map((payment) => {
                const amount = money(payment.amount, payment.currency);
                const status = label(payment.status);
                const date = orderTime.format(new Date(payment.requestedAt));
                return (
                  <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0 wrap-anywhere">
                      <p className="font-semibold">{label(payment.paymentStage)} · {amount} · {status}</p>
                      <p className="mt-1">Requested <time dateTime={payment.requestedAt}>{date}</time> (Vietnam time)</p>
                    </div>
                    <button type="button" className={buttonClass} disabled={pending} aria-label={`View ${label(payment.paymentStage)}, ${amount}, ${status}, requested ${date}`}
                      onClick={() => load({ ...orderSelection(view.selection), paymentId: payment.id })}>View payment</button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-3 text-sm">No payment transactions are available.</p>}
        </div>
      )}
      {view.state === "payment" && (
        <div className={panelClass}>
          <button type="button" className={buttonClass} disabled={pending}
            onClick={() => load({ ...orderSelection(view.selection), payments: true })}>Back to payment activity</button>
          <h1 ref={heading} tabIndex={-1} className="mt-4 font-serif text-3xl font-semibold sm:text-4xl">Payment details</h1>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="font-medium">Stage</dt><dd>{label(view.result.payment.paymentStage)}</dd></div>
            <div><dt className="font-medium">Status</dt><dd aria-live="polite">{label(view.result.payment.status)}</dd></div>
            <div><dt className="font-medium">Amount</dt><dd>{money(view.result.payment.amount, view.result.payment.currency)}</dd></div>
            {view.result.payment.paymentMethod && <div><dt className="font-medium">Method</dt><dd>{label(view.result.payment.paymentMethod)}</dd></div>}
            <div><dt className="font-medium">Requested</dt><dd><time dateTime={view.result.payment.requestedAt}>{orderTime.format(new Date(view.result.payment.requestedAt))}</time></dd></div>
            {view.result.payment.completedAt && <div><dt className="font-medium">Completed</dt><dd><time dateTime={view.result.payment.completedAt}>{orderTime.format(new Date(view.result.payment.completedAt))}</time></dd></div>}
            {view.result.payment.failedAt && <div><dt className="font-medium">Failed</dt><dd><time dateTime={view.result.payment.failedAt}>{orderTime.format(new Date(view.result.payment.failedAt))}</time></dd></div>}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={buttonClass} disabled={pending}
              onClick={() => load(view.selection)}>Refresh payment status</button>
            {view.result.canResumePayOs && <ResumePayOs key={view.result.payment.id} scope="guest" orderId={view.result.orderId}
              paymentId={view.result.payment.id} amount={view.result.payment.amount} buttonClass={primaryAction} />}
            {view.result.receiptAvailable === true && <button type="button" className={buttonClass} disabled={pending}
              onClick={() => load({ ...view.selection, receipt: true })}>View receipt summary</button>}
          </div>
        </div>
      )}
      {view.state === "receipt" && (
        <div className={panelClass}>
          <button type="button" className={buttonClass} disabled={pending}
            onClick={() => load({ ...orderSelection(view.selection), paymentId: view.selection.paymentId })}>Back to payment</button>
          <h1 ref={heading} tabIndex={-1} className="mt-4 font-serif text-3xl font-semibold sm:text-4xl">Receipt summary</h1>
          {view.result.state === "ready" ? (
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="font-medium">Receipt number</dt><dd className="wrap-anywhere">{view.result.value.receiptNo}</dd></div>
              <div><dt className="font-medium">Amount</dt><dd>{money(view.result.value.amount, view.result.value.currency)}</dd></div>
              <div><dt className="font-medium">Method</dt><dd>{label(view.result.value.paymentMethod)}</dd></div>
              <div><dt className="font-medium">Paid (Vietnam time)</dt><dd><time dateTime={view.result.value.completedAt}>{orderTime.format(new Date(view.result.value.completedAt))}</time></dd></div>
              <div><dt className="font-medium">Issued (Vietnam time)</dt><dd><time dateTime={view.result.value.issuedAt}>{orderTime.format(new Date(view.result.value.issuedAt))}</time></dd></div>
            </dl>
          ) : <p className="mt-3 text-sm" role="status">No receipt has been issued for this payment yet.</p>}
          {view.result.state === "ready" && view.selection.orderId && view.selection.paymentId && (
            <AccountDocumentDownload key={view.selection.paymentId} guest orderId={view.selection.orderId} transactionId={view.selection.paymentId}
              className={`${buttonClass} gap-2`} />
          )}
          <button type="button" className={`${buttonClass} mt-4`} disabled={pending}
            onClick={() => load(view.selection)}>Refresh receipt summary</button>
        </div>
      )}

  </>;
}
