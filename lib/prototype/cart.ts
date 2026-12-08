import type { RingDesign } from "@/components/shop-3d/ring-studio-config";
import { savePrototypeDraft, type PrototypeDesignDraft } from "./design-draft";
import { buildCartSyncToken, parseCartSyncToken } from "./cart-sync";
import { getPrototypeProduct } from "./catalog";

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

const PROTOTYPE_CART_COOKIE_PREFIX = "memora_cart_";
const LEGACY_CART_COOKIE_PREFIX = "bioring_cart_";
const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
export const PROTOTYPE_CART_UPDATED_EVENT = "memora:cart-updated";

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
  const byId = new Map<string, PrototypeSavedCartItem>();
  // Read current cookies first so legacy migration never overwrites a newer design.
  const entries = document.cookie
    .split("; ")
    .sort(
      (left, right) =>
        Number(right.startsWith(PROTOTYPE_CART_COOKIE_PREFIX)) -
        Number(left.startsWith(PROTOTYPE_CART_COOKIE_PREFIX)),
    );
  entries.forEach((entry) => {
    const separator = entry.indexOf("=");
    if (separator < 0) return;
    const name = entry.slice(0, separator);
    const isCurrent = name.startsWith(PROTOTYPE_CART_COOKIE_PREFIX);
    const isLegacy = name.startsWith(LEGACY_CART_COOKIE_PREFIX);
    if (!isCurrent && !isLegacy) return;

    try {
      const parsed = JSON.parse(
        decodeURIComponent(entry.slice(separator + 1)),
      ) as PrototypeSavedCartItem;
      if (!parsed?.id || !parsed?.design?.productId) return;
      if (isLegacy && byId.has(parsed.id)) return;
      byId.set(parsed.id, parsed);
      if (isLegacy) {
        document.cookie = `${cartCookieName(parsed.id)}=${encodeURIComponent(JSON.stringify(parsed))}; Path=/; Max-Age=${CART_COOKIE_MAX_AGE}; SameSite=Lax`;
      }
    } catch {
      // Ignore malformed prototype cart cookies.
    }
  });
  return [...byId.values()];
}

export function removePrototypeCartItem(itemId: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${cartCookieName(itemId)}=; Path=/; Max-Age=0; SameSite=Lax`;
  document.cookie = `${legacyCartCookieName(itemId)}=; Path=/; Max-Age=0; SameSite=Lax`;
  window.dispatchEvent(new Event(PROTOTYPE_CART_UPDATED_EVENT));
}

function cartCookieName(itemId: string): string {
  return `${PROTOTYPE_CART_COOKIE_PREFIX}${encodeURIComponent(itemId)}`;
}

function legacyCartCookieName(itemId: string): string {
  return `${LEGACY_CART_COOKIE_PREFIX}${encodeURIComponent(itemId)}`;
}

/** Import validated designs without overwriting items already in this browser. */
export function importPrototypeCartToken(token: string): number {
  const incoming = parseCartSyncToken(token);
  if (incoming.some((item) => !getPrototypeProduct(item.productId))) {
    throw new Error(
      "This QR contains a collection that is no longer available.",
    );
  }
  const existingIds = new Set(loadPrototypeSavedCart().map((item) => item.id));
  const added = incoming.filter((item) => !existingIds.has(item.id));
  try {
    for (const item of added) {
      document.cookie = `${cartCookieName(item.id)}=${encodeURIComponent(JSON.stringify(item))}; Path=/; Max-Age=${CART_COOKIE_MAX_AGE}; SameSite=Lax`;
    }
    const savedIds = new Set(loadPrototypeSavedCart().map((item) => item.id));
    if (added.some((item) => !savedIds.has(item.id))) throw new Error();
  } catch {
    for (const item of added)
      document.cookie = `${cartCookieName(item.id)}=; Path=/; Max-Age=0; SameSite=Lax`;
    throw new Error(
      "The cart could not be imported. Enable cookies and try again.",
    );
  }
  window.dispatchEvent(new Event(PROTOTYPE_CART_UPDATED_EVENT));
  return added.length;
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
          document.cookie = `${legacyCartCookieName(item.id)}=; Path=/; Max-Age=0; SameSite=Lax`;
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
    syncToken: buildCartSyncToken(items),
  };
}
