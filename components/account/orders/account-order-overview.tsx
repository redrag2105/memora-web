import { useState, type ReactNode, type Ref } from "react";
import { PaymentConfirmed, useDepositReturn, type PaymentConfirmation } from "@/components/account/order-pay-os-payment";
import { AccountOrderTimelinePanel } from "@/components/account/account-order-timeline";
import { OrderCancellationRequest } from "@/components/account/order-cancellation-request";
import { OrderProductionAuthorization } from "@/components/account/order-production-authorization";
import { PreProductionCancellation } from "@/components/account/pre-production-cancellation";
import type { AccountOrderView } from "@/lib/account-orders";
import { canStartOrderClaim } from "@/lib/account-claim-submission";
import { productionAuthorizationStatus } from "@/lib/order-production-lock";
import { canReviewDirectCancellation } from "@/lib/pre-production-cancellation";
import { paidPreLockCancellationStatus, postLockCancellationOrderStatus } from "@/lib/order-cancellation";
import { allEngravingsApproved, orderDesignProgress, orderQuoteToReview, orderRingReviewLabel } from "@/lib/orders/order-customer-status";
import { OrderDetailLayout, OrderRingGallery, OrderRingRow, OrderSection, OrderSupportActions, detailSection, quoteFinance } from "./order-detail-layout";
import { actionClass, primaryAction, secondaryAction, NextPayment, OrderConfirmations, OrderRecords, label, personalizationLabels } from "./account-order-records";
import { OrderDocuments, OrderInvoice } from "./order-documents";
import { OrderHandover, orderHasHandover } from "./order-handover";
import { QuoteReviewButton, sameQuote, type InlineQuoteReview } from "./order-quote-review";
import { orderActionPresentation } from "@/lib/orders/order-action-presentation";
import { OrderProductionWaitNotice } from "./order-production-wait";
import { OrderPersonalization } from "./order-personalization";
import { BookHeart, FileText, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { hasOrderRingMemory, isMemoryOrderAfterDeposit, isPendingMemoryDesignStage, memoryPosterHref } from "@/lib/orders/memory-design-context";
import { hasPaidSoundwaveDeposit } from "@/lib/account-soundwave";

export function AccountOrderOverview({ result, back, heading, refresh, openRingDetails, openRingClaim, openPayment, quoteReview, soundwaveEnabled }: {
  result: AccountOrderView; back: ReactNode; heading: Ref<HTMLHeadingElement>; refresh: () => void;
  openRingDetails: (ringId: string) => void; openRingClaim: (ringId: string) => void; openPayment: (paymentId: string) => void; quoteReview?: InlineQuoteReview;
  soundwaveEnabled: boolean;
}) {
  const { order } = result;
  const [confirmedHere, setConfirmation] = useState<PaymentConfirmation>();
  const recoveredDeposit = useDepositReturn("account", order.id, !confirmedHere && order.status !== "AWAITING_P1");
  const confirmation = confirmedHere ?? recoveredDeposit;
  const personalized = result.rings.some(({ personalizationPackage }) => Boolean(personalizationPackage && personalizationPackage !== "NONE"));
  const design = order.status === "DESIGN_IN_PROGRESS";
  const progress = design ? orderDesignProgress(result.rings) : undefined;
  const waitingForQuote = design && allEngravingsApproved(result.rings);
  const memoryRings = isMemoryOrderAfterDeposit(order.status) ? result.rings.filter(hasOrderRingMemory) : [];
  const pendingMemoryStage = isPendingMemoryDesignStage(order.status, result.cancellation?.status);
  const paidMemoryDeposit = result.payments.state === "ready" && hasPaidSoundwaveDeposit(result.payments.value);
  const activeCancellation = result.cancellation &&
    ["REQUESTED", "PROCESSING", "REFUND_PENDING"].includes(result.cancellation.status);
  const support = !activeCancellation && (Boolean(result.cancellation) || canReviewDirectCancellation(order.status, "account") ||
    postLockCancellationOrderStatus.safeParse(order.status).success || paidPreLockCancellationStatus.safeParse(order.status).success);
  const handover = orderHasHandover(order, result.storeHandoverStatusAvailable);
  const authorization = productionAuthorizationStatus.safeParse(order.status).success;
  const authorizationPending = order.status === "AWAITING_FINAL_CONFIRMATION";
  const currentQuote = result.quotes.state === "ready" ? orderQuoteToReview(order.status, result.quotes.value) ??
    result.quotes.value.find(({ id, status }) => id === result.issuedP2QuoteId && status === "ISSUED") : undefined;
  const payToConfirm = Boolean(result.issuedP2QuoteId);
  const { paymentPrimary, handoverFirst: priorityHandover } = orderActionPresentation({
    quote: Boolean(currentQuote), payment: result.nextPayment.state === "ready" && result.nextPayment.value.canPay &&
      result.nextPayment.value.currency === "VND" && result.nextPayment.value.amountDue > 0,
    handover: handover && order.status === "READY_FOR_HANDOVER",
  });
  const invoice = result.invoice.state === "ready" ? result.invoice.value : undefined;
  const due = result.nextPayment.state === "ready" ? result.nextPayment.value : undefined;
  const quote = currentQuote ?? (result.quotes.state === "ready" ? result.quotes.value
    .filter(({ status, totalAmount, currency }) => ["ISSUED", "PUBLISHED", "ACTIVE", "ACCEPTED", "CONFIRMED"].includes(status) &&
      (!due || (due.orderTotal === totalAmount && due.currency === currency)))
    .toSorted((left, right) => Date.parse(right.issuedAt ?? right.createdAt) - Date.parse(left.issuedAt ?? left.createdAt))[0] : undefined);
  const finance = invoice ? { label: "Invoice total", amount: invoice.totalAmount, currency: invoice.currency,
    paid: invoice.totalPaidAmount, remaining: invoice.remainingAmount,
    breakdown: invoice.items.map(({ description, componentType, lineAmount }) => ({ label: description ?? label(componentType), amount: lineAmount })),
  } : due ? { ...(quote && quoteFinance(quote)), label: "Quoted total", amount: due.orderTotal, currency: due.currency,
    paid: due.paidAmount, due: confirmation?.stage === due.stage ? undefined : due.amountDue,
  } : quote ? quoteFinance(quote) : undefined;
  const cancellation = <OrderCancellationRequest key={`request-${order.id}`} actor="account" orderId={order.id}
    orderStatus={order.status} current={result.cancellation} panelClass={detailSection} />;
  const receiving = handover && <OrderHandover order={order} scope="account" pickupAvailable={result.storeHandoverStatusAvailable}
    buttonClass={actionClass} onOrderUpdated={refresh} />;
  const priorityProof = authorizationPending && !currentQuote;
  const productionProof = authorization && <OrderProductionAuthorization key={`production-${order.id}`} orderId={order.id} scope="account"
    buttonClass={actionClass} panelClass={priorityProof ? detailSection : ""} showTitle={priorityProof} />;
  const productionWait = !activeCancellation && order.productionWait;
  const reviewIsCurrent = sameQuote(currentQuote, quoteReview?.quote);
  const excludedQuote = !invoice || (quote?.totalAmount === invoice.totalAmount && quote.currency === invoice.currency)
    ? quote?.id : currentQuote?.id;
  const archivedReview = !reviewIsCurrent && quoteReview?.content;
  const showPayment = !payToConfirm && ((result.nextPayment.state === "unavailable" && !confirmation) ||
    (result.nextPayment.state === "ready" && result.nextPayment.value.amountDue > 0 && result.nextPayment.value.stage !== confirmation?.stage));
  const priority = (confirmation || activeCancellation || currentQuote || payToConfirm || showPayment || design || authorizationPending || priorityHandover || productionWait) ? <>
    {confirmation && <PaymentConfirmed payment={confirmation} order={{ reference: order.orderNo, personalized: personalized || design }} />}
    {activeCancellation && <div id="order-support" className="scroll-mt-24">{cancellation}</div>}
    {productionWait && <OrderProductionWaitNotice wait={productionWait} />}
    {waitingForQuote && <OrderSection id="current-quote" title="Your designs are approved" borderless>
      <p className="text-sm leading-relaxed text-customer-muted">We’re preparing your final quote. Once it’s available, you can review the designs and confirm them with your P2 payment.</p>
    </OrderSection>}
    {currentQuote && <OrderSection id="current-quote" title={payToConfirm ? "Your design and final quote" : "Review your final quote"}>
      {reviewIsCurrent ? quoteReview?.content : payToConfirm &&
        <p className="text-sm text-customer-muted">Paying P2 confirms your design and final quote.</p>}
      <QuoteReviewButton quote={currentQuote} reviewedQuote={quoteReview?.quote} className={`${primaryAction} mt-3`}>
        {payToConfirm ? "Review quote and pay P2" : "Review quote"}
      </QuoteReviewButton>
    </OrderSection>}
    {payToConfirm && !currentQuote && <OrderSection id="current-quote" title="Your design and final quote">
      <p className="text-sm text-customer-muted">The current final quote could not be loaded.</p>
      <button type="button" className={`${actionClass} mt-3`} onClick={refresh}>Retry quote</button>
    </OrderSection>}
    {showPayment && <NextPayment orderId={order.id} record={result.nextPayment} refresh={refresh} emphasized={paymentPrimary}
      onPaymentConfirmed={setConfirmation} />}
    {design && <OrderSection id="order-personalization" title="Personalization" borderless>
      <div className="grid min-w-0 gap-5">
        <OrderPersonalization key={order.id} {...{ result, refresh, soundwaveEnabled }} />
        <OrderRecords group="personalization" {...{ result, openPayment, refresh }} />
      </div>
    </OrderSection>}
    {priorityProof && productionProof}
    {priorityHandover && receiving}
  </> : undefined;

  return <OrderDetailLayout order={order} back={back} heading={heading} priority={priority} pieces={result.rings}
    directPayment={Boolean(showPayment && order.status === "AWAITING_P1" && !confirmation && !activeCancellation && !productionWait && paymentPrimary && !currentQuote && !design)}
    nextAction={confirmation ? "View confirmation" : activeCancellation ? "View cancellation" : productionWait ? "View update" :
      currentQuote || payToConfirm ? "View quote" : showPayment ? "Review payment" : design ? "Personalization" : priorityHandover ? "Receiving details" : undefined}
    finance={finance && (reviewIsCurrent && !invoice ? { ...finance, breakdown: undefined } : finance)} statusTitle={progress?.title}
    personalized={personalized || design}
    archivedQuote={archivedReview}
    financialRecords={<OrderRecords group="payments" excludedQuote={excludedQuote} reviewedQuote={quoteReview?.quote} {...{ result, openPayment, refresh }} />}
    rings={result.rings.length > 0 && <OrderRingGallery>
        {result.rings.map((ring) => {
          const review = orderRingReviewLabel(ring.review);
          const configuration = [ring.materialName, ring.targetSize && `Size ${ring.targetSize}`,
            ring.personalizationPackage && ring.personalizationPackage !== "NONE" && personalizationLabels[ring.personalizationPackage]].filter(Boolean).join(" · ");
          return <OrderRingRow key={ring.id} itemNo={ring.itemNo} name={ring.templateName} multiple={result.rings.length > 1}
            review={review} details={configuration} preview={ring.preview} materialName={ring.materialName}>
            <button type="button" className={secondaryAction} aria-haspopup="dialog" aria-label={`View specifications for ${ring.templateName}, ring ${ring.itemNo}`}
              onClick={() => openRingDetails(ring.id)}><FileText aria-hidden size={15} /> View specifications</button>
            {canStartOrderClaim(order) && <button type="button" className={actionClass} aria-label={`Start a claim for ring ${ring.itemNo}`}
              onClick={() => openRingClaim(ring.id)}>Start a claim</button>}
          </OrderRingRow>;
        })}
    </OrderRingGallery>}>
    {!priorityHandover && receiving}
    {memoryRings.length > 0 && <OrderSection id="order-memory" title="Digital Memory & WebAR">
      <div className="divide-y divide-customer-border/35">
        {memoryRings.map((ring) => {
          const card = result.memoryCards?.find(({ ringId }) => ringId === ring.id);
          const active = card?.status === "ACTIVE";
          const cardHref = card && `/account/memory?${new URLSearchParams({ card: card.cardId, order: order.id })}`;
          const canDesign = active || (card?.status === "PENDING" && pendingMemoryStage && paidMemoryDeposit);
          const note = active ? "Open this Memory to play it or scan your ring when WebAR is ready." : canDesign
            ? card?.hasLetter ? "Continue designing your private letter." : "Ready when you are. Choose a letter for this ring."
            : card?.status === "PENDING" && pendingMemoryStage
              ? "Memory design opens once your first payment is confirmed." : "Your Memory card isn’t available yet.";
          return <div key={ring.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0"><p className="flex items-start gap-2 font-medium wrap-anywhere"><BookHeart aria-hidden size={17} className="mt-0.5 shrink-0" /> {ring.templateName}</p>
              <p className="mt-1 text-sm text-customer-muted">{note}</p></div>
            {card && canDesign && <div className="flex flex-wrap gap-2">
              <Button asChild variant={active ? "customer-secondary" : "customer-primary"} size="customer">
                <StorefrontLink href={memoryPosterHref(card.cardId, order.id)}>{active ? "Edit memory" : card.hasLetter ? "Continue designing" : "Design your memory"}</StorefrontLink>
              </Button>
              {active && cardHref && <Button asChild variant="customer-secondary" size="customer">
                <StorefrontLink href={`${cardHref}#memory-experience`}><ScanLine aria-hidden /> Open Memory &amp; WebAR</StorefrontLink>
              </Button>}
            </div>}
          </div>;
        })}
      </div>
    </OrderSection>}
    {!design && ([result.consents, result.personalizationSources].some((record) =>
      record.state === "unavailable" || (record.state === "ready" && record.value.length > 0))) &&
      <OrderSection id="order-personalization" title="Personalization">
        <OrderRecords group="personalization" {...{ result, openPayment, refresh }} />
      </OrderSection>}
    <OrderDocuments id="order-activity"
      invoice={result.invoice.state !== "absent" && <OrderInvoice orderId={order.id} invoice={result.invoice} />}
      activity={<AccountOrderTimelinePanel key={order.id} orderId={order.id} buttonClass={actionClass} />}
      production={authorization && !priorityProof && productionProof}
      confirmations={(result.confirmations.state === "unavailable" || (result.confirmations.state === "ready" && result.confirmations.value.length > 0)) &&
        <OrderConfirmations record={result.confirmations} />} />
    {support && <OrderSection id="order-support" title="Order support" split>
      <OrderSupportActions>
        {cancellation}
        <PreProductionCancellation key={`direct-${order.id}`} audience="account" orderId={order.id} orderNo={order.orderNo}
          orderStatus={order.status} buttonClass={actionClass} panelClass={detailSection} onCheckOrder={refresh} />
      </OrderSupportActions>
    </OrderSection>}
  </OrderDetailLayout>;
}
