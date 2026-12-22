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

/** Query keys that identify a different screen. Other keys are local configuration or filters. */
const screenQueryKeys: Record<string, readonly string[]> = {
  "/checkout": ["ring", "purchase", "resume", "deposit", "scope"],
  "/profile": ["section"],
  "/order-status": ["order", "view", "ring", "payment", "transaction", "notice", "claim", "task", "quote", "quoteVersion"],
  "/account/claims": ["claim", "view"],
  "/account/memory": ["card", "order", "mode"],
  "/consultation": ["view"],
  "/design/shared": ["code"],
};

export function storefrontScreenKey(pathname: string, search: URLSearchParams | string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  const query = typeof search === "string" ? new URLSearchParams(search) : search;
  const keys = /^\/orders\/[^/]+\/personalize$/.test(path) ? ["ring", "version", "editor", "step"] : screenQueryKeys[path];
  return keys ? JSON.stringify([path, ...keys.map((key) => query.getAll(key))]) : path;
}

export function storefrontNavSection(pathname: string) {
  if (pathname.startsWith("/collection/")) return "/collection";
  if (pathname === "/design/" || (pathname.startsWith("/design/") && pathname !== "/design/shared")) return "/design";
  if (pathname.startsWith("/account/") || pathname.startsWith("/privacy/") || pathname === "/consultation") return "/profile";
  return pathname;
}

export function usesLuminousNavbar(pathname: string) {
  return storefrontPolicy(pathname).navbar !== "none";
}

export function storefrontFooterDestination(href: string, landing: boolean) {
  if (!landing && href === "#capabilities") return "/collection";
  return !landing && href.startsWith("#") ? `/${href}` : href;
}
