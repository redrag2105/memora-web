import type { RingDesign } from "@/components/shop-3d/ring-studio-config";
import {
  buildPrototypeDesignCode,
  savePrototypeDraft,
  type PrototypeDesignDraft,
} from "./design-draft";

export type PrototypeCartItem = {
  id: string;
  productId: string;
  note: string;
};

export type PrototypeSavedCartItem = {
  id: string;
  selectionId: string;
  ringItemId: string;
  productId: string;
  design: RingDesign;
  addedAt: string;
};

export type PrototypeCartSaveResult = {
  items: PrototypeSavedCartItem[];
  syncToken: string;
};

const PROTOTYPE_CART_COOKIE_PREFIX = "bioring_cart_";
const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
export const PROTOTYPE_CART_UPDATED_EVENT = "bioring:cart-updated";

/** Seed items used by the add-ring picker before the full cart page exists. */
export const prototypeCartItems: PrototypeCartItem[] = [
  {
    id: "cart-nocturne-signet",
    productId: "nocturne-signet",
    note: "Saved from Nocturne",
  },
  {
    id: "cart-roseraie-vow",
    productId: "roseraie-vow",
    note: "Saved from Roseraie",
  },
];

export function loadPrototypeSavedCart(): PrototypeSavedCartItem[] {
  if (typeof document === "undefined") return [];
  return document.cookie.split("; ").flatMap((entry) => {
    const separator = entry.indexOf("=");
    if (separator < 0) return [];
    const name = entry.slice(0, separator);
    if (!name.startsWith(PROTOTYPE_CART_COOKIE_PREFIX)) return [];

    try {
      const parsed = JSON.parse(
        decodeURIComponent(entry.slice(separator + 1)),
      ) as PrototypeSavedCartItem;
      return parsed?.id && parsed?.design?.productId ? [parsed] : [];
    } catch {
      return [];
    }
  });
}

export function removePrototypeCartItem(itemId: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${cartCookieName(itemId)}=; Path=/; Max-Age=0; SameSite=Lax`;
  window.dispatchEvent(new Event(PROTOTYPE_CART_UPDATED_EVENT));
}

function cartCookieName(itemId: string): string {
  return `${PROTOTYPE_CART_COOKIE_PREFIX}${encodeURIComponent(itemId)}`;
}

function buildCartSyncPayload(items: PrototypeSavedCartItem[]): string {
  if (typeof window === "undefined") {
    return buildPrototypeDesignCode({
      id: "sync-fallback",
      version: 2,
      items: items.map((item, index) => ({
        id: item.ringItemId,
        name: `Ring ${index + 1}`,
        design: item.design,
      })),
      sourcePlan: null,
      updatedAt: items[0]?.addedAt ?? new Date(0).toISOString(),
    });
  }

  const bytes = new TextEncoder().encode(JSON.stringify(items));
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return window
    .btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

/**
 * Persists each configured ring as an independent cart item. Items from the
 * same Studio save retain a selectionId so ordering and sync can select them
 * together without storing an Order-only personalization decision.
 */
export function savePrototypeCartSelection(
  selection: PrototypeDesignDraft,
): PrototypeCartSaveResult {
  const addedAt = new Date().toISOString();
  const selectionId = selection.id.replace(/^draft-/, "selection-");
  const items = selection.items.map((item) => ({
    id: `cart-${selectionId}-${item.id}`,
    selectionId,
    ringItemId: item.id,
    productId: item.design.productId,
    design: { ...item.design, transform: { ...item.design.transform } },
    addedAt,
  }));

  if (typeof document !== "undefined") {
    try {
      loadPrototypeSavedCart()
        .filter((item) => item.selectionId === selectionId)
        .forEach((item) => {
          document.cookie = `${cartCookieName(item.id)}=; Path=/; Max-Age=0; SameSite=Lax`;
        });
      items.forEach((item) => {
        document.cookie = `${cartCookieName(item.id)}=${encodeURIComponent(JSON.stringify(item))}; Path=/; Max-Age=${CART_COOKIE_MAX_AGE}; SameSite=Lax`;
      });
      const savedIds = new Set(loadPrototypeSavedCart().map((item) => item.id));
      if (items.some((item) => !savedIds.has(item.id))) {
        throw new Error("One or more cart cookies were rejected.");
      }
      window.dispatchEvent(new Event(PROTOTYPE_CART_UPDATED_EVENT));
    } catch {
      throw new Error(
        "The cart could not be saved in this browser. Please enable cookies and try again.",
      );
    }
  }

  // MF-02 currently resolves the same working selection by its local id.
  savePrototypeDraft(selection);

  return {
    items,
    syncToken: buildCartSyncPayload(items),
  };
}
