"use client";

import { ArrowRight, Fingerprint } from "lucide-react";
import styles from "./deposit.module.css";
import { useEffect, useState } from "react";
import { OrderPayOsPayment, useDepositReturn, type PaymentConfirmation } from "@/components/account/order-pay-os-payment";
import { Button } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import type { FolioItem } from "@/components/ui/folio";
import { FolioBillDialog } from "@/components/ui/folio-dialogs";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { guestInvoiceViewSchema, guestOrderViewSchema } from "@/lib/guest-orders";
import { accountOrderViewSchema } from "@/lib/account-orders";
import { readCheckoutDepositReceipt } from "@/lib/catalog/checkout-deposit-receipt";
import { readInitialDeposit } from "@/lib/orders/initial-deposit";
import { belongsInOrders, depositCartHref, engravingNames, hasFingerprint, productDeposit } from "@/lib/orders/mainflow";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { DepositPresentation } from "./deposit-presentation";
import { CheckoutRingThumbnail } from "./checkout-summary";

type DepositRing = FolioItem & { design?: DesignPreviewDescriptor; material?: string; service?: string };
export type DepositOrder = {
  contact?: { name: string; phone: string; email: string; address?: string; store?: string };
  deposited: boolean; reference: string; items: DepositRing[]; canPay: boolean; productTotal: number | null; fulfillmentMode?: string | null; estimatedDeliveryFee?: number; due: number | null };

export function CheckoutDeposit({ orderId, scope, initial }: { initial?: DepositOrder; orderId: string; scope: "guest" | "account" }) {
  const [result, setResult] = useState<DepositOrder | null>();
  const [paid, setPaid] = useState<PaymentConfirmation>();
  const [invoiceBalance, setInvoiceBalance] = useState<number>();
  const [issuedReceipt, setIssuedReceipt] = useState<{ attemptId: string; reference: string; amount: number; issuedAt: string }>();
  const [reload, setReload] = useState(0);
  const bag = depositCartHref(scope === "guest", orderId);
  const orderHref = `/orders?${new URLSearchParams({ order: orderId, ...(scope === "guest" && { view: "guest" }) })}`;
  const recovered = useDepositReturn(scope, orderId, Boolean(result && !paid));
  const confirmation = paid?.stage === "DEPOSIT_P1" ? paid : recovered;
  const accepted = confirmation && result?.productTotal && confirmation.amount === productDeposit(result.productTotal)
    ? confirmation : undefined;

  useEffect(() => {
    const controller = new AbortController();
    const read = async () => {
      const response = await fetch(`/api/${scope}/orders?${new URLSearchParams({ order: orderId })}`, {
        cache: "no-store", credentials: "same-origin", redirect: "error",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
      });
      const payload = response.ok ? await response.json() : undefined;
      if (controller.signal.aborted) return;
      if (scope === "guest") {
        const parsed = guestOrderViewSchema.safeParse(payload).data;
        setResult(parsed?.order.id === orderId ? {
          deposited: belongsInOrders(parsed.order), reference: parsed.order.orderNo,
          items: parsed.rings.map(({ itemNo, templateName, materialName, targetSize, preview }) => ({
            id: String(itemNo), name: templateName, material: materialName, design: preview, quantity: 1, amount: parsed.rings.length === 1 ? parsed.order.productTotal ?? null : null, omitMissingPrice: true,
            metadata: [materialName, targetSize && `Size ${targetSize}`].filter((value): value is string => Boolean(value)),
          })),
          canPay: Boolean(!parsed.order.depositVerified && parsed.paymentsAvailable && (!parsed.cancellation || parsed.cancellation.status === "REJECTED") && parsed.order.status === "AWAITING_P1" && !parsed.order.productionWait),
          productTotal: parsed.order.productTotal ?? null,
          fulfillmentMode: parsed.order.fulfillmentMode, estimatedDeliveryFee: parsed.order.estimatedDeliveryFee,
          due: !parsed.order.depositVerified && parsed.order.productTotal && parsed.order.status === "AWAITING_P1" ? productDeposit(parsed.order.productTotal) : null,
        } : null);
      } else {
        const parsed = accountOrderViewSchema.safeParse(payload).data;
        if (parsed?.order.id !== orderId) { setResult(null); return; }
        const payment = readInitialDeposit(parsed, orderId, Date.now());
        const canPay = !!payment && ("due" in payment || payment.state === "pending");
        setResult({
          deposited: belongsInOrders(parsed.order), reference: parsed.order.orderNo,
          items: parsed.rings.map(({ id, templateName, materialName, targetSize, personalizationPackage, preview }) => ({
            id, name: templateName, material: materialName, design: preview, quantity: 1, amount: parsed.rings.length === 1 ? parsed.order.productTotal ?? null : null, omitMissingPrice: true, service: personalizationPackage,
            metadata: [materialName, targetSize && `Size ${targetSize}`,
              personalizationPackage && engravingNames[personalizationPackage]].filter((value): value is string => Boolean(value)),
          })),
          canPay,
          productTotal: parsed.order.productTotal ?? null,
          fulfillmentMode: parsed.order.fulfillmentMode, estimatedDeliveryFee: parsed.order.estimatedDeliveryFee,
          due: canPay && parsed.order.productTotal ? productDeposit(parsed.order.productTotal) : null,
        });
      }
    };
    void read().catch(() => { if (!controller.signal.aborted) setResult(null); });
    return () => controller.abort();
  }, [orderId, scope, reload]);

  const acceptedAmount = accepted?.amount;
  useEffect(() => {
    if (acceptedAmount === undefined) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ order: orderId, ...(scope === "guest" && { invoice: "summary" }) });
    void fetch(`/api/${scope}/orders?${query}`, { cache: "no-store", credentials: "same-origin",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]) })
      .then(async (response) => {
        if (!response.ok) return;
        const payload: unknown = await response.json();
        if (controller.signal.aborted) return;
        const guest = scope === "guest" ? guestInvoiceViewSchema.safeParse(payload).data : undefined;
        const account = scope === "account" ? accountOrderViewSchema.safeParse(payload).data : undefined;
        const invoice = guest?.orderId === orderId ? guest.invoice : account?.order.id === orderId ? account.invoice : undefined;
        if (invoice?.state === "ready" && invoice.value.totalPaidAmount >= acceptedAmount && invoice.value.currency === "VND") {
          setInvoiceBalance(invoice.value.remainingAmount);
        }
      }).catch(() => { /* Invoice figures remain optional until issued. */ });
    return () => controller.abort();
  }, [acceptedAmount, orderId, scope]);

  const attemptId = accepted?.attemptId;
  const orderReference = result?.reference;
  useEffect(() => {
    if (!attemptId || !orderReference || acceptedAmount === undefined) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ order: orderId, receipt: attemptId });
    void fetch(`/api/${scope}/orders?${query}`, { credentials: "same-origin", redirect: "error", cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]) })
      .then(async (response) => {
        if (!response.ok) return;
        const receipt = readCheckoutDepositReceipt(await response.json(), { scope, orderId, orderReference, attemptId, deposit: acceptedAmount });
        if (receipt && !controller.signal.aborted) {
          setIssuedReceipt({ attemptId, reference: receipt.receiptNo, amount: receipt.amount, issuedAt: receipt.issuedAt });
        }
      }).catch(() => { /* An unavailable receipt can still be checked from the order. */ });
    return () => controller.abort();
  }, [attemptId, acceptedAmount, orderId, orderReference, scope]);

  const receipt = accepted && issuedReceipt?.attemptId === accepted.attemptId ? issuedReceipt : undefined;
  const matching = initial && result && initial.reference === result.reference && initial.productTotal === result.productTotal &&
    initial.fulfillmentMode === result.fulfillmentMode && initial.items.length === result.items.length;
  const display = matching ? { ...result, contact: initial.contact, items: initial.items } : result === undefined ? initial : result;
  const fingerprint = display?.items.some(({ service }) => hasFingerprint(service));
  const complete = Boolean(result && (accepted || result.deposited));

  return <DepositPresentation result={display} complete={complete} back={complete ? scope === "guest" ? "/orders?view=guest" : "/orders" : bag}
    paid={accepted?.amount} remaining={invoiceBalance}
    thumbnail={(item) => item.design && <CheckoutRingThumbnail design={item.design} materialName={item.material} />}>
    {complete && result ? <>
      {fingerprint ? <div className={styles.visit}><Fingerprint aria-hidden /><div>
        <strong>Next, visit Memora for your fingerprint.</strong>
        {display?.contact?.store && <p>{display.contact.store}</p>}
        <p>After capture, check the scale and rotation in Studio, then submit your print.</p>
      </div></div> : <p>Follow your rings through production and check {result.fulfillmentMode === "PICKUP" ? "pickup" : "delivery"} updates in Orders.</p>}
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="customer-primary" size="customer"><Link className={styles.primary} href={orderHref}>View order <ArrowRight aria-hidden /></Link></Button>
        {receipt && <FolioBillDialog title="Payment receipt" items={[]}
          document={{ kind: "issued-receipt", orderReference: result.reference, receiptReference: receipt.reference,
            receivedAmount: receipt.amount, issuedAt: receipt.issuedAt }}
          trigger={<Button variant="customer-secondary" size="customer">View receipt</Button>} />}
      </div>
    </> : result === undefined ? <p role="status">Checking your order…</p>
      : result?.canPay && result.due != null ? <OrderPayOsPayment orderId={orderId} scope={scope} checkoutFlow emphasized={false}
        startDeposit={Boolean(matching && initial?.due === result.due && reload === 0)}
        saveHref={bag}
        due={{ stage: "DEPOSIT_P1", amountDue: result.due, currency: "VND" }}
        onPaymentConfirmed={setPaid} />
        : <>
          <CustomerNotice tone="neutral">Return to your shopping bag to check the deposit status.</CustomerNotice>
          <Button type="button" variant="customer-secondary" size="customer" onClick={() => {
            setResult(undefined); setReload((value) => value + 1);
          }}>Refresh status</Button>
        </>}
  </DepositPresentation>;
}
