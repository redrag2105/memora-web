"use client";

import { useEffect, useState } from "react";
import { OrderPayOsPayment, useDepositReturn, type PaymentConfirmation } from "@/components/account/order-pay-os-payment";
import { Button } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { FolioBill, FolioPaper, type FolioItem } from "@/components/ui/folio";
import { FolioBillDialog } from "@/components/ui/folio-dialogs";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { guestInvoiceViewSchema, guestOrderViewSchema } from "@/lib/guest-orders";
import { accountOrderViewSchema } from "@/lib/account-orders";
import { readCheckoutDepositReceipt } from "@/lib/catalog/checkout-deposit-receipt";
import { engravingNames, hasFingerprint, productDeposit } from "@/lib/orders/mainflow";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import type { FolioDocument } from "@/lib/ui/folio-document";
import { CheckoutFrame } from "./checkout-frame";
import { CheckoutComplete } from "./checkout-complete";
import { CheckoutRingThumbnail } from "./checkout-summary";
import styles from "./checkout.module.css";

type DepositRing = FolioItem & { design?: DesignPreviewDescriptor; material?: string; service?: string };
type DepositOrder = { reference: string; items: DepositRing[]; canPay: boolean; productTotal: number | null; pickup: boolean; estimatedDeliveryFee?: number; due: number | null };

export function CheckoutDeposit({ orderId, scope }: { orderId: string; scope: "guest" | "account" }) {
  const [result, setResult] = useState<DepositOrder | null>();
  const [paid, setPaid] = useState<PaymentConfirmation>();
  const [invoiceBalance, setInvoiceBalance] = useState<number>();
  const [issuedReceipt, setIssuedReceipt] = useState<{ attemptId: string; reference: string; amount: number; issuedAt: string }>();
  const [reload, setReload] = useState(0);
  const orderHref = `/orders?${new URLSearchParams({ order: orderId, ...(scope === "guest" && { view: "guest" }) })}`;
  const recovered = useDepositReturn(scope, orderId, Boolean(result && !paid));
  const accepted = paid?.stage === "DEPOSIT_P1" ? paid : recovered;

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
          reference: parsed.order.orderNo,
          items: parsed.rings.map(({ itemNo, templateName, materialName, targetSize, preview }) => ({
            id: String(itemNo), name: templateName, material: materialName, design: preview, quantity: 1, amount: parsed.rings.length === 1 ? parsed.order.productTotal ?? null : null, omitMissingPrice: true,
            metadata: [materialName, targetSize && `Size ${targetSize}`].filter((value): value is string => Boolean(value)),
          })),
          canPay: Boolean(parsed.paymentsAvailable && parsed.order.status === "AWAITING_P1" && !parsed.order.productionWait),
          productTotal: parsed.order.productTotal ?? null,
          pickup: parsed.order.fulfillmentMode === "PICKUP", estimatedDeliveryFee: parsed.order.estimatedDeliveryFee,
          due: parsed.order.productTotal && parsed.order.status === "AWAITING_P1" ? productDeposit(parsed.order.productTotal) : null,
        } : null);
      } else {
        const parsed = accountOrderViewSchema.safeParse(payload).data;
        if (parsed?.order.id !== orderId) { setResult(null); return; }
        const payment = parsed.nextPayment.state === "ready" && parsed.nextPayment.value.stage === "DEPOSIT_P1" ? parsed.nextPayment.value : undefined;
        const canPay = parsed.order.status === "AWAITING_P1" && Boolean(payment?.canPay);
        setResult({
          reference: parsed.order.orderNo,
          items: parsed.rings.map(({ id, templateName, materialName, targetSize, personalizationPackage, preview }) => ({
            id, name: templateName, material: materialName, design: preview, quantity: 1, amount: parsed.rings.length === 1 ? parsed.order.productTotal ?? null : null, omitMissingPrice: true, service: personalizationPackage,
            metadata: [materialName, targetSize && `Size ${targetSize}`,
              personalizationPackage && engravingNames[personalizationPackage]].filter((value): value is string => Boolean(value)),
          })),
          canPay,
          productTotal: parsed.order.productTotal ?? null,
          pickup: parsed.order.fulfillmentMode === "PICKUP", estimatedDeliveryFee: parsed.order.estimatedDeliveryFee,
          due: canPay && payment?.currency === "VND" ? payment.amountDue : null,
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

  function thumbnail({ id }: FolioItem) {
    const item = result?.items.find((ring) => ring.id === id);
    return item?.design ? <CheckoutRingThumbnail design={item.design} materialName={item.material} /> : null;
  }
  if (accepted && result) {
    const receipt = issuedReceipt?.attemptId === accepted.attemptId ? issuedReceipt : undefined;
    const fingerprint = result.items.some(({ service }) => hasFingerprint(service));
    const guidance = fingerprint
      ? "Visit Memora for fingerprint capture. Then adjust only the scale and rotation and submit each fingerprint once."
      : "Your design is locked. Track production in your order and settle the balance after quality checks.";
    return <CheckoutFrame stage="complete" orderHref={orderHref}>
      <CheckoutComplete reference={result.reference} animationKey={accepted.attemptId} orderHref={orderHref}
        paid={accepted.amount} remaining={invoiceBalance} guidance={guidance}
        products={result.items.map((item) => ({ id: item.id, name: item.name, thumbnail: thumbnail(item) }))}
        documentAction={receipt && <FolioBillDialog title="Payment receipt" items={[]}
          document={{ kind: "issued-receipt", orderReference: result.reference, receiptReference: receipt.reference,
            receivedAmount: receipt.amount, issuedAt: receipt.issuedAt }}
          trigger={<Button variant="customer-secondary" size="customer">View receipt</Button>} />} />
    </CheckoutFrame>;
  }
  const document: FolioDocument | undefined = !result ? undefined : {
    kind: "placed-order", orderReference: result.reference, productTotal: result.productTotal, amountDue: result.due,
    pickup: result.pickup, estimatedDeliveryFee: result.estimatedDeliveryFee,
  };
  const summary = document && result ? <FolioBill compact title="Order summary" items={result.items} thumbnail={thumbnail} document={document} />
    : <FolioPaper><h2 className={styles.sectionTitle}>Order summary</h2><p>Order details are unavailable.</p></FolioPaper>;

  return <CheckoutFrame stage="review" orderHref={orderHref} orderSummary={summary} loading={result === undefined}>
    <div className={`${styles.formSection} grid gap-4`}>
      {result === undefined ? <p role="status" className="text-sm text-customer-muted">Checking your order…</p>
        : result?.canPay ? <OrderPayOsPayment orderId={orderId} scope={scope} checkoutFlow emphasized={false} onPaymentConfirmed={setPaid} />
          : <CustomerNotice tone="neutral">Open Order Detail to check the latest payment status.</CustomerNotice>}
      {result !== undefined && <div className="flex flex-wrap gap-2">
        <Button asChild variant="customer-secondary" size="customer"><Link href={orderHref}>View order</Link></Button>
        {!result?.canPay && <Button type="button" variant="customer-tertiary" size="customer" onClick={() => {
          setResult(undefined); setReload((value) => value + 1);
        }}>Refresh status</Button>}
      </div>}
    </div>
  </CheckoutFrame>;
}
