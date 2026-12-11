import { useState, type ReactNode, type Ref } from "react";
import { PaymentConfirmed, type PaymentConfirmation } from "@/components/account/order-pay-os-payment";
import { AccountOrderTimelinePanel } from "@/components/account/account-order-timeline";
import { OrderCancellationRequest } from "@/components/account/order-cancellation-request";
import { OrderProductionAuthorization } from "@/components/account/order-production-authorization";
import { PreProductionCancellation } from "@/components/account/pre-production-cancellation";
import type { AccountOrderView } from "@/lib/account-orders";
import { canStartOrderClaim } from "@/lib/account-claim-submission";
import { productionAuthorizationStatus } from "@/lib/order-production-lock";
import { canReviewDirectCancellation } from "@/lib/pre-production-cancellation";
import { paidPreLockCancellationStatus, postLockCancellationOrderStatus } from "@/lib/order-cancellation";
import { orderDesignProgress, orderQuoteToReview, orderRingReviewLabel } from "@/lib/orders/order-customer-status";
import { OrderDetailLayout, OrderRingRow, OrderSection, OrderSupportActions, detailSection, quoteFinance } from "./order-detail-layout";
import { actionClass, primaryAction, NextPayment, OrderRecords, label } from "./account-order-records";
import { OrderHandover, orderHasHandover } from "./order-handover";
import { openOrderTask } from "./order-gallery-navigation";
import { orderActionPresentation } from "@/lib/orders/order-action-presentation";
import { OrderProductionWaitNotice } from "./order-production-wait";
import { OrderPersonalization } from "./order-personalization";

export function AccountOrderOverview({ result, back, heading, refresh, openRing, openPayment, openReceipt, soundwaveEnabled }: {
  result: AccountOrderView; back: ReactNode; heading: Ref<HTMLHeadingElement>; refresh: () => void;
  openRing: (ringId: string, claim?: true) => void; openPayment: (paymentId: string) => void; openReceipt: (transactionId: string) => void;
  soundwaveEnabled: boolean;
}) {
  const { order } = result;
  const [confirmation, setConfirmation] = useState<PaymentConfirmation>();
  const design = order.status === "DESIGN_IN_PROGRESS";
  const progress = design ? orderDesignProgress(result.rings) : undefined;
  const designRing = progress?.ringId ?? result.rings[0]?.id;
  const activeCancellation = result.cancellation &&
    ["REQUESTED", "PROCESSING", "REFUND_PENDING"].includes(result.cancellation.status);
  const support = !activeCancellation && (Boolean(result.cancellation) || canReviewDirectCancellation(order.status, "account") ||
    postLockCancellationOrderStatus.safeParse(order.status).success || paidPreLockCancellationStatus.safeParse(order.status).success);
  const handover = orderHasHandover(order, result.storeHandoverStatusAvailable);
  const authorization = productionAuthorizationStatus.safeParse(order.status).success;
  const authorizationPending = order.status === "AWAITING_FINAL_CONFIRMATION";
  const currentQuote = result.quotes.state === "ready" ? orderQuoteToReview(order.status, result.quotes.value) : undefined;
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
  const productionProof = authorization && <OrderProductionAuthorization key={`production-${order.id}`} orderId={order.id} scope="account"
    buttonClass={actionClass} panelClass={detailSection} />;
  const productionWait = !activeCancellation && order.productionWait;
  const showHistory = result.quotes.state === "unavailable" || result.payments.state === "unavailable" ||
    (result.quotes.state === "ready" && result.quotes.value.some(({ id }) => id !== currentQuote?.id)) ||
    (result.payments.state === "ready" && result.payments.value.length > 0);
  const showPayment = (result.nextPayment.state === "unavailable" && !confirmation) ||
    (result.nextPayment.state === "ready" && result.nextPayment.value.amountDue > 0 && result.nextPayment.value.stage !== confirmation?.stage);
  const priority = (confirmation || activeCancellation || currentQuote || showPayment || design || authorizationPending || priorityHandover || productionWait) ? <>
    {confirmation && <PaymentConfirmed payment={confirmation} />}
    {activeCancellation && <div id="order-support" className="scroll-mt-24">{cancellation}</div>}
    {productionWait && <OrderProductionWaitNotice wait={productionWait} />}
    {currentQuote && <OrderSection id="current-quote" title="Review your final quote">
      <p className="text-sm">{currentQuote.quoteNo} · Version {currentQuote.versionNo}</p>
      <button type="button" className={`${primaryAction} mt-3`} onClick={() => openOrderTask("quote", currentQuote)}>Review quote</button>
    </OrderSection>}
    {showPayment && <NextPayment orderId={order.id} record={result.nextPayment} refresh={refresh} emphasized={paymentPrimary}
      onPaymentConfirmed={setConfirmation} />}
    {design && <OrderSection id="order-personalization" title="Personalization" borderless>
      <div className="grid min-w-0 gap-5">
        <OrderPersonalization key={order.id} {...{ result, refresh, soundwaveEnabled }} />
        {designRing && <button type="button" className={`${primaryAction} w-fit`} onClick={() => openRing(designRing)}>
          {result.rings.length > 1 ? "View ring designs" : "View ring design"}
        </button>}
        <OrderRecords group="personalization" {...{ result, openPayment, openReceipt, refresh }} />
      </div>
    </OrderSection>}
    {authorizationPending && !currentQuote && productionProof}
    {priorityHandover && receiving}
  </> : undefined;

  return <OrderDetailLayout order={order} back={back} heading={heading} priority={priority} finance={finance} ringCount={result.rings.length} statusTitle={progress?.title}
    links={[
      ...(result.rings.length ? [{ id: "order-rings", label: "Your rings" }] : []),
      ...(showHistory ? [{ id: "order-payments", label: "Payments & quotes" }] : []),
      ...(handover ? [{ id: "order-handover", label: "Receiving" }] : []),
      { id: "order-activity", label: "Documents & activity" },
      ...(support || activeCancellation ? [{ id: "order-support", label: "Order support" }] : []),
    ]}
    rings={result.rings.length > 0 && <OrderSection id="order-rings" title="Your rings">
      <ul className="divide-y divide-customer-border/35">
        {result.rings.map((ring) => <OrderRingRow key={ring.id} itemNo={ring.itemNo} name={ring.templateName} multiple={result.rings.length > 1}>
          {ring.review && <span className="text-sm font-medium text-customer-muted">{orderRingReviewLabel(ring.review)}</span>}
          {canStartOrderClaim(order) && <button type="button" className={actionClass} aria-label={`Start a claim for ring ${ring.itemNo}`}
            onClick={() => openRing(ring.id, true)}>Start a claim</button>}
        </OrderRingRow>)}
      </ul>
      {!design && designRing && <button type="button" className={`${actionClass} mt-3`} onClick={() => openRing(designRing)}>
        {result.rings.length > 1 ? "View ring designs" : "View ring design"}
      </button>}
    </OrderSection>}>
    {!priorityHandover && receiving}
    {showHistory && <OrderSection id="order-payments" title="Payments & quotes">
      <OrderRecords group="payments" excludedQuote={currentQuote?.id} {...{ result, openPayment, openReceipt, refresh }} />
    </OrderSection>}
    {!design && ([result.consents, result.personalizationSources].some((record) =>
      record.state === "unavailable" || (record.state === "ready" && record.value.length > 0))) &&
      <OrderSection id="order-personalization" title="Personalization">
        <OrderRecords group="personalization" {...{ result, openPayment, openReceipt, refresh }} />
      </OrderSection>}
    <OrderSection id="order-activity" title="Documents & activity">
      <div className="grid gap-2.5">
        <OrderRecords group="documents" {...{ result, openPayment, openReceipt, refresh }} />
        {(!authorizationPending || currentQuote) && productionProof}
        <AccountOrderTimelinePanel key={`activity-${order.id}`} orderId={order.id} buttonClass={actionClass} />
      </div>
    </OrderSection>
    {support && <OrderSection id="order-support" title="Order support">
      <OrderSupportActions>
        {cancellation}
        <PreProductionCancellation key={`direct-${order.id}`} audience="account" orderId={order.id} orderNo={order.orderNo}
          orderStatus={order.status} buttonClass={actionClass} panelClass={detailSection} onCheckOrder={refresh} />
      </OrderSupportActions>
    </OrderSection>}
  </OrderDetailLayout>;
}
