"use client";

import { useEffect, useState } from "react";
import { OrderPayOsPayment, useDepositReturn, type PaymentConfirmation } from "@/components/account/order-pay-os-payment";
import { Button } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { guestInvoiceViewSchema, guestOrderViewSchema } from "@/lib/guest-orders";
import { accountOrderViewSchema } from "@/lib/account-orders";
import { CheckoutFrame } from "./checkout-frame";
import { CheckoutComplete } from "./checkout-complete";
import styles from "./checkout.module.css";

type DepositOrder = { reference: string; names: string[]; canPay: boolean };

export function CheckoutDeposit({ orderId, scope }: { orderId: string; scope: "guest" | "account" }) {
  const [result, setResult] = useState<DepositOrder | null>();
  const [paid, setPaid] = useState<PaymentConfirmation>();
  const [invoiceBalance, setInvoiceBalance] = useState<number>();
  const [reload, setReload] = useState(0);
  const orderHref = `/order-status?${new URLSearchParams({ order: orderId, ...(scope === "guest" && { view: "guest" }) })}`;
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
        setResult(parsed?.order.id === orderId ? { reference: parsed.order.orderNo, names: parsed.rings.map((ring) => ring.templateName),
          canPay: Boolean(parsed.paymentsAvailable && parsed.order.status === "AWAITING_P1" && !parsed.order.productionWait) } : null);
      } else {
        const parsed = accountOrderViewSchema.safeParse(payload).data;
        setResult(parsed?.order.id === orderId ? { reference: parsed.order.orderNo, names: parsed.rings.map((ring) => ring.templateName),
          canPay: parsed.order.status === "AWAITING_P1" && parsed.nextPayment.state === "ready" &&
            parsed.nextPayment.value.canPay && parsed.nextPayment.value.stage === "DEPOSIT_P1" } : null);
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

  return <CheckoutFrame stage={accepted && result ? "complete" : "review"} orderHref={orderHref} loading={result === undefined}>
    {accepted && result ? <CheckoutComplete reference={result.reference} names={result.names} paid={accepted.amount} animationKey={accepted.attemptId}
      remaining={invoiceBalance} orderHref={orderHref} /> :
    <div className={`${styles.formSection} grid gap-4`}>
      {result && <p className="text-sm text-customer-muted">Order <strong className="wrap-anywhere">{result.reference}</strong></p>}
      {result === undefined ? <p role="status" className="text-sm text-customer-muted">Checking your order…</p>
        : result?.canPay ? <OrderPayOsPayment orderId={orderId} scope={scope} checkoutFlow emphasized={false} onPaymentConfirmed={setPaid} />
          : <CustomerNotice tone="neutral">Open Order Detail to check the latest payment status.</CustomerNotice>}
      {result !== undefined && <div className="flex flex-wrap gap-2">
        <Button asChild variant="customer-secondary" size="customer"><Link href={orderHref}>View order</Link></Button>
        {!result?.canPay && <Button type="button" variant="customer-tertiary" size="customer" onClick={() => {
          setResult(undefined); setReload((value) => value + 1);
        }}>Refresh status</Button>}
      </div>}
    </div>}
  </CheckoutFrame>;
}
