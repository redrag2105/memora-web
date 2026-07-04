"use client";

import { useSyncExternalStore } from "react";
import type { Product } from "@/components/shop/product-data";
import type { SerializableProduct } from "@/types/product-types";

export interface CartProduct {
  id: string;
  name: string;
  price: number;
  image: string;
  subtitle?: string;
  features?: string[];
}

type AddableCartProduct = CartProduct | Product | SerializableProduct;

export interface CartItem {
  product: CartProduct;
  quantity: number;
}

interface CartState {
  items: CartItem[];
}

type CartListener = () => void;

const STORAGE_KEY = "orchidpal-cart";
let state: CartState = { items: [] };
const listeners = new Set<CartListener>();
let hydrated = false;

function notify() {
  listeners.forEach((listener) => listener());
}

function normalizeProduct(product: AddableCartProduct): CartProduct {
  return {
    ...product,
    subtitle: product.subtitle ?? "",
    features: product.features ?? [],
    price: Number(product.price ?? 0),
    image: product.image ?? "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
  };
}

function persist() {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as CartItem[];
    if (!Array.isArray(parsed)) return;
    state = {
      items: parsed.map((item) => ({
        product: normalizeProduct(item.product),
        quantity: Math.max(1, Number(item.quantity || 1)),
      })),
    };
  } catch {
    state = { items: [] };
  }
}

function subscribe(listener: CartListener) {
  hydrate();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  hydrate();
  return state;
}

function setState(next: CartState) {
  state = next;
  persist();
  notify();
}

function addItem(product: AddableCartProduct, quantity = 1) {
  const normalized = normalizeProduct(product);
  const existing = state.items.find((item) => item.product.id === normalized.id);

  if (existing) {
    setState({
      items: state.items.map((item) =>
        item.product.id === normalized.id
          ? { ...item, quantity: item.quantity + quantity }
          : item,
      ),
    });
    return;
  }

  setState({
    items: [...state.items, { product: normalized, quantity: Math.max(1, quantity) }],
  });
}

function updateQuantity(productId: string, quantity: number) {
  if (quantity < 1) {
    removeItem(productId);
    return;
  }

  setState({
    items: state.items.map((item) =>
      item.product.id === productId ? { ...item, quantity } : item,
    ),
  });
}

function removeItem(productId: string) {
  setState({
    items: state.items.filter((item) => item.product.id !== productId),
  });
}

function clearCart() {
  setState({ items: [] });
}

function getSubtotal() {
  return state.items.reduce(
    (total, item) => total + Number(item.product.price || 0) * item.quantity,
    0,
  );
}

function getItemCount() {
  return state.items.reduce((total, item) => total + item.quantity, 0);
}

type Selector<T> = (store: {
  items: CartItem[];
  addItem: typeof addItem;
  updateQuantity: typeof updateQuantity;
  removeItem: typeof removeItem;
  clearCart: typeof clearCart;
  getSubtotal: typeof getSubtotal;
  getItemCount: typeof getItemCount;
}) => T;

export function useCartStore(): {
  items: CartItem[];
  addItem: typeof addItem;
  updateQuantity: typeof updateQuantity;
  removeItem: typeof removeItem;
  clearCart: typeof clearCart;
  getSubtotal: typeof getSubtotal;
  getItemCount: typeof getItemCount;
};
export function useCartStore<T>(selector: Selector<T>): T;
export function useCartStore<T>(selector?: Selector<T>) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const store = {
    items: snapshot.items,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    getSubtotal,
    getItemCount,
  };

  return selector ? selector(store) : store;
}
