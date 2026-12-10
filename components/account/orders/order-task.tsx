"use client";

import { useState } from "react";
import { AccountOrderQuote } from "@/components/account/account-order-quote";
import type { AccountOrderView } from "@/lib/account-orders";
import { OrderDocumentFrame } from "./order-document-frame";
import { actionClass, primaryAction } from "./order-actions";
import { closeOrderTask, useOrdersLocation } from "./order-gallery-navigation";

export function useOrderTask() {
  const query = new URLSearchParams(useOrdersLocation());
  const [task] = query.getAll("task");
  if (query.getAll("task").length !== 1) return;
  const [id] = query.getAll("quote");
  const [version] = query.getAll("quoteVersion");
  if (task === "quote" && id && /^[1-9]\d{0,9}$/.test(version ?? "") &&
      query.getAll("quote").length === 1 && query.getAll("quoteVersion").length === 1) {
    return { kind: "quote", id, versionNo: Number(version) } as const;
  }
}

export function AccountOrderTask({ result, task, refresh }: {
  result: AccountOrderView; task: NonNullable<ReturnType<typeof useOrderTask>>; refresh: () => void;
}) {
  const [writing, setWriting] = useState(false);
  const quote = result.quotes.state === "ready" ? result.quotes.value.find(({ id, versionNo }) =>
    id === task.id && versionNo === task.versionNo) : undefined;
  return <OrderDocumentFrame key={`${task.id}/${task.versionNo}`} title="Quote review" orderNo={result.order.orderNo} back={closeOrderTask} backDisabled={writing}>
    {quote ? <AccountOrderQuote key={`${quote.id}/${quote.versionNo}`} orderId={result.order.id}
      quote={quote} buttonClass={primaryAction} onConfirmed={refresh} onWriting={setWriting} dedicated />
      : <div role="status" className="text-sm">This quote could not be verified for this order.
        <button type="button" className={actionClass} onClick={refresh}>Refresh order</button>
      </div>}
  </OrderDocumentFrame>;
}
