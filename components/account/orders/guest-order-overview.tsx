import { ShieldCheck } from "lucide-react";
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
import { productDeposit, balanceStates } from "@/lib/orders/mainflow";
import type { GuestOrderView } from "@/lib/guest-orders";
import { actionClass as buttonClass, primaryAction } from "./account-order-records";
import { OrderDetailLayout, OrderRingGallery, OrderRingRow, OrderSection, OrderSupportActions, detailSection as panelClass, quoteFinance } from "./order-detail-layout";
import { GuestOrderActivity } from "@/components/account/account-order-timeline";
import { InvoiceDocument, OrderDocuments } from "./order-documents";
import { OrderHandover, orderHasHandover } from "./order-handover";
import type { LoadGuestOrder, Selection } from "./guest-order-view";

import { GuestPaymentActivity } from "./guest-payment-activity";
import { orderActionPresentation } from "@/lib/orders/order-action-presentation";
import { OrderProductionWaitNotice } from "./order-production-wait";
import { GuestRingSpecifications } from "./order-ring-details-dialog";

function GuestRingClaim({ orderId, ringNo, target }: { orderId: string; ringNo: number; target: { ringItemId: string; versionId: string } }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={open ? "basis-full" : "contents"}>
      <button type="button" data-ring-claim className={buttonClass} aria-expanded={open} aria-label={`${open ? "Close claim form" : "Start a claim"} for ring ${ringNo}`}
        onClick={() => setOpen(!open)}><ShieldCheck size={18} aria-hidden /> {open ? "Close claim form" : "Start a claim"}</button>
      {open && <AccountOrderClaim audience="guest" orderId={orderId} {...target} buttonClass={buttonClass} />}
    </div>
  );
}


export function GuestOrderOverview({ result, selection, load, pending, heading, back }: {
  result: GuestOrderView; selection: Selection; pending: boolean; heading: Ref<HTMLHeadingElement>; back: ReactNode;
  load: LoadGuestOrder;
}) {
  const { order } = result;
  const [hold, setHold] = useState<{ orderId: string; date: string; payBy: string }>();
  const deliveryHold = order.fulfillmentMode === "DELIVERY" && hold?.orderId === order.id ? hold : undefined;
  const [confirmedHere, setConfirmation] = useState<PaymentConfirmation>();
  const recoveredDeposit = useDepositReturn("guest", order.id, !confirmedHere && order.status !== "AWAITING_P1");
  const confirmation = confirmedHere ?? recoveredDeposit;
  const handover = orderHasHandover(order, result.storeHandoverStatusAvailable);
  const showPayment = !["REQUESTED", "PROCESSING", "REFUND_PENDING"].includes(result.cancellation?.status ?? "") && result.paymentsAvailable &&
    ((balanceStates.includes(order.status) && confirmation?.stage !== "FINAL_P3") ||
      (order.status === "AWAITING_P1" && !order.depositVerified && !!order.productTotal && !order.productionWait && confirmation?.stage !== "DEPOSIT_P1"));
  const authorization = productionAuthorizationStatus.safeParse(order.status).success;
  const activeCancellation = result.cancellation && ["REQUESTED", "PROCESSING", "REFUND_PENDING"].includes(result.cancellation.status);
  const support = !activeCancellation && (Boolean(result.cancellation) || canReviewDirectCancellation(order.status, "guest") ||
    postLockCancellationOrderStatus.safeParse(order.status).success);
  const published = result.quotes.state === "ready" ? result.quotes.value : [];
  const accepted = published.filter(({ status }) => ["ACCEPTED", "CONFIRMED"].includes(status));
  const summary = accepted.length === 1 ? accepted[0] : undefined;
  const finance = summary ? quoteFinance(summary) : order.productTotal ? { label: "Ring total", amount: order.productTotal, currency: "VND" } : undefined;
  const cancellation = <OrderCancellationRequest key={`request-${order.id}`} actor="guest" orderId={order.id}
    orderStatus={order.status} current={result.cancellation} panelClass={panelClass} />;
  const { handoverFirst: priorityHandover } = orderActionPresentation({
    quote: false, payment: Boolean(showPayment), handover,
  });
  const receiving = handover && <OrderHandover onHold={setHold} order={order} scope="guest" pickupAvailable={result.storeHandoverStatusAvailable}
    buttonClass={buttonClass} onGuestAccessExpired={() => load(selection, false)} onOrderUpdated={() => load(selection, false)} />;
  const productionProof = authorization && <OrderProductionAuthorization key={`production-${order.id}`} orderId={order.id} scope="guest"
    buttonClass={buttonClass} panelClass="" showTitle={false} onGuestAccessExpired={() => load(selection, false)} />;
  const productionWait = !activeCancellation && order.productionWait;
  const priority = confirmation || activeCancellation || productionWait ? <>
    {confirmation && <PaymentConfirmed payment={confirmation} order={{ reference: order.orderNo }} />}
    {activeCancellation && <div id="order-cancellation" className="scroll-mt-24">{cancellation}</div>}
    {productionWait && <OrderProductionWaitNotice wait={productionWait} />}
  </> : undefined;

  return <OrderDetailLayout key={order.id} order={order} back={back} heading={heading} priority={priority} pieces={result.rings}
    hasHandover={handover} receiving={receiving}
    payment={showPayment && <OrderPayOsPayment depositOrder={order.status === "AWAITING_P1" && order.productTotal ? productDeposit(order.productTotal) : undefined} deliveryHold={deliveryHold} key={order.id} orderId={order.id} scope="guest" emphasized={false} disabled={pending}
      onAccessExpired={() => load(selection, false)} onOrderUpdated={() => load(selection, false, true)} onPaymentConfirmed={setConfirmation} />}
    nextAction={confirmation ? "View confirmation" : activeCancellation ? "View cancellation" : productionWait ? "View update" :
      priorityHandover ? "Receiving details" : undefined}
    finance={finance} personalized={false}
    invoice={result.invoiceAvailable && <InvoiceDocument>
        <button type="button" aria-haspopup="dialog" className={`${primaryAction} mt-3`} disabled={pending}
          onClick={() => load({ ...selection, invoice: true })}>View invoice summary</button>
      </InvoiceDocument>}
    support={<OrderSection id="order-support" title="Order support" split>
      <OrderSupportActions>
        {support && <>
          {cancellation}
          <PreProductionCancellation key={`direct-${order.id}`} audience="guest" orderId={order.id} orderNo={order.orderNo}
          orderStatus={order.status} buttonClass={buttonClass} panelClass={panelClass} onCheckOrder={() => load(selection, false)} />
        </>}
      </OrderSupportActions>
    </OrderSection>}
    financialRecords={<>
      {result.paymentsAvailable && <GuestPaymentActivity key={order.id} orderId={order.id}
        openPayment={(paymentId) => load({ ...selection, paymentId })} accessExpired={() => load(selection, false)} />}
    </>}
    rings={<OrderRingGallery>
        {result.rings.map((ring) => <OrderRingRow key={ring.itemNo} itemNo={ring.itemNo} name={ring.templateName} multiple={result.rings.length > 1}
          preview={ring.preview} materialName={ring.materialName} details={[ring.materialName, ring.targetSize && `Size ${ring.targetSize}`].filter(Boolean).join(" · ")}>
          <GuestRingSpecifications orderNo={order.orderNo} ring={ring} />
          {ring.claimTarget && canStartOrderClaim(order) && <GuestRingClaim key={ring.claimTarget.versionId}
            orderId={order.id} ringNo={ring.itemNo} target={ring.claimTarget} />}
        </OrderRingRow>)}
    </OrderRingGallery>}>
    <OrderDocuments id="order-documents" activity={<GuestOrderActivity order={order} />}
      production={productionProof} />
  </OrderDetailLayout>;
}
