import { useState, type ReactNode, type Ref } from "react";
import { AccountOrderClaim } from "@/components/account/account-order-claim";
import { OrderProductionAuthorization } from "@/components/account/order-production-authorization";
import { OrderCancellationRequest } from "@/components/account/order-cancellation-request";
import { PreProductionCancellation } from "@/components/account/pre-production-cancellation";
import { OrderPayOsPayment, PaymentConfirmed, useDepositReturn, type PaymentConfirmation } from "@/components/account/order-pay-os-payment";
import { canStartOrderClaim } from "@/lib/account-claim-submission";
import { productionAuthorizationStatus } from "@/lib/order-production-lock";
import { canReviewDirectCancellation } from "@/lib/pre-production-cancellation";
import { postLockCancellationOrderStatus } from "@/lib/order-cancellation";
import { orderQuoteToReview } from "@/lib/orders/order-customer-status";
import type { GuestOrderView } from "@/lib/guest-orders";
import { actionClass as buttonClass, primaryAction, OrderQuoteHistory } from "./account-order-records";
import { OrderDetailLayout, OrderRingGallery, OrderRingRow, OrderSection, OrderSupportActions, detailSection as panelClass, quoteFinance } from "./order-detail-layout";
import { InvoiceDocument, OrderDocuments } from "./order-documents";
import { OrderHandover, orderHasHandover } from "./order-handover";
import type { LoadGuestOrder, Selection } from "./guest-order-view";
import { QuoteReviewButton, sameQuote, type InlineQuoteReview } from "./order-quote-review";
import { GuestPaymentActivity } from "./guest-payment-activity";
import { orderActionPresentation } from "@/lib/orders/order-action-presentation";
import { OrderProductionWaitNotice } from "./order-production-wait";
import { GuestRingSpecifications } from "./order-ring-details-dialog";

function GuestRingClaim({ orderId, ringNo, target }: { orderId: string; ringNo: number; target: { ringItemId: string; versionId: string } }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2">
      <button type="button" className={buttonClass} aria-expanded={open} aria-label={`${open ? "Close claim form" : "Start a claim"} for ring ${ringNo}`}
        onClick={() => setOpen(!open)}>{open ? "Close claim form" : "Start a claim"}</button>
      {open && <AccountOrderClaim audience="guest" orderId={orderId} {...target} buttonClass={buttonClass} />}
    </div>
  );
}


export function GuestOrderOverview({ result, selection, load, pending, heading, back, quoteReview }: {
  result: GuestOrderView; selection: Selection; pending: boolean; heading: Ref<HTMLHeadingElement>; back: ReactNode;
  load: LoadGuestOrder; quoteReview?: InlineQuoteReview;
}) {
  const { order } = result;
  const [confirmedHere, setConfirmation] = useState<PaymentConfirmation>();
  const recoveredDeposit = useDepositReturn("guest", order.id, !confirmedHere && order.status !== "AWAITING_P1");
  const confirmation = confirmedHere ?? recoveredDeposit;
  const handover = orderHasHandover(order, result.storeHandoverStatusAvailable);
  const showPayment = result.paymentsAvailable &&
    ((order.status === "READY_FOR_HANDOVER" && !["FINAL_P3", "FULL_PAYMENT"].includes(confirmation?.stage ?? "")) ||
      (order.status === "AWAITING_P1" && !order.productionWait && confirmation?.stage !== "DEPOSIT_P1"));
  const authorization = productionAuthorizationStatus.safeParse(order.status).success;
  const authorizationPending = order.status === "AWAITING_FINAL_CONFIRMATION";
  const activeCancellation = result.cancellation && ["REQUESTED", "PROCESSING", "REFUND_PENDING"].includes(result.cancellation.status);
  const support = !activeCancellation && (Boolean(result.cancellation) || canReviewDirectCancellation(order.status, "guest") ||
    postLockCancellationOrderStatus.safeParse(order.status).success);
  const currentQuote = result.quotes.state === "ready" ? orderQuoteToReview(order.status, result.quotes.value) : undefined;
  const published = result.quotes.state === "ready" ? result.quotes.value : [];
  const accepted = published.filter(({ quoteType, status }) => quoteType === "FINAL" && ["ACCEPTED", "CONFIRMED"].includes(status));
  const summary = currentQuote ?? (accepted.length === 1 ? accepted[0] : undefined) ??
    (published.length === 1 && ["ISSUED", "PUBLISHED", "ACTIVE"].includes(published[0].status) ? published[0] : undefined);
  const history = published.filter(({ id }) => id !== summary?.id);
  const reviewIsCurrent = sameQuote(currentQuote, quoteReview?.quote);
  const finance = summary && quoteFinance(summary);
  const cancellation = <OrderCancellationRequest key={`request-${order.id}`} actor="guest" orderId={order.id}
    orderStatus={order.status} current={result.cancellation} panelClass={panelClass} />;
  const { paymentPrimary, handoverFirst: priorityHandover } = orderActionPresentation({
    quote: Boolean(currentQuote), payment: Boolean(showPayment), handover: handover && order.status === "READY_FOR_HANDOVER",
  });
  const receiving = handover && <OrderHandover order={order} scope="guest" pickupAvailable={result.storeHandoverStatusAvailable}
    buttonClass={buttonClass} onGuestAccessExpired={() => load(selection, false)} onOrderUpdated={() => load(selection, false)} />;
  const priorityProof = authorizationPending && !currentQuote;
  const productionProof = authorization && <OrderProductionAuthorization key={`production-${order.id}`} orderId={order.id} scope="guest"
    buttonClass={buttonClass} panelClass={priorityProof ? panelClass : ""} showTitle={priorityProof} onGuestAccessExpired={() => load(selection, false)} />;
  const productionWait = !activeCancellation && order.productionWait;
  const priority = confirmation || activeCancellation || currentQuote || showPayment || authorizationPending || priorityHandover || productionWait ? <>
    {confirmation && <PaymentConfirmed payment={confirmation} order={{ reference: order.orderNo }} />}
    {activeCancellation && <div id="order-support" className="scroll-mt-24">{cancellation}</div>}
    {productionWait && <OrderProductionWaitNotice wait={productionWait} />}
    {currentQuote && <OrderSection id="current-quote" title="Review your final quote">
      {reviewIsCurrent && quoteReview?.content}
      <QuoteReviewButton quote={currentQuote} reviewedQuote={quoteReview?.quote} className={`${primaryAction} mt-3`} disabled={pending}>
        Review quote
      </QuoteReviewButton>
    </OrderSection>}
    {showPayment && <OrderPayOsPayment key={order.id} orderId={order.id} scope="guest" emphasized={paymentPrimary} disabled={pending}
      onAccessExpired={() => load(selection, false)} onOrderUpdated={() => load(selection, false, true)} onPaymentConfirmed={setConfirmation} />}
    {priorityProof && productionProof}
    {priorityHandover && receiving}
  </> : undefined;

  return <OrderDetailLayout order={order} back={back} heading={heading} priority={priority} pieces={result.rings}
    directPayment={Boolean(showPayment && order.status === "AWAITING_P1" && !confirmation && !activeCancellation && !productionWait)}
    nextAction={confirmation ? "View confirmation" : activeCancellation ? "View cancellation" : productionWait ? "View update" :
      currentQuote ? "View quote" : showPayment ? "Review payment" : priorityHandover ? "Receiving details" : undefined}
    finance={finance && (reviewIsCurrent ? { ...finance, breakdown: undefined } : finance)} personalized={false}
    archivedQuote={!reviewIsCurrent && quoteReview?.content}
    financialRecords={<>
      {result.paymentsAvailable && <GuestPaymentActivity key={order.id} orderId={order.id}
        openPayment={(paymentId) => load({ ...selection, paymentId })} accessExpired={() => load(selection, false)} />}
      <OrderQuoteHistory quotes={history} unavailable={result.quotes.state === "unavailable"}
        reviewedQuote={quoteReview?.quote} disabled={pending} />
    </>}
    rings={<OrderRingGallery>
        {result.rings.map((ring) => <OrderRingRow key={ring.itemNo} itemNo={ring.itemNo} name={ring.templateName} multiple={result.rings.length > 1}
          preview={ring.preview} materialName={ring.materialName} details={[ring.materialName, ring.targetSize && `Size ${ring.targetSize}`].filter(Boolean).join(" · ")}>
          <GuestRingSpecifications ring={ring} />
          {ring.claimTarget && canStartOrderClaim(order) && <GuestRingClaim key={ring.claimTarget.versionId}
            orderId={order.id} ringNo={ring.itemNo} target={ring.claimTarget} />}
        </OrderRingRow>)}
    </OrderRingGallery>}>
    {!priorityHandover && receiving}
    {(result.invoiceAvailable || (authorization && !priorityProof)) && <OrderDocuments id="order-documents"
      invoice={result.invoiceAvailable && <InvoiceDocument>
        <button type="button" aria-haspopup="dialog" className={`${primaryAction} mt-3`} disabled={pending}
          onClick={() => load({ ...selection, invoice: true })}>View invoice summary</button>
      </InvoiceDocument>}
      production={authorization && !priorityProof && productionProof} />}
    {support && <OrderSection id="order-support" title="Order support" split>
      <OrderSupportActions>
        {cancellation}
        <PreProductionCancellation key={`direct-${order.id}`} audience="guest" orderId={order.id} orderNo={order.orderNo}
          orderStatus={order.status} buttonClass={buttonClass} panelClass={panelClass} onCheckOrder={() => load(selection, false)} />
      </OrderSupportActions>
    </OrderSection>}
  </OrderDetailLayout>;
}
