"use client";

import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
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
  if (typeof window.history.state?.ordersReturn === "string") window.history.back();
  else updateLocation(galleryHref(currentGalleryQuery(), guest), true);
}
