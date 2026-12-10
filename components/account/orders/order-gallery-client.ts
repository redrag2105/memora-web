"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { accountClient } from "@/lib/account-client";
import { accountOrdersPageSchema, orderListLimit, type AccountOrdersPage, type OrderListStatus } from "@/lib/account-orders";
import { validateAccountOrderPage } from "@/lib/orders/account-order-list-page";
import { guestOrdersPageSchema } from "@/lib/guest-orders";
import { upstreamOrderStatus } from "@/lib/orders/order-customer-status";
import { orderHistoryIncomplete, orderHistorySchema, orderPageTotal } from "@/lib/orders/order-history";
import { filterOrderHistory, needsOrderHistory, type GalleryQuery } from "@/lib/orders/order-gallery-query";
import { isCollectionAccessIssue, readCollectionIssue, type CollectionIssue } from "@/lib/customer-collection";

export async function fetchOrderView(guest: boolean, query: URLSearchParams, signal: AbortSignal) {
  const path = guest ? "/api/guest/orders" : "/api/account/orders";
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(16_000)]);
  const request = () => fetch(`${path}?${query}`, { cache: "no-store", credentials: "same-origin", signal: deadline, redirect: "error" });
  const response = await request();
  if (guest || response.status !== 401) return response;
  const session = await accountClient.recoverSession().catch(() => undefined);
  signal.throwIfAborted();
  // A failed recovery cannot re-establish access after the resource rejects the session.
  return session?.state === "signed-in" ? request().catch(() => response) : response;
}

type PageSource = { page: number; status?: OrderListStatus };
type Result =
  { state: "page"; page: AccountOrdersPage } |
  { state: "history"; orders: AccountOrdersPage["orders"] } |
  { state: "limited" } | { state: "error"; issue: CollectionIssue };
type RequestResult = { initial: AccountOrdersPage; key: string; attempt: number; result: Result; stale?: boolean };
const historyFreshness = 2 * 60_000;

export function useOrderGalleryData(
  guest: boolean, initial: AccountOrdersPage, initialStatus: OrderListStatus | undefined, query: GalleryQuery,
  onAccessLost: (issue: CollectionIssue) => void,
) {
  const history = needsOrderHistory(query);
  const status = upstreamOrderStatus(query.tab);
  const sameStatus = initialStatus === status;
  const source: PageSource = { page: sameStatus ? Math.min(query.page, Math.max(1, initial.totalPages)) : query.page, status };
  const usingInitial = !history && initial.page === source.page && initialStatus === source.status;
  const params = new URLSearchParams(history ? { history: "complete" } : { page: String(source.page), ...(status && { status }) });
  const key = params.toString();
  const [record, setRecord] = useState<RequestResult>();
  const [attempt, setAttempt] = useState(0);
  const snapshot = useRef<{ initial: AccountOrdersPage; orders: AccountOrdersPage["orders"]; attempt: number; expires: number } | undefined>(undefined);
  const lastPage = record?.initial === initial && record.result.state === "page" ? record.result.page : undefined;
  const accessLost = useEffectEvent(onAccessLost);
  const read = useEffectEvent(async (requestKey: string, closed: AbortSignal): Promise<Result> => {
    const requestParams = new URLSearchParams(requestKey);
    const requestHistory = requestParams.has("history");
    const cached = snapshot.current;
    if (requestHistory && cached?.initial === initial && cached.attempt === attempt && cached.expires > Date.now()) {
      return { state: "history", orders: cached.orders } as const;
    }
    const response = await fetchOrderView(guest, requestParams, closed);
    const payload: unknown = await response.json().catch(() => undefined);
    closed.throwIfAborted();
    if (!response.ok) {
      const issue = readCollectionIssue(response.status, payload);
      if (isCollectionAccessIssue(issue)) {
        snapshot.current = undefined;
        accessLost(issue);
      }
      if (response.status === 409 && typeof payload === "object" && payload && "code" in payload &&
        payload.code === orderHistoryIncomplete) return { state: "limited" };
      return { state: "error", issue };
    }
    try {
      if (requestHistory) {
        const { orders } = orderHistorySchema.parse(payload);
        snapshot.current = { initial, orders, attempt, expires: Date.now() + historyFreshness };
        return { state: "history", orders };
      }
      const page = (guest ? guestOrdersPageSchema : accountOrdersPageSchema).parse(payload);
      validateAccountOrderPage(page, source.page, source.status);
      return { state: "page", page };
    } catch {
      return { state: "error", issue: "invalid" };
    }
  });

  useEffect(() => {
    if (usingInitial) return;
    const controller = new AbortController();
    const { signal } = controller;
    const save = (result: Result) => {
      if (signal.aborted) return;
      setRecord((previous) => {
        const retain = previous?.initial === initial && previous.key === key &&
          (previous.result.state === "history" ? previous.result.orders.length > 0 :
            previous.result.state === "page" && previous.result.page.orders.length > 0) &&
          result.state === "error" && !isCollectionAccessIssue(result.issue);
        return retain ? { ...previous, attempt, stale: true } : { initial, key, attempt, result };
      });
    };
    void read(key, signal).then(save, () => save({ state: "error", issue: "network" }));
    return () => controller.abort();
  }, [attempt, initial, key, usingInitial]);

  useEffect(() => {
    if (!history || record?.initial !== initial || record.attempt !== attempt || record.result.state !== "history" || record.stale) return;
    const expires = snapshot.current?.expires;
    if (!expires) return;
    const timer = window.setTimeout(() => setAttempt((previous) => previous + 1), Math.max(0, expires - Date.now()));
    return () => window.clearTimeout(timer);
  }, [attempt, history, initial, record]);

  const current = !usingInitial && record?.initial === initial && record.key === key ? record : undefined;
  const result = usingInitial ? { state: "page", page: initial } as const : current?.result;
  const page = result?.state === "page" ? result.page : result?.state === "history" ? filterOrderHistory(result.orders, query) : undefined;
  const matchingLastPage = record && new URLSearchParams(record.key).get("status") === (status ?? null) ? lastPage : undefined;
  const baseline = matchingLastPage ?? (sameStatus ? initial : undefined);
  const total = baseline && orderPageTotal(baseline);
  const count = !history && total !== undefined ? Math.min(orderListLimit, Math.max(0, total - (source.page - 1) * orderListLimit)) :
    Math.max(initial.orders.length, lastPage?.orders.length ?? 0,
      record?.result.state === "history" ? Math.min(orderListLimit, record.result.orders.length) : 0);
  return {
    page, state: result?.state ?? "loading",
    issue: result?.state === "error" ? result.issue : undefined,
    retrying: Boolean(current && current.attempt !== attempt),
    stale: Boolean(current?.stale),
    pendingCount: count,
    knownPages: page?.totalPages ?? (!history ? baseline?.totalPages : undefined),
    retry: () => setAttempt((previous) => previous + 1),
  };
}
