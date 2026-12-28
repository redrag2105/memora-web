"use client";

import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useSyncExternalStore } from "react";
import type { OrderStatusSelection } from "@/lib/account-orders";
import { galleryHref, readGalleryQuery, type GalleryQuery } from "@/lib/orders/order-gallery-query";

const locationChanged = "memora-orders-location";
const getSearch = () => window.location.search.slice(1);
const currentHref = () => window.location.pathname + window.location.search;

type GalleryReturn = { ordersScroll: number; ordersFocus: string; ordersFromPreview?: boolean; ordersRing?: number };
let returnWatch: AbortController | undefined;
let restoredGallery: { href: string; state: GalleryReturn } | undefined;

export function readOrderGalleryReturn() {
  if (typeof window === "undefined") return undefined;
  const state = window.history.state as Partial<GalleryReturn> | null;
  return state?.ordersFocus ? state : restoredGallery?.href === currentHref() ? restoredGallery.state : undefined;
}

export function clearOrderGalleryReturn() {
  restoredGallery = undefined;
}

function subscribe(listener: () => void) {
  window.addEventListener(locationChanged, listener);
  window.addEventListener("popstate", listener);
  return () => {
    window.removeEventListener(locationChanged, listener);
    window.removeEventListener("popstate", listener);
  };
}

export function useOrdersLocation() {
  const routed = useSearchParams().toString();
  const search = useSyncExternalStore(subscribe, getSearch, () => routed);
  // Next commits same-path links after render, without a popstate event.
  // Keep the immediate history updates used by the reel and its dialogs.
  useLayoutEffect(() => {
    if (getSearch() !== search) window.dispatchEvent(new Event(locationChanged));
  }, [routed, search]);
  return search;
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

export function openGalleryOrder(query: GalleryQuery, guest: boolean, id: string, fromPreview = false, ordersRing?: number, previewRing?: number) {
  const returnHref = currentHref();
  const state = { ordersScroll: window.scrollY, ordersFocus: id, ordersFromPreview: fromPreview, ordersRing };
  returnWatch?.abort();
  clearOrderGalleryReturn();
  returnWatch = new AbortController();
  // The router can replace custom history data during a route commit.
  window.addEventListener("popstate", () => {
    if (currentHref() !== returnHref) return;
    returnWatch?.abort();
    restoredGallery = { href: returnHref, state };
  }, { capture: true, signal: returnWatch.signal });
  window.history.replaceState({ ...window.history.state, ...state }, "", returnHref);
  updateLocation(galleryHref(query, guest, id), false, { ordersReturn: returnHref, previewRing });
}

export function backToOrderGallery(guest: boolean) {
  const state = window.history.state;
  if (typeof state?.ordersReturn === "string") window.history.go(-1 - (state.orderSubviewDepth ?? 0) - Number(state.orderTaskReturn === true));
  else updateLocation(galleryHref(currentGalleryQuery(), guest), true);
}

export function navigateAccountOrderSubview(selection: OrderStatusSelection) {
  const query = new URLSearchParams(window.location.search);
  const history = window.history.state;
  const depth: number = history?.orderSubviewDepth ?? 0;
  const isSubview = Boolean(selection.ringId || selection.paymentId || selection.transactionId);
  const replacingDocument = Boolean((selection.paymentId || selection.transactionId) && (query.has("payment") || query.has("transaction")));
  if (!isSubview && depth && history.orderSubviewHasOverview) {
    window.history.go(-depth);
    return;
  }
  const hasOverview = depth ? history.orderSubviewHasOverview === true : !["ring", "payment", "transaction"].some((key) => query.has(key));
  const keepTask = !selection.ringId && (selection.paymentId || selection.transactionId || query.has("payment") || query.has("transaction"));
  for (const key of ["ring", "payment", "transaction", "claim"]) query.delete(key);
  if (!keepTask) for (const key of ["task", "quote", "quoteVersion"]) query.delete(key);
  if (selection.ringId) query.set("ring", selection.ringId);
  if (selection.paymentId) query.set("payment", selection.paymentId);
  if (selection.transactionId) query.set("transaction", selection.transactionId);
  if (selection.claim) query.set("claim", "1");
  const hash = selection.ringId ? "" : window.location.hash;
  updateLocation("/orders?" + query + hash, !isSubview || replacingDocument, {
    ...history, orderSubviewHasOverview: hasOverview, orderSubviewDepth: isSubview ? depth + Number(!replacingDocument) : 0,
  });
}

export function openOrderTask(task: "payment" | "quote", quote?: { id: string; versionNo: number }) {
  const query = new URLSearchParams(window.location.search);
  const replacing = query.has("task");
  if (replacing) {
    query.delete("quote");
    query.delete("quoteVersion");
  }
  query.set("task", task);
  if (quote) {
    query.set("quote", quote.id);
    query.set("quoteVersion", String(quote.versionNo));
  }
  updateLocation("/orders?" + query + window.location.hash, replacing, {
    ...window.history.state, orderTaskReturn: !replacing || window.history.state?.orderTaskReturn === true,
  });
}

export function closeOrderTask() {
  if (window.history.state?.orderTaskReturn === true) {
    window.history.back();
    return;
  }
  const query = new URLSearchParams(window.location.search);
  for (const key of ["task", "quote", "quoteVersion"]) query.delete(key);
  updateLocation("/orders?" + query + window.location.hash, true, window.history.state);
}
