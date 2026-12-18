const sharedFooterPages = new Set([
  "/cart", "/consultation", "/design/shared", "/privacy/biometrics", "/privacy/requests",
]);
const accountFooterPages = new Set(["/order-status", "/profile", "/profile/guest-orders", "/account/claims", "/account/memory"]);
const overlayPages = new Set(["/", "/collection", "/about", "/blog", "/sizing", "/design/shared"]);
const focusedPages = new Set([
  "/checkout", "/forgot-password", "/account/reset-password", "/auth/error", "/memory/invitation", "/demo/webar",
]);
const redirectPages = new Set([
  "/demo", "/experts", "/account", "/account/orders", "/account/consultation",
  "/collection/catalog", "/collection/guest-cart", "/consultation/guest",
  "/auth/callback", "/memory/redeem", "/reset-password",
]);

export function storefrontPolicy(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  const collectionPiece = /^\/collection\/[^/]+(?:\/[^/]+)?$/.test(path);
  const studio = path.startsWith("/design/") && path !== "/design/shared";
  if (focusedPages.has(path) || studio || /^\/orders\/[^/]+\/personalize$/.test(path)) {
    return { navbar: "none", footer: "none" } as const;
  }
  if (redirectPages.has(path) || /^\/(?:orders|product)(?:\/[^/]+)?$/.test(path)) {
    return { navbar: "none", footer: "none" } as const;
  }
  const navbar = overlayPages.has(path) || collectionPiece ? "overlay" : "reserved";
  if (accountFooterPages.has(path)) return { navbar, footer: "utility" } as const;
  if (sharedFooterPages.has(path)) {
    return { navbar, footer: "frame", footerCurveFill: "var(--color-customer-page)" } as const;
  }
  const footer = path === "/" || path === "/about" || path === "/blog" || path === "/sizing" || collectionPiece ? "page" : "none";
  return { navbar, footer } as const;
}

export function isProductDetailPath(pathname: string) {
  return /^\/collection\/[^/]+\/[^/]+\/?$/.test(pathname);
}

export function storefrontNavSection(pathname: string) {
  if (pathname.startsWith("/collection/")) return "/collection";
  if (pathname.startsWith("/account/") || pathname.startsWith("/privacy/") || pathname === "/consultation") return "/profile";
  return pathname;
}

export function usesLuminousNavbar(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return storefrontPolicy(path).navbar !== "none" &&
    (path === "/" || path === "/profile" || /^\/collection(?:\/[^/]+){0,2}$/.test(path));
}

export function storefrontFooterDestination(href: string, landing: boolean) {
  if (href === "#atelier") return "/about";
  if (!landing && href === "#capabilities") return "/collection";
  return !landing && href.startsWith("#") ? `/${href}` : href;
}
