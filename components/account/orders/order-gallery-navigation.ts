"use client";

import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import type { OrderStatusSelection } from "@/lib/account-orders";
import { galleryHref, readGalleryQuery, type GalleryQuery } from "@/lib/orders/order-gallery-query";

const locationChanged = "memora-orders-location";
const getSearch = () => window.location.search.slice(1);

function subscribe(listener: () => void) {
  window.addEventListener(locationChanged, listener);
  window.addEventListener("popstate", listener);
  return () => {
    window.removeEventListener(locationChanged, listener);
    window.removeEventListener("popstate", listener);
  };
}

export function useOrdersLocation() {
  const initial = useSearchParams().toString();
  return useSyncExternalStore(subscribe, getSearch, () => initial);
}

function updateLocation(href: string, replace: boolean, state: Record<string, unknown> | null = null) {
  if (replace) window.history.replaceState(state, "", href);
  else window.history.pushState(state, "", href);
  window.dispatchEvent(new Event(locationChanged));
}

export function currentGalleryQuery() {
  return readGalleryQuery(new URLSearchParams(window.location.search));
}

export function writeGalleryQuery(query: GalleryQuery, guest: boolean, replace = false) {
  const href = galleryHref(query, guest);
  if (href === window.location.pathname + window.location.search) return;
  updateLocation(href, replace);
}

export function openGalleryOrder(query: GalleryQuery, guest: boolean, id: string) {
  const returnHref = window.location.pathname + window.location.search;
  window.history.replaceState({ ...window.history.state, ordersScroll: window.scrollY, ordersFocus: id }, "", returnHref);
  updateLocation(galleryHref(query, guest, id), false, { ordersReturn: returnHref });
}

export function backToOrderGallery(guest: boolean) {
  if (typeof window.history.state?.ordersReturn === "string") window.history.go(-1 - (window.history.state.orderSubviewDepth ?? 0));
  else updateLocation(galleryHref(currentGalleryQuery(), guest), true);
}

export function navigateAccountOrderSubview(selection: OrderStatusSelection) {
  const query = new URLSearchParams(window.location.search);
  const history = window.history.state;
  const depth: number = history?.orderSubviewDepth ?? 0;
  const isSubview = Boolean(selection.ringId || selection.paymentId || selection.transactionId);
  if (!isSubview && depth && history.orderSubviewHasOverview) {
    window.history.go(-depth);
    return;
  }
  const hasOverview = depth ? history.orderSubviewHasOverview === true : !["ring", "payment", "transaction"].some((key) => query.has(key));
  for (const key of ["ring", "payment", "transaction", "claim", "task", "quote", "quoteVersion"]) query.delete(key);
  if (selection.ringId) query.set("ring", selection.ringId);
  if (selection.paymentId) query.set("payment", selection.paymentId);
  if (selection.transactionId) query.set("transaction", selection.transactionId);
  if (selection.claim) query.set("claim", "1");
  updateLocation("/order-status?" + query, !isSubview, {
    ...history, orderSubviewHasOverview: hasOverview, orderSubviewDepth: isSubview ? depth + 1 : 0,
  });
}

export function openOrderTask(task: "payment" | "quote", quote?: { id: string; versionNo: number }) {
  const query = new URLSearchParams(window.location.search);
  const replacing = query.has("task");
  if (!replacing) {
    window.history.replaceState({ ...window.history.state, orderTaskScroll: window.scrollY }, "", window.location.href);
  }
  if (replacing) {
    query.delete("quote");
    query.delete("quoteVersion");
  }
  query.set("task", task);
  if (quote) {
    query.set("quote", quote.id);
    query.set("quoteVersion", String(quote.versionNo));
  }
  updateLocation("/order-status?" + query, replacing, {
    ...window.history.state, orderTaskScroll: undefined, orderTaskReturn: !replacing || window.history.state?.orderTaskReturn === true,
  });
}

export function closeOrderTask() {
  if (window.history.state?.orderTaskReturn === true) {
    window.history.back();
    return;
  }
  const query = new URLSearchParams(window.location.search);
  for (const key of ["task", "quote", "quoteVersion"]) query.delete(key);
  updateLocation("/order-status?" + query, true, window.history.state);
}
