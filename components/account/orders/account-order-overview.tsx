import { readInitialDeposit } from "@/lib/orders/initial-deposit";
import { canOfferPayment, hasFingerprint as includesFingerprint, fingerprintSubmitted } from "@/lib/orders/mainflow";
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
import { orderDesignProgress, orderRingReviewLabel } from "@/lib/orders/order-customer-status";
import { OrderDetailLayout, OrderRingGallery, OrderRingRow, OrderSection, OrderSupportActions, detailSection, quoteFinance } from "./order-detail-layout";
import { actionClass, secondaryAction, NextPayment, OrderRecords, label, personalizationLabels } from "./account-order-records";
import { OrderDocuments, OrderInvoice } from "./order-documents";
import { OrderHandover, orderHasHandover } from "./order-handover";

import { orderActionPresentation } from "@/lib/orders/order-action-presentation";
import { OrderProductionWaitNotice } from "./order-production-wait";
import actions from "./order-actions.module.css";
import { OrderPersonalization } from "./order-personalization";
import { BookHeart, FileText, ScanLine, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { hasOrderRingMemory, isMemoryOrderAfterDeposit, isPendingMemoryDesignStage, memoryPosterHref } from "@/lib/orders/memory-design-context";
import { hasPaidSoundwaveDeposit } from "@/lib/account-soundwave";

export function AccountOrderOverview({ result, back, heading, refresh, openRingDetails, openRingClaim, openPayment }: {
  result: AccountOrderView; back: ReactNode; heading: Ref<HTMLHeadingElement>; refresh: () => void;
  openRingDetails: (ringId: string) => void; openRingClaim: (ringId: string) => void; openPayment: (paymentId: string) => void;
}) {
  const { order } = result;
  const [hold, setHold] = useState<{ orderId: string; date: string; payBy: string }>();
  const deliveryHold = order.fulfillmentMode === "DELIVERY" && hold?.orderId === order.id ? hold : undefined;
  const [confirmedHere, setConfirmation] = useState<PaymentConfirmation>();
  const recoveredDeposit = useDepositReturn("account", order.id, !confirmedHere && order.status !== "AWAITING_P1");
  const confirmation = confirmedHere ?? recoveredDeposit;
  const hasFingerprint = result.rings.some(({ personalizationPackage }) => includesFingerprint(personalizationPackage));
  const awaitingDesign = ["DESIGN_IN_PROGRESS", "AWAITING_FINGERPRINT"].includes(order.status);
  const design = awaitingDesign && result.rings.some(ring =>
    includesFingerprint(ring.personalizationPackage) && !fingerprintSubmitted(ring.review?.status));
  const progress = awaitingDesign ? orderDesignProgress(result.rings) : undefined;
  const memoryRings = isMemoryOrderAfterDeposit(order.status) ? result.rings.filter(hasOrderRingMemory) : [];
  const pendingMemoryStage = isPendingMemoryDesignStage(order.status, result.cancellation?.status);
  const paidMemoryDeposit = result.payments.state === "ready" && hasPaidSoundwaveDeposit(result.payments.value);
  const activeCancellation = result.cancellation &&
    ["REQUESTED", "PROCESSING", "REFUND_PENDING"].includes(result.cancellation.status);
  const support = !activeCancellation && (Boolean(result.cancellation) || canReviewDirectCancellation(order.status, "account") ||
    postLockCancellationOrderStatus.safeParse(order.status).success || paidPreLockCancellationStatus.safeParse(order.status).success);
  const handover = orderHasHandover(order, result.storeHandoverStatusAvailable);
  const authorization = productionAuthorizationStatus.safeParse(order.status).success;
  const invoice = result.invoice.state === "ready" ? result.invoice.value : undefined;
  const due = result.nextPayment.state === "ready" && canOfferPayment(order.status, result.nextPayment.value.stage)
    ? result.nextPayment.value : undefined;
  const deposit = order.status === "AWAITING_P1" ? readInitialDeposit(result, order.id, Date.now()) : null;
  const canOpenPayment = order.status !== "AWAITING_P1" || (deposit && ("due" in deposit || deposit.state === "pending"));
  const showPayment = Boolean(canOpenPayment) && !activeCancellation && !order.productionWait && Boolean(due && due.canPay && due.currency === "VND" &&
    due.amountDue > 0 && due.stage !== confirmation?.stage);
  const { handoverFirst: priorityHandover } = orderActionPresentation({
    quote: false, payment: showPayment, handover,
  });
  const quote = (result.quotes.state === "ready" ? result.quotes.value
    .filter(({ status, totalAmount, currency }) => ["ACCEPTED", "CONFIRMED"].includes(status) &&
      (!due || (due.orderTotal === totalAmount && due.currency === currency)))
    .toSorted((left, right) => Date.parse(right.issuedAt ?? right.createdAt) - Date.parse(left.issuedAt ?? left.createdAt))[0] : undefined);
  const finance = invoice ? { label: "Invoice total", amount: invoice.totalAmount, currency: invoice.currency,
    paid: invoice.totalPaidAmount, remaining: invoice.remainingAmount,
    breakdown: invoice.items.map(({ description, componentType, lineAmount, ringNumber }) => ({
      label: description ?? label(componentType), amount: lineAmount, ringNumber,
    })),
  } : due ? { ...(quote && quoteFinance(quote)), label: "Order total", amount: due.orderTotal, currency: due.currency,
    paid: due.paidAmount, due: confirmation?.stage === due.stage ? undefined : due.amountDue,
  } : quote ? quoteFinance(quote) : order.productTotal ? { label: "Ring total", amount: order.productTotal, currency: "VND" } : undefined;
  const cancellation = <OrderCancellationRequest key={`request-${order.id}`} actor="account" orderId={order.id}
    orderStatus={order.status} current={result.cancellation} panelClass={detailSection} />;
  const receiving = handover && <OrderHandover onHold={setHold} order={order} scope="account" pickupAvailable={result.storeHandoverStatusAvailable}
    buttonClass={actionClass} onOrderUpdated={refresh} />;
  const productionProof = authorization && <OrderProductionAuthorization key={`production-${order.id}`} orderId={order.id} scope="account"
    buttonClass={actionClass} panelClass="" showTitle={false} />;
  const productionWait = !activeCancellation && order.productionWait;
  const priority = (confirmation || activeCancellation || design || productionWait) ? <>
    {confirmation && <PaymentConfirmed payment={confirmation} order={{ reference: order.orderNo, personalized: hasFingerprint }} />}
    {activeCancellation && <div id="order-cancellation" className="scroll-mt-24">{cancellation}</div>}
    {productionWait && <OrderProductionWaitNotice wait={productionWait} />}
    {design && <section id="order-personalization" className={actions.print} aria-label="Fingerprint details">
        <OrderPersonalization key={order.id} {...{ result, refresh }} />
        <OrderRecords group="personalization" {...{ result, openPayment, refresh }} />
    </section>}
  </> : undefined;

  return <OrderDetailLayout key={order.id} order={order} back={back} heading={heading} priority={priority} pieces={result.rings}
    hasHandover={handover} receiving={receiving}
    payment={showPayment && <NextPayment orderId={order.id} record={result.nextPayment} deliveryHold={deliveryHold} refresh={refresh} emphasized={false}
      onPaymentConfirmed={setConfirmation} />}
    nextAction={confirmation ? "View confirmation" : activeCancellation ? "View cancellation" : productionWait ? "View update" :
      design ? "Fingerprint details" : priorityHandover ? "Receiving details" : undefined}
    finance={finance} statusTitle={design && result.fingerprintSources?.some(source => source.ringId === progress?.ringId && source.status === "READY")
      ? "Fingerprint review" : progress?.title}
    personalized={hasFingerprint}
    invoice={result.invoice.state !== "absent" && <OrderInvoice orderId={order.id} invoice={result.invoice} />}
    support={<OrderSection id="order-support" title="Order support" split>
      <OrderSupportActions>
        {support && <>
          {cancellation}
          <PreProductionCancellation key={`direct-${order.id}`} audience="account" orderId={order.id} orderNo={order.orderNo}
          orderStatus={order.status} buttonClass={actionClass} panelClass={detailSection} onCheckOrder={refresh} />
        </>}
      </OrderSupportActions>
    </OrderSection>}
    financialRecords={<OrderRecords group="payments" {...{ result, openPayment, refresh }} />}
    rings={result.rings.length > 0 && <OrderRingGallery>
        {result.rings.map((ring) => {
          const review = !includesFingerprint(ring.personalizationPackage) ? undefined : orderRingReviewLabel(ring.review);
          const configuration = [ring.materialName, ring.targetSize && `Size ${ring.targetSize}`,
            ring.personalizationPackage && ring.personalizationPackage !== "NONE" && personalizationLabels[ring.personalizationPackage]].filter(Boolean).join(" · ");
          return <OrderRingRow key={ring.id} itemNo={ring.itemNo} name={ring.templateName} multiple={result.rings.length > 1}
            review={review} details={configuration} preview={ring.preview} materialName={ring.materialName}>
            <button type="button" className={secondaryAction} aria-haspopup="dialog" aria-label={`View specifications for ${ring.templateName}, ring ${ring.itemNo}`}
              onClick={() => openRingDetails(ring.id)}><FileText aria-hidden size={15} /> View specifications</button>
            {canStartOrderClaim(order) && <button type="button" data-ring-claim className={actionClass} aria-label={`Start a claim for ring ${ring.itemNo}`}
              onClick={() => openRingClaim(ring.id)}><ShieldCheck size={18} aria-hidden /> Start a claim</button>}
          </OrderRingRow>;
        })}
    </OrderRingGallery>}>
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
    {order.status !== "AWAITING_P1" && !design && ([result.consents, result.personalizationSources].some((record) =>
      record.state === "unavailable" || (record.state === "ready" && record.value.length > 0))) &&
      <OrderSection id="order-personalization" title="Personalization">
        <OrderRecords group="personalization" {...{ result, openPayment, refresh }} />
      </OrderSection>}
    <OrderDocuments id="order-activity"
      activity={<AccountOrderTimelinePanel key={order.id} orderId={order.id} payments={result.payments} buttonClass={actionClass} />}
      production={productionProof} />
  </OrderDetailLayout>;
}
