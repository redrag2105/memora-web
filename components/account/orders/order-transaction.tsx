"use client";

import { useEffect, useState } from "react";
import { RotateCw } from "lucide-react";
import { AccountDocumentDownload } from "@/components/account/account-document-download";
import { ResumePayOs } from "@/components/account/resume-pay-os";
import { receiptSchema } from "@/lib/account-orders";
import { guestReceiptViewSchema } from "@/lib/guest-payments";
import { actionClass, primaryAction } from "./order-actions";
import { label, orderTime } from "./account-order-records";
import { orderMoney } from "./order-detail-layout";
import { fetchOrderView } from "./order-gallery-client";
import { PaymentArt } from "./order-seal";
import styles from "./order-folio.module.css";

type Payment = {
  id: string; paymentStage: string; transactionType?: string; status: string; currency: string; amount: number;
  paymentMethod?: string | null; requestedAt: string; completedAt?: string | null; failedAt?: string | null;
  receiptNo?: string | null; receiptIssuedAt?: string | null;
};
type Receipt = { number: string; issuedAt?: string | null };
type ReceiptResult = { key: string; receipt?: Receipt; failed?: true };

function transactionStatus(status: string, refund = false) {
  switch (status) {
    case "SUCCEEDED": return { title: refund ? "Refund completed" : "Payment received", tone: "paid" };
    case "PENDING": return { title: refund ? "Refund pending" : "Payment pending", tone: "waiting" };
    case "FAILED": return { title: refund ? "Refund failed" : "Payment failed", tone: "ended" };
    case "EXPIRED": return { title: "Payment expired", tone: "ended" };
    case "CANCELLED": return { title: "Payment cancelled", tone: "ended" };
    default: return { title: label(status), tone: "waiting" };
  }
}

export function OrderTransaction({ orderNo, orderId, payment, guest = false, lookupReceipt, canResume, refresh, refreshing }: {
  orderNo?: string; orderId: string; payment: Payment; guest?: boolean; lookupReceipt?: boolean; canResume?: boolean;
  refresh: () => void; refreshing: boolean;
}) {
  const [receiptResult, setReceiptResult] = useState<ReceiptResult>();
  const [attempt, retryReceipt] = useState(0);
  const { id, status, transactionType, receiptNo, receiptIssuedAt, amount, currency, paymentStage, paymentMethod } = payment;
  const isSale = !transactionType || transactionType === "PAYMENT";
  const eligible = isSale && status === "SUCCEEDED" && amount > 0;
  const lookup = eligible && !receiptNo && (!guest || lookupReceipt === true);
  const lookupKey = [orderId, id, amount, currency, paymentStage, paymentMethod, attempt].join("/");

  useEffect(() => {
    if (!lookup) return;
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      try {
        const response = await fetchOrderView(guest, new URLSearchParams({ order: orderId, receipt: id }), signal);
        signal.throwIfAborted();
        if (!guest && response.status === 404) return setReceiptResult({ key: lookupKey });
        if (!response.ok) throw new Error("Could not load receipt");
        const payload: unknown = await response.json();
        signal.throwIfAborted();
        if (guest) {
          const { orderId: receivedOrder, paymentId, receipt } = guestReceiptViewSchema.parse(payload);
          if (receivedOrder !== orderId || paymentId !== id) throw new Error("Unexpected receipt");
          if (receipt.state === "not-issued") return setReceiptResult({ key: lookupKey });
          const value = receipt.value;
          if (value.amount !== amount || value.currency !== currency || (paymentMethod && value.paymentMethod !== paymentMethod)) {
            throw new Error("Unexpected receipt");
          }
          setReceiptResult({ key: lookupKey, receipt: { number: value.receiptNo, issuedAt: value.issuedAt } });
        } else {
          const { receipt: raw } = payload as { receipt?: unknown };
          const value = receiptSchema.parse(raw);
          if (value.amount !== amount || value.currency !== currency || value.paymentStage !== paymentStage ||
            (paymentMethod && value.paymentMethod !== paymentMethod)) throw new Error("Unexpected receipt");
          setReceiptResult({ key: lookupKey, receipt: { number: value.receiptNo, issuedAt: value.issuedAt } });
        }
      } catch {
        if (!signal.aborted) setReceiptResult({ key: lookupKey, failed: true });
      }
    })();
    return () => controller.abort();
  }, [amount, currency, guest, id, lookup, lookupKey, orderId, paymentMethod, paymentStage]);

  const checkedReceipt = receiptResult?.key === lookupKey ? receiptResult : undefined;
  const receipt = eligible && (receiptNo ? { number: receiptNo, issuedAt: receiptIssuedAt } : checkedReceipt?.receipt);
  const { title, tone } = transactionStatus(status, transactionType === "REFUND");
  const date = payment.completedAt ?? payment.failedAt ?? payment.requestedAt;
  const dateLabel = payment.completedAt ? "Completed" : payment.failedAt ? "Failed" : "Started";
  const canCheck = tone === "waiting";
  const accent = title.lastIndexOf(" ") + 1;
  const emblem = tone === "paid" ? (transactionType === "REFUND" ? "refund" : "paid") :
    tone === "ended" ? "ended" : "pending";

  return <div className={styles.transaction} aria-busy={refreshing}>
    <PaymentArt kind={emblem} />
    <div className={styles.transactionLedger}>
      <p className={styles.dialogRingReference}><b>{label(paymentStage)}</b><span>{orderNo}</span></p>
      <p role="status" className={styles.documentTitle}>{title.slice(0, accent)}<em>{title.slice(accent)}</em></p>
      <p className={styles.transactionAmount}>{orderMoney(amount, currency)}</p>
      <dl className={styles.transactionFacts}>
        {payment.paymentMethod && <div><dt>Method</dt><dd>{label(payment.paymentMethod)}</dd></div>}
        <div><dt>{dateLabel} (Vietnam time)</dt><dd><time dateTime={date}>{orderTime.format(new Date(date))}</time></dd></div>
      </dl>
      {eligible && (receipt || lookup) && <section className={styles.transactionReceipt} aria-label="Receipt">
        <div className="min-w-0">
          <h3>Receipt {receipt && receipt.number}</h3>
          {receipt ? <p>{receipt.issuedAt && <><span>Issued </span>
            <time dateTime={receipt.issuedAt}>{orderTime.format(new Date(receipt.issuedAt))}</time></>}</p> :
            <p role="status">{!checkedReceipt ? "Checking for your receipt…" : checkedReceipt.failed ? "The receipt is temporarily unavailable." : "The receipt hasn’t been issued yet."}</p>}
        </div>
        {receipt ? <AccountDocumentDownload orderId={orderId} transactionId={id} guest={guest} className={primaryAction} /> : checkedReceipt &&
          <button type="button" className={actionClass} onClick={() => retryReceipt(attempt + 1)}>Check receipt</button>}
      </section>}
      {(canResume || canCheck) && <div className={styles.transactionActions}>
        {canResume && ["DEPOSIT_P1", "FINAL_P3"].includes(paymentStage) && <ResumePayOs key={id} scope={guest ? "guest" : "account"} orderId={orderId} paymentId={id} amount={amount} buttonClass={primaryAction} />}
        {canCheck && <button type="button" aria-disabled={refreshing} onClick={refreshing ? undefined : refresh}
          className={canResume ? actionClass : primaryAction}>
          <RotateCw aria-hidden size={16} /> {refreshing ? "Checking…" : "Refresh payment status"}
        </button>}
      </div>}
    </div>
  </div>;
}
