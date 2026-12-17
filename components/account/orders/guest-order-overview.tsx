import { useState, type ReactNode, type Ref } from "react";
import { FileText } from "lucide-react";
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
import { actionClass as buttonClass, primaryAction, label, OrderRecordGroup } from "./account-order-records";
import { OrderDetailLayout, OrderRingRow, OrderSection, OrderSupportActions, detailSection as panelClass, orderMoney as money, quoteFinance } from "./order-detail-layout";
import { OrderHandover, orderHasHandover } from "./order-handover";
import type { LoadGuestOrder, Selection } from "./guest-order-view";
import { openOrderTask } from "./order-gallery-navigation";
import { orderActionPresentation } from "@/lib/orders/order-action-presentation";
import { OrderProductionWaitNotice } from "./order-production-wait";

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


export function GuestOrderOverview({ result, selection, load, pending, heading, back }: {
  result: GuestOrderView; selection: Selection; pending: boolean; heading: Ref<HTMLHeadingElement>; back: ReactNode;
  load: LoadGuestOrder;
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
  const accepted = published.filter(({ quoteType, status }) => quoteType === "FINAL" && status === "ACCEPTED");
  const summary = currentQuote ?? (accepted.length === 1 ? accepted[0] : undefined);
  const history = published.filter(({ id }) => id !== currentQuote?.id);
  const finance = summary && quoteFinance(summary);
  const cancellation = <OrderCancellationRequest key={`request-${order.id}`} actor="guest" orderId={order.id}
    orderStatus={order.status} current={result.cancellation} panelClass={panelClass} />;
  const { paymentPrimary, handoverFirst: priorityHandover } = orderActionPresentation({
    quote: Boolean(currentQuote), payment: Boolean(showPayment), handover: handover && order.status === "READY_FOR_HANDOVER",
  });
  const receiving = handover && <OrderHandover order={order} scope="guest" pickupAvailable={result.storeHandoverStatusAvailable}
    buttonClass={buttonClass} onGuestAccessExpired={() => load(selection, false)} onOrderUpdated={() => load(selection, false)} />;
  const productionProof = authorization && <OrderProductionAuthorization key={`production-${order.id}`} orderId={order.id} scope="guest"
    buttonClass={buttonClass} panelClass={panelClass} onGuestAccessExpired={() => load(selection, false)} />;
  const productionWait = !activeCancellation && order.productionWait;
  const priority = confirmation || activeCancellation || currentQuote || showPayment || authorizationPending || priorityHandover || productionWait ? <>
    {confirmation && <PaymentConfirmed payment={confirmation} order={{ reference: order.orderNo }} />}
    {activeCancellation && <div id="order-support" className="scroll-mt-24">{cancellation}</div>}
    {productionWait && <OrderProductionWaitNotice wait={productionWait} />}
    {currentQuote && <OrderSection id="current-quote" title="Review your final quote">
      <p className="text-sm">{currentQuote.quoteNo} · Version {currentQuote.versionNo}</p>
      <button type="button" className={`${primaryAction} mt-3`} disabled={pending}
        onClick={() => openOrderTask("quote", currentQuote)}>Review quote</button>
    </OrderSection>}
    {showPayment && <OrderPayOsPayment key={order.id} orderId={order.id} scope="guest" emphasized={paymentPrimary} disabled={pending}
      onAccessExpired={() => load(selection, false)} onOrderUpdated={() => load(selection, false, true)} onPaymentConfirmed={setConfirmation} />}
    {authorizationPending && !currentQuote && productionProof}
    {priorityHandover && receiving}
  </> : undefined;

  return <OrderDetailLayout order={order} back={back} heading={heading} priority={priority} finance={finance} ringCount={result.rings.length}
    links={[
      { id: "order-rings", label: "Your rings" }, { id: "order-payments", label: "Payments & quotes" },
      ...(handover ? [{ id: "order-handover", label: "Receiving" }] : []),
      ...(support || activeCancellation ? [{ id: "order-support", label: "Order support" }] : []),
    ]}
    rings={<OrderSection id="order-rings" title="Your rings">
      <ul className="divide-y divide-customer-border/35">
        {result.rings.map((ring) => <OrderRingRow key={ring.itemNo} itemNo={ring.itemNo} name={ring.templateName} multiple={result.rings.length > 1}>
          {ring.claimTarget && canStartOrderClaim(order) && <GuestRingClaim key={ring.claimTarget.versionId}
            orderId={order.id} ringNo={ring.itemNo} target={ring.claimTarget} />}
        </OrderRingRow>)}
      </ul>
    </OrderSection>}>
    {authorization && (!authorizationPending || currentQuote) && <OrderSection id="order-documents" title="Documents">{productionProof}</OrderSection>}
    {!priorityHandover && receiving}
    <OrderSection id="order-payments" title="Payments & quotes">
      {(!currentQuote || history.length > 0) && <OrderRecordGroup title="Quote history" icon={FileText}>
        {result.quotes.state === "unavailable" ? <p className="text-sm">Quotes are temporarily unavailable.</p> :
          !history.length ? <p className="text-sm">No published quotes are available.</p> :
            <ul className="divide-y divide-customer-border/35 text-sm">
              {history.map((quote) => (
                <li key={quote.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 wrap-anywhere">
                    <p className="font-semibold">{quote.quoteNo}</p>
                    <p>Version {quote.versionNo} · {label(quote.status)} · {money(quote.totalAmount, quote.currency)}</p>
                  </div>
                  <button type="button" className={buttonClass} aria-label={`View quote ${quote.quoteNo}`} disabled={pending}
                    onClick={() => openOrderTask("quote", quote)}>View quote</button>
                </li>
              ))}
            </ul>}
      </OrderRecordGroup>}
      {result.invoiceAvailable && <button type="button" className={buttonClass} disabled={pending}
        onClick={() => load({ ...selection, invoice: true })}>View invoice summary</button>}
      {result.paymentsAvailable && <button type="button" className={buttonClass} disabled={pending}
        onClick={() => load({ ...selection, payments: true })}>View payment activity</button>}
    </OrderSection>
    {support && <OrderSection id="order-support" title="Order support">
      <OrderSupportActions>
        {cancellation}
        <PreProductionCancellation key={`direct-${order.id}`} audience="guest" orderId={order.id} orderNo={order.orderNo}
          orderStatus={order.status} buttonClass={buttonClass} panelClass={panelClass} onCheckOrder={() => load(selection, false)} />
      </OrderSupportActions>
    </OrderSection>}
  </OrderDetailLayout>;
}
