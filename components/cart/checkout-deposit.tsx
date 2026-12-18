"use client";

import { useEffect, useState } from "react";
import { OrderPayOsPayment, PaymentConfirmed, useDepositReturn, type PaymentConfirmation } from "@/components/account/order-pay-os-payment";
import { Button } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { guestOrderViewSchema, type GuestOrderView } from "@/lib/guest-orders";
import { CheckoutFrame } from "./checkout-frame";
import styles from "./checkout.module.css";

export function CheckoutDeposit({ orderId }: { orderId: string }) {
  const [result, setResult] = useState<GuestOrderView | null>();
  const [paid, setPaid] = useState<PaymentConfirmation>();
  const orderHref = `/order-status?${new URLSearchParams({ view: "guest", order: orderId })}`;
  const recovered = useDepositReturn("guest", orderId, Boolean(result && !paid && result.order.status !== "AWAITING_P1"));
  const accepted = paid ?? recovered;
  const canPay = Boolean(result?.paymentsAvailable && result.order.status === "AWAITING_P1" && !result.order.productionWait);
  const stage = accepted ? "confirmation" : canPay ? "deposit" : null;

  useEffect(() => {
    const controller = new AbortController();
    const read = async () => {
      const response = await fetch(`/api/guest/orders?${new URLSearchParams({ order: orderId })}`, {
        cache: "no-store", credentials: "same-origin", redirect: "error",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
      });
      const parsed = response.ok ? guestOrderViewSchema.safeParse(await response.json()).data : undefined;
      if (!controller.signal.aborted) setResult(parsed?.order.id === orderId ? parsed : null);
    };
    void read().catch(() => { if (!controller.signal.aborted) setResult(null); });
    return () => controller.abort();
  }, [orderId]);

  return <CheckoutFrame stage={stage} orderHref={orderHref} loading={result === undefined}>
    <div className={`${styles.formSection} grid gap-4`}>
      {result && (accepted || canPay) && <p className="text-sm text-customer-muted">Order <strong className="wrap-anywhere">{result.order.orderNo}</strong></p>}
      {result === undefined ? <p role="status" className="text-sm text-customer-muted">Checking your order…</p>
        : accepted ? <PaymentConfirmed payment={accepted} className={styles.confirmation} />
          : canPay ? <OrderPayOsPayment orderId={orderId} scope="guest" guestCheckout emphasized={false} onPaymentConfirmed={setPaid} />
            : <CustomerNotice tone="neutral">Open Order Detail to check the latest payment status.</CustomerNotice>}
      {result !== undefined && <Button asChild variant={accepted ? "customer-primary" : "customer-secondary"} size="customer" className="w-fit">
        <Link href={orderHref}>View order</Link>
      </Button>}
    </div>
  </CheckoutFrame>;
}
