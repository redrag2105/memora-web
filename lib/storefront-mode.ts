import { z } from "zod";
import { isCollectionChapter } from "./catalog/published-collection.ts";

export type StorefrontMode = {
  production: boolean;
  accountEnabled: boolean;
  guestCartEnabled: boolean;
  placementCheckEnabled?: boolean;
};

const orderIdSchema = z.uuid();

export function storefrontDestination(pathname: string, mode: StorefrontMode) {
  const path = pathname.replace(/\/+$/, "");
  const orderMatch = /^\/orders\/([^/]+)$/.exec(path);
  const orderId = mode.accountEnabled && orderMatch && orderIdSchema.safeParse(orderMatch[1]).data;
  if (orderId) return `/order-status?order=${orderId.toLowerCase()}`;
  if (!mode.production) return null;
  if (path === "/cart") return mode.accountEnabled || mode.guestCartEnabled ? null : "/collection/catalog";
  if (mode.accountEnabled && mode.placementCheckEnabled &&
      /^\/orders\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/personalize$/i.test(path)) return null;
  if (path === "/orders" || path.startsWith("/orders/")) {
    return mode.accountEnabled ? "/order-status" : "/collection/catalog";
  }
  if (path === "/collection" || path === "/collection/catalog" || path === "/design/shared") return null;
  if (path.startsWith("/collection/") && isCollectionChapter(path.slice("/collection/".length))) return null;
  if (path === "/collection/guest-cart") return mode.guestCartEnabled ? null : "/collection/catalog";
  return ["/collection", "/design", "/product", "/demo"].some((route) => path === route || path.startsWith(`${route}/`))
    ? "/collection/catalog"
    : null;
}
