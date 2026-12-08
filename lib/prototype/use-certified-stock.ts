"use client";

import { useMemo, useSyncExternalStore } from "react";
import { activeCertifiedStoneIds, certifiedReservationLocked } from "./certified-gemstones";
import { loadSavedPrototypeOrders, ORDER_STORAGE_KEY, PROTOTYPE_ORDERS_UPDATED_EVENT } from "./orders";

function snapshot() {
  return [...activeCertifiedStoneIds(loadSavedPrototypeOrders(), Date.now())].sort().join(",");
}

function subscribe(notify: () => void) {
  let timer: number | undefined;
  function refresh() {
    window.clearTimeout(timer);
    notify();
    const now = Date.now();
    const expiries = loadSavedPrototypeOrders().flatMap((order) => {
      const expires = order.certifiedReservation?.expiresAt;
      return expires && expires > now && !certifiedReservationLocked(order) ? [expires] : [];
    });
    if (expiries.length) timer = window.setTimeout(refresh, Math.min(...expiries) - now);
  }
  function onStorage(event: StorageEvent) {
    if (event.key === ORDER_STORAGE_KEY || event.key === null) refresh();
  }
  window.addEventListener("focus", refresh);
  window.addEventListener("storage", onStorage);
  window.addEventListener(PROTOTYPE_ORDERS_UPDATED_EVENT, refresh);
  refresh();
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener("focus", refresh);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(PROTOTYPE_ORDERS_UPDATED_EVENT, refresh);
  };
}

export function useCertifiedStock() {
  const key = useSyncExternalStore(subscribe, snapshot, () => "");
  return useMemo(() => new Set(key ? key.split(",") : []), [key]);
}
