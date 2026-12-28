"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { accountClient } from "@/lib/account-client";
import { accountOrdersPageSchema, orderDesignSnapshotsSchema, orderListLimit,
  type AccountOrdersPage, type OrderDesignSnapshot, type OrderListStatus } from "@/lib/account-orders";
import { validateAccountOrderPage } from "@/lib/orders/account-order-list-page";
import { guestOrderArtworkListSchema, guestOrdersPageSchema, type GuestOrderArtwork } from "@/lib/guest-orders";
import { upstreamOrderStatus } from "@/lib/orders/order-customer-status";
import { orderHistoryIncomplete, orderHistorySchema, orderPageTotal } from "@/lib/orders/order-history";
import { filterOrderHistory, needsOrderHistory, type GalleryQuery } from "@/lib/orders/order-gallery-query";
import { isCollectionAccessIssue, readCollectionIssue, type CollectionIssue } from "@/lib/customer-collection";
import { orderProgressChanged, watchesOrderReview } from "@/lib/orders/order-status-invalidation";

export async function fetchOrderView(guest: boolean, query: URLSearchParams, signal: AbortSignal) {
  const path = guest ? "/api/guest/orders" : "/api/account/orders";
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(16_000)]);
  const request = () => fetch(`${path}?${query}`, { cache: "no-store", credentials: "same-origin", signal: deadline, redirect: "error" });
  const response = await request();
  if (guest || response.status !== 401) return response;
  const session = await accountClient.recoverSession().catch(() => undefined);
  signal.throwIfAborted();
  if (!session) return Response.json({ error: "Your connection to the account service was interrupted. Try again." }, { status: 503 });
  // A failed recovery cannot re-establish access after the resource rejects the session.
  return session?.state === "signed-in" ? request().catch(() => response) : response;
}

export async function readOrderSnapshots(ids: string, signal: AbortSignal) {
  const response = await fetchOrderView(false, new URLSearchParams({ designOrders: ids }), signal);
  return response.ok ? orderDesignSnapshotsSchema.parse(await response.json()) : [];
}

export function useOrderJournalDesigns(page: AccountOrdersPage | undefined) {
  const key = page?.orders.map(({ id }) => id.toLowerCase()).sort().join(",");
  const baseline = page?.orders.map(({ id, status }) => `${id.toLowerCase()}:${status}`).sort().join(",");
  const designKey = page?.orders.filter(({ status }) => watchesOrderReview(status)).map(({ id }) => id.toLowerCase()).sort().join(",");
  const [data, setData] = useState<{ key: string; orders: Map<string, OrderDesignSnapshot>; pending?: boolean }>();
  const previous = useEffectEvent(() => data);

  useEffect(() => {
    if (!key || !baseline) return;
    const requestKey = key;
    const statusBaseline = baseline;
    const controller = new AbortController();
    const requested = new Set(requestKey.split(","));
    const tracked = new Set(designKey?.split(",").filter(Boolean));
    let pending = false;
    let lastCheck = 0;

    const orders = new Map<string, OrderDesignSnapshot>();
    const statuses = new Set(statusBaseline.split(","));
    for (const [id, design] of previous()?.orders ?? []) {
      if (requested.has(id) && statuses.has(id + ":" + design.status)) orders.set(id, design);
    }

    async function read(ids: string[]) {
      if (pending || controller.signal.aborted) return;
      pending = true;
      lastCheck = Date.now();
      try {
        for (let i = 0; i < ids.length; i += orderListLimit) {
          const snapshots = await readOrderSnapshots(ids.slice(i, i + orderListLimit).join(","), controller.signal);
          if (controller.signal.aborted) return;
          for (const snapshot of snapshots) {
            if (!requested.has(snapshot.id)) continue;
            if (watchesOrderReview(snapshot.status)) tracked.add(snapshot.id);
            else tracked.delete(snapshot.id);
          }
          for (const snapshot of snapshots) if (requested.has(snapshot.id)) orders.set(snapshot.id, snapshot);
          setData({ key: statusBaseline, orders: new Map(orders), pending: i + orderListLimit < ids.length });
        }
      } catch { /* A failed enrichment should leave the verified order page usable. */ }
      finally {
        pending = false;
        if (!controller.signal.aborted) setData({ key: statusBaseline, orders: new Map(orders) });
      }
    }

    function recheck() {
      if (!document.hidden && tracked.size) void read([...tracked]);
    }
    function onFocus() {
      if (Date.now() - lastCheck >= 15_000) recheck();
    }

    const initialCheck = window.setTimeout(() => void read([...requested].filter(id => !orders.has(id))), 0);
    const followUp = window.setInterval(recheck, 45_000);
    window.addEventListener("focus", onFocus);
    window.addEventListener(orderProgressChanged, recheck);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.clearTimeout(initialCheck);
      window.clearInterval(followUp);
      controller.abort();
      window.removeEventListener("focus", onFocus);
      window.removeEventListener(orderProgressChanged, recheck);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [baseline, designKey, key]);

  return { orders: data?.orders, loading: Boolean(key && (data?.key !== baseline || data?.pending)) };
}

export function useGuestOrderArtwork(page: AccountOrdersPage | undefined, onAccessLost?: (issue: CollectionIssue) => void) {
  const key = page?.orders.map(({ id }) => id.toLowerCase()).join(",");
  const [data, setData] = useState<{ key: string; artwork: Map<string, GuestOrderArtwork>; pending: boolean }>();
  const previous = useEffectEvent(() => data);
  const accessLost = useEffectEvent(() => onAccessLost?.("signed-out"));

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function read(requestKey: string) {
      const requested = new Set(requestKey.split(","));
      const artwork = new Map<string, GuestOrderArtwork>();
      for (const [id, record] of previous()?.artwork ?? []) {
        if (requested.has(id)) artwork.set(id, record);
      }
      const missing = [...requested].filter(id => !artwork.has(id));
      for (let start = 0; start < missing.length; start += orderListLimit) {
        const ids = missing.slice(start, start + orderListLimit);
        try {
          const response = await fetchOrderView(true, new URLSearchParams({ designOrders: ids.join(",") }), signal);
          if (signal.aborted) return;
          if (response.status === 401) {
            setData(undefined);
            accessLost();
            return;
          }
          if (response.ok) {
            const records = guestOrderArtworkListSchema.parse(await response.json());
            for (const record of records) if (ids.includes(record.id)) artwork.set(record.id, record);
          }
        } catch { /* A missing preview must not prevent opening a verified order. */ }
        if (signal.aborted) return;
        if (start + orderListLimit < missing.length) {
          setData({ key: requestKey, artwork: new Map(artwork), pending: true });
        }
      }
      if (!signal.aborted) setData({ key: requestKey, artwork, pending: false });
    }
    const timer = window.setTimeout(() => void read(key), 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [key]);
  return { artwork: key ? data?.artwork : undefined, loading: Boolean(key && (data?.key !== key || data.pending)) };
}

type PageSource = { page: number; status?: OrderListStatus };
type Result =
  { state: "page"; page: AccountOrdersPage } |
  { state: "history"; orders: AccountOrdersPage["orders"] } |
  { state: "limited" } | { state: "error"; issue: CollectionIssue };
type RequestResult = { initial: AccountOrdersPage; key: string; attempt: number; result: Result; expires: number; stale?: boolean };
const historyFreshness = 2 * 60_000;
const pageFreshness = 45_000;
const cachedPageLimit = 12;

export function useOrderGalleryData(
  guest: boolean, initial: AccountOrdersPage, initialStatus: OrderListStatus | undefined, query: GalleryQuery,
  onAccessLost: (issue: CollectionIssue) => void, complete = false,
) {
  const history = complete || needsOrderHistory(query);
  const status = upstreamOrderStatus(query.tab);
  const sameStatus = initialStatus === status;
  const source: PageSource = { page: sameStatus ? Math.min(query.page, Math.max(1, initial.totalPages)) : query.page, status };
  const usingInitial = !history && initial.page === source.page && initialStatus === source.status;
  const params = new URLSearchParams(history ? { history: "complete" } : { page: String(source.page), ...(status && { status }) });
  const key = params.toString();
  const [records, setRecords] = useState<RequestResult[]>([]);
  const [attempt, setAttempt] = useState(0);
  const current = !usingInitial ? records.find((entry) => entry.initial === initial && entry.key === key) : undefined;
  const previousPage = records.find((entry) => entry.initial === initial && entry.result.state === "page" &&
    new URLSearchParams(entry.key).get("status") === (status ?? null));
  const lastPage = previousPage?.result.state === "page" ? previousPage.result.page : undefined;
  const accessLost = useEffectEvent(onAccessLost);
  const isFresh = useEffectEvent(() => current?.attempt === attempt && current.expires > Date.now());
  const read = useEffectEvent(async (requestKey: string, closed: AbortSignal): Promise<Result> => {
    const requestParams = new URLSearchParams(requestKey);
    const requestHistory = requestParams.has("history");
    const response = await fetchOrderView(guest, requestParams, closed);
    const payload: unknown = await response.json().catch(() => undefined);
    closed.throwIfAborted();
    if (!response.ok) {
      const issue = readCollectionIssue(response.status, payload);
      if (isCollectionAccessIssue(issue)) {
        setRecords([]);
        accessLost(issue);
      }
      if (response.status === 409 && typeof payload === "object" && payload && "code" in payload &&
        payload.code === orderHistoryIncomplete) return { state: "limited" };
      return { state: "error", issue };
    }
    try {
      if (requestHistory) {
        const { orders } = orderHistorySchema.parse(payload);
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
    if (usingInitial || isFresh()) return;
    const controller = new AbortController();
    const { signal } = controller;
    const save = (result: Result) => {
      if (signal.aborted) return;
      const expires = Date.now() + (result.state === "history" ? historyFreshness : result.state === "page" ? pageFreshness : 0);
      setRecords((entries) => {
        const previous = entries.find((entry) => entry.initial === initial && entry.key === key);
        const retain = previous && (previous.result.state === "history" || previous.result.state === "page") &&
          result.state === "error" && !isCollectionAccessIssue(result.issue);
        const next = retain ? { ...previous, attempt, stale: true } : { initial, key, attempt, result, expires };
        return [next, ...entries.filter((entry) => entry.initial === initial && entry.key !== key)].slice(0, cachedPageLimit);
      });
    };
    void read(key, signal).then(save, () => save({ state: "error", issue: "network" }));
    return () => controller.abort();
  }, [attempt, initial, key, usingInitial]);

  useEffect(() => {
    if (!history || current?.attempt !== attempt || current.result.state !== "history" || current.stale) return;
    const timer = window.setTimeout(() => setAttempt((previous) => previous + 1), Math.max(0, current.expires - Date.now()));
    return () => window.clearTimeout(timer);
  }, [attempt, current, history]);

  const result = usingInitial ? { state: "page", page: initial } as const : current?.result;
  const page = result?.state === "page" ? result.page : result?.state === "history" ? filterOrderHistory(result.orders, query) : undefined;
  const baseline = lastPage ?? (sameStatus ? initial : undefined);
  const total = baseline && orderPageTotal(baseline);
  const count = !history && total !== undefined ? Math.min(orderListLimit, Math.max(0, total - (source.page - 1) * orderListLimit)) :
    Math.max(initial.orders.length, lastPage?.orders.length ?? 0,
      current?.result.state === "history" ? Math.min(orderListLimit, current.result.orders.length) : 0);
  return {
    page, history: result?.state === "history" ? result.orders : undefined, state: result?.state ?? "loading",
    issue: result?.state === "error" ? result.issue : undefined,
    retrying: Boolean(current && current.attempt !== attempt),
    stale: Boolean(current?.stale),
    pendingCount: count,
    knownPages: page?.totalPages ?? (!history ? baseline?.totalPages : undefined),
    retry: () => setAttempt((previous) => previous + 1),
  };
}
