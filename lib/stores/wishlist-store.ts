"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { SerializableProduct } from "@/types/product-types";

const STORAGE_KEY = "bioring_wishlist_demo";

let cache: SerializableProduct[] | null = null;
const listeners = new Set<() => void>();

function readStorage(): SerializableProduct[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SerializableProduct[]) : [];
  } catch {
    return [];
  }
}

function getSnapshot(): SerializableProduct[] {
  if (cache === null) cache = readStorage();
  return cache;
}

function setWishlist(next: SerializableProduct[]) {
  cache = next;
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useWishlistStore() {
  const items = useSyncExternalStore(subscribe, getSnapshot, () => []);

  const isInWishlist = useCallback(
    (id: string) => items.some((item) => item.id === id),
    [items],
  );

  const toggleItem = useCallback((product: SerializableProduct) => {
    const current = getSnapshot();
    const exists = current.some((item) => item.id === product.id);
    setWishlist(
      exists
        ? current.filter((item) => item.id !== product.id)
        : [...current, product],
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setWishlist(getSnapshot().filter((item) => item.id !== id));
  }, []);

  return { items, isInWishlist, toggleItem, removeItem };
}
