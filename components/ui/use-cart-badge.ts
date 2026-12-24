"use client";

import { useSyncExternalStore } from "react";
import { getCartSnapshot, getServerCartSnapshot, subscribeCart } from "@/lib/catalog/studio-picker-cart";

export function useCartSnapshot() {
  return useSyncExternalStore(subscribeCart, getCartSnapshot, getServerCartSnapshot);
}
