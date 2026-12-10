import type { ReactNode, Ref } from "react";
import { AccountOrderTimelinePanel } from "@/components/account/account-order-timeline";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { OrderCancellationRequest } from "@/components/account/order-cancellation-request";
import { OrderProductionAuthorization } from "@/components/account/order-production-authorization";
import { PreProductionCancellation } from "@/components/account/pre-production-cancellation";
import { AccountConsentAcceptance } from "@/components/account/account-consent-acceptance";
import type { AccountOrderView } from "@/lib/account-orders";
import { canStartOrderClaim } from "@/lib/account-claim-submission";
import { productionAuthorizationStatus } from "@/lib/order-production-lock";
import { canReviewDirectCancellation } from "@/lib/pre-production-cancellation";
import { paidPreLockCancellationStatus, postLockCancellationOrderStatus } from "@/lib/order-cancellation";
import { orderQuoteToReview } from "@/lib/orders/order-customer-status";
import { OrderDetailLayout, OrderRingRow, OrderSection, detailSection } from "./order-detail-layout";
import { actionClass, primaryAction, NextPayment, OrderRecords } from "./account-order-records";
import { OrderHandover, orderHasHandover } from "./order-handover";
import { openOrderTask, useOrdersLocation } from "./order-gallery-navigation";
import { orderActionPresentation } from "@/lib/orders/order-action-presentation";
import { OrderProductionWaitNotice } from "./order-production-wait";

export function AccountOrderOverview({ result, back, heading, refresh, openRing, openPayment, openReceipt, soundwaveEnabled }: {
  result: AccountOrderView; back: ReactNode; heading: Ref<HTMLHeadingElement>; refresh: () => void;
  openRing: (ringId: string, claim?: true) => void; openPayment: (paymentId: string) => void; openReceipt: (transactionId: string) => void;
  soundwaveEnabled: boolean;
}) {
  const { order } = result;
  const search = useOrdersLocation();
  const uploadScopes = soundwaveEnabled ? result.soundwaveUploadScopes ?? [] : [];
  const design = order.status === "DESIGN_IN_PROGRESS";
  const needsFingerprintCapture = result.rings.some(({ personalizationPackage }) => personalizationPackage === "FINGERPRINT") &&
    result.consents.state === "ready" && result.consents.value.some(({ consentType, status, revokedAt }) =>
      consentType === "FINGERPRINT_PROCESSING" && status === "ACCEPTED" && !revokedAt) &&
    (result.personalizationSources.state === "absent" || (result.personalizationSources.state === "ready" &&
      !result.personalizationSources.value.some(({ sourceType }) => sourceType === "FINGERPRINT")));
  const activeCancellation = result.cancellation &&
    ["REQUESTED", "PROCESSING", "REFUND_PENDING"].includes(result.cancellation.status);
  const support = Boolean(result.cancellation) || canReviewDirectCancellation(order.status, "account") ||
    postLockCancellationOrderStatus.safeParse(order.status).success || paidPreLockCancellationStatus.safeParse(order.status).success;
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
  const finance = invoice ? { label: "Invoice total", amount: invoice.totalAmount, currency: invoice.currency }
    : result.nextPayment.state === "ready" ? { label: "Quoted total", amount: result.nextPayment.value.orderTotal, currency: result.nextPayment.value.currency } : undefined;
  const cancellation = <OrderCancellationRequest key={`request-${order.id}`} actor="account" orderId={order.id}
    orderStatus={order.status} current={result.cancellation} panelClass={detailSection} />;
  const receiving = handover && <OrderHandover order={order} scope="account" pickupAvailable={result.storeHandoverStatusAvailable}
    buttonClass={actionClass} onOrderUpdated={refresh} />;
  const productionProof = authorization && <OrderProductionAuthorization key={`production-${order.id}`} orderId={order.id} scope="account"
    buttonClass={actionClass} panelClass={detailSection} />;
  const productionWait = !activeCancellation && order.productionWait;
  const priority = (activeCancellation || currentQuote || result.nextPayment.state !== "absent" || design || authorizationPending || priorityHandover || productionWait) ? <>
    {activeCancellation && cancellation}
    {productionWait && <OrderProductionWaitNotice wait={productionWait} />}
    {currentQuote && <OrderSection id="current-quote" title="Review your final quote">
      <p className="text-sm">{currentQuote.quoteNo} · Version {currentQuote.versionNo}</p>
      <button type="button" className={`${primaryAction} mt-3`} onClick={() => openOrderTask("quote", currentQuote)}>Review quote</button>
    </OrderSection>}
    <NextPayment record={result.nextPayment} refresh={refresh} emphasized={paymentPrimary} />
    {design && <OrderSection id="order-personalization" title="Personalization">
      <AccountConsentAcceptance key={order.id} orderId={order.id} buttonClass={actionClass} panelClass={detailSection} refresh={refresh} />
      {needsFingerprintCapture && <section className="mt-4 border-t border-customer-border/40 pt-4">
        <h3 className="font-serif text-2xl">Capture your fingerprint</h3>
        <p className="mt-1 text-sm text-customer-muted">Visit our store to capture your fingerprint with the help of our team.</p>
      </section>}
          {uploadScopes.length > 0 && (
            <section className={detailSection} aria-label="SoundWave audio upload">
              <h3 className="text-lg font-semibold">SoundWave recordings</h3>
              <ul className="mt-3 grid min-w-0 gap-3">
                {uploadScopes.map((scope) => {
                  const [anchor, sibling] = scope.rings;
                  const label = sibling ? `Add shared recording for Rings ${anchor.itemNo} and ${sibling.itemNo}` : `Add recording for Ring ${anchor.itemNo}`;
                  const href = `/orders/${order.id}/personalize?${new URLSearchParams({ upload: anchor.id, return: `/order-status?${search}` })}`;
                  return <li key={anchor.id} className="min-w-0">
                    <StorefrontLink className={primaryAction} href={href}>{label}</StorefrontLink>
                  </li>;
                })}
              </ul>
            </section>
          )}

      <OrderRecords group="personalization" {...{ result, openPayment, openReceipt, refresh }} />
    </OrderSection>}
    {authorizationPending && !currentQuote && productionProof}
    {priorityHandover && receiving}
  </> : undefined;

  return <OrderDetailLayout order={order} back={back} heading={heading} priority={priority} finance={finance} ringCount={result.rings.length}
    links={[
      ...(result.rings.length ? [{ id: "order-rings", label: "Your rings" }] : []),
      { id: "order-payments", label: "Payments & quotes" },
      ...(handover ? [{ id: "order-handover", label: "Receiving" }] : []),
      { id: "order-activity", label: "Documents & activity" },
      ...(support ? [{ id: "order-support", label: "Order support" }] : []),
    ]}
    rings={result.rings.length > 0 && <OrderSection id="order-rings" title="Your rings">
      <ul className="divide-y divide-customer-border/35">
        {result.rings.map((ring) => <OrderRingRow key={ring.id} itemNo={ring.itemNo} name={ring.templateName} multiple={result.rings.length > 1}>
          <button type="button" className={actionClass} aria-label={`View ring ${ring.itemNo}`}
            onClick={() => openRing(ring.id)}>View ring</button>
          {canStartOrderClaim(order) && <button type="button" className={actionClass} aria-label={`Start a claim for ring ${ring.itemNo}`}
            onClick={() => openRing(ring.id, true)}>Start a claim</button>}
        </OrderRingRow>)}
      </ul>
    </OrderSection>}>
    {!priorityHandover && receiving}
    <OrderSection id="order-payments" title="Payments & quotes">
      <OrderRecords group="payments" excludedQuote={currentQuote?.id} {...{ result, openPayment, openReceipt, refresh }} />
    </OrderSection>
    {!design && ([result.consents, result.personalizationSources].some((record) =>
      record.state === "unavailable" || (record.state === "ready" && record.value.length > 0))) &&
      <OrderSection id="order-personalization" title="Personalization">
        <OrderRecords group="personalization" {...{ result, openPayment, openReceipt, refresh }} />
      </OrderSection>}
    <OrderSection id="order-activity" title="Documents & activity">
      <OrderRecords group="documents" {...{ result, openPayment, openReceipt, refresh }} />
      {(!authorizationPending || currentQuote) && productionProof}
      <AccountOrderTimelinePanel key={`activity-${order.id}`} orderId={order.id} buttonClass={actionClass} panelClass={detailSection} />
    </OrderSection>
    {support && <OrderSection id="order-support" title="Order support">
      {!activeCancellation && cancellation}
      <PreProductionCancellation key={`direct-${order.id}`} audience="account" orderId={order.id} orderNo={order.orderNo}
        orderStatus={order.status} buttonClass={actionClass} panelClass={detailSection} onCheckOrder={refresh} />
    </OrderSection>}
  </OrderDetailLayout>;
}
