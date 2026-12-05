export type StorefrontMode = {
  production: boolean;
  accountEnabled: boolean;
  guestCartEnabled: boolean;
};

export function productionDestination(pathname: string, mode: StorefrontMode) {
  if (!mode.production) return null;
  const path = pathname.replace(/\/+$/, "");
  if (path === "/cart") return mode.guestCartEnabled ? "/collection/guest-cart" : "/collection/catalog";
  if (path === "/profile") return mode.accountEnabled ? "/account" : "/collection/catalog";
  if (path === "/order-status" || path === "/orders" || path.startsWith("/orders/")) {
    return mode.accountEnabled ? "/account/orders" : "/collection/catalog";
  }
  if (path === "/collection/catalog") return null;
  if (path === "/collection/guest-cart") return mode.guestCartEnabled ? null : "/collection/catalog";
  return ["/collection", "/design", "/product", "/demo"].some((route) => path === route || path.startsWith(`${route}/`))
    ? "/collection/catalog"
    : null;
}
