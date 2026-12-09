export function storefrontNavigation(pathname: string) {
  const studio = pathname.startsWith("/design/") && pathname !== "/design/shared";
  const focused = studio || pathname === "/checkout" || pathname === "/forgot-password" ||
    pathname === "/account/reset-password" || pathname === "/auth/error" ||
    pathname === "/memory/invitation" || /^\/orders\/[^/]+\/personalize$/.test(pathname);
  if (focused) return "focused";
  if (["/", "/collection", "/about", "/blog"].includes(pathname)) return "overlay";
  return "reserved";
}

export function storefrontNavbarFloatsAtTop(pathname: string) {
  return pathname === "/order-status" || pathname === "/cart";
}
