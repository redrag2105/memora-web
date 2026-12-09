"use client";

import { AccountOrderQuote } from "@/components/account/account-order-quote";
import { OrderPayOsPayment } from "@/components/account/order-pay-os-payment";
import type { AccountOrderView } from "@/lib/account-orders";
import { OrderDocumentFrame } from "./order-document-frame";
import { actionClass, primaryAction } from "./order-actions";
import { closeOrderTask, useOrdersLocation } from "./order-gallery-navigation";

export function useOrderTask() {
  const query = new URLSearchParams(useOrdersLocation());
  const [task] = query.getAll("task");
  if (query.getAll("task").length !== 1) return;
  if (task === "payment") return { kind: "payment" } as const;
  const [id] = query.getAll("quote");
  const [version] = query.getAll("quoteVersion");
  if (task === "quote" && id && /^[1-9]\d{0,9}$/.test(version ?? "") &&
      query.getAll("quote").length === 1 && query.getAll("quoteVersion").length === 1) {
    return { kind: "quote", id, versionNo: Number(version) } as const;
  }
}

export function PaymentReview({ order, scope, deadline, onAccessExpired }: {
  order: { id: string; orderNo: string }; scope: "account" | "guest";
  deadline?: Extract<AccountOrderView["nextPayment"], { state: "ready" }>["value"];
  onAccessExpired?: () => void;
}) {
  return <OrderDocumentFrame title="Payment review" orderNo={order.orderNo} back={closeOrderTask}>
    <OrderPayOsPayment key={order.id} orderId={order.id} scope={scope} buttonClass={primaryAction}
      dedicated deadline={deadline} onAccessExpired={onAccessExpired} />
  </OrderDocumentFrame>;
}

export function AccountOrderTask({ result, task, refresh }: {
  result: AccountOrderView; task: NonNullable<ReturnType<typeof useOrderTask>>; refresh: () => void;
}) {
  if (task.kind === "payment") return <PaymentReview order={result.order} scope="account"
    deadline={result.nextPayment.state === "ready" ? result.nextPayment.value : undefined} onAccessExpired={refresh} />;
  const quote = result.quotes.state === "ready" ? result.quotes.value.find(({ id, versionNo }) =>
    id === task.id && versionNo === task.versionNo) : undefined;
  return <OrderDocumentFrame title="Quote review" orderNo={result.order.orderNo} back={closeOrderTask}>
    {quote ? <AccountOrderQuote key={`${quote.id}/${quote.versionNo}`} orderId={result.order.id}
      quote={quote} buttonClass={primaryAction} onConfirmed={refresh} dedicated />
      : <div role="status" className="text-sm">This quote could not be verified for this order.
        <button type="button" className={actionClass} onClick={refresh}>Refresh order</button>
      </div>}
  </OrderDocumentFrame>;
}
