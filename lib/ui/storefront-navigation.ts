export type HeaderVariant = "editorial" | "commerce" | "focused" | "workspace" | "none";
export type FooterVariant = "maison" | "essential" | "micro" | "none";
export type HeaderBehavior = "morph" | "sticky" | "static";
type ChromeOwner = "frame" | "page" | "workspace";
export type StorefrontScreenState = "authentication" | "account-ready" | "checkout-complete" | "payment-processing"
  | "memory-list" | "memory-editor" | "memory-showcase" | "gateway-passage";
export type NavbarPresentation = "editorial" | "commerce";
type FrameHeader = "overlay" | "reserved" | "none";
type FrameFooter = "maison" | "utility" | "page" | "none";

const editorialPages = new Set(["/", "/about", "/blog", "/collection"]);
const utilityPages = new Set(["/profile", "/profile/guest-orders", "/order-status", "/account/claims", "/account/memory"]);
const frameMaisonPages = new Set(["/cart", "/consultation", "/design/shared", "/privacy/biometrics", "/privacy/requests"]);
const authPages = new Set(["/forgot-password", "/account/reset-password", "/auth/error"]);
const redirectPages = new Set([
  "/demo", "/experts", "/account", "/account/orders", "/account/consultation",
  "/collection/catalog", "/collection/guest-cart", "/consultation/guest",
  "/auth/callback", "/memory/redeem", "/reset-password", "/design/new",
]);
const previewPages = new Set(["/demo/atelier-folio", "/qa/custom-dossier", "/qa/geometry", "/qa/geometry/technical"]);

function normalize(pathname: string) {
  return pathname.replace(/\/+$/, "") || "/";
}

function chrome(header: HeaderVariant, footer: FooterVariant, frameHeader: FrameHeader = "none",
  frameFooter: FrameFooter = "none", { campaign = false, immersive = false, silk = false, compatibility = false }: {
    campaign?: boolean; immersive?: boolean; silk?: boolean; compatibility?: boolean;
  } = {}) {
  const headerOwner: ChromeOwner | null = header === "none" ? null : header === "workspace" ? "workspace"
    : header === "focused" ? "page" : "frame";
  const footerOwner: ChromeOwner | null = footer === "none" ? null
    : footer === "micro" || frameFooter === "page" ? "page" : "frame";
  const behavior: HeaderBehavior = header === "editorial" ? "morph" : header === "commerce" ? "sticky" : "static";
  return {
    header: { variant: header, owner: headerOwner, behavior },
    footer: { variant: footer, owner: footerOwner, edge: silk ? "silk" : "standard" },
    campaign, immersive,
    render: {
      header: frameHeader,
      footer: frameFooter,
      navbar: frameHeader === "none" ? null : header === "commerce" && !compatibility ? "commerce" : "editorial",
    },
  } as const;
}

export function storefrontPolicy(pathname: string, state?: StorefrontScreenState) {
  const path = normalize(pathname);
  if (redirectPages.has(path) || /^\/(?:product\/[^/]+|orders(?:\/[^/]+(?:\/delivery)?)?)$/.test(path) || previewPages.has(path)) {
    return chrome("none", "none");
  }
  if (path === "/checkout") return state === "checkout-complete" ? chrome("none", "none")
    : chrome("focused", state === "payment-processing" ? "none" : "micro");
  if (authPages.has(path)) return chrome("focused", "micro");
  if (path === "/memory/invitation") return chrome("focused", "micro");
  if (path === "/demo/webar") return chrome("focused", "none", "none", "none", { immersive: true });
  if (path === "/design/shared") return chrome("focused", "micro", "overlay", "maison");
  if (path.startsWith("/design/") || /^\/orders\/[^/]+\/personalize$/.test(path)) return chrome("workspace", "none");
  if (path === "/design") return chrome("commerce", "none", "reserved", "none", { immersive: true });
  if (path === "/consultation") return chrome("workspace", "none", "reserved", "maison");
  if (isProductDetailPath(path)) return chrome("commerce", "maison", "overlay", "page", { campaign: true });
  if (/^\/collection\/[^/]+$/.test(path) || editorialPages.has(path)) return chrome("editorial", "maison", "overlay", "page", {
    campaign: path !== "/blog",
    silk: path !== "/blog",
  });
  if (path === "/sizing") return chrome("commerce", "essential", "reserved", "page");
  if (path === "/profile/guest-orders" || path === "/profile" && state === "authentication") {
    return chrome("focused", "micro", "reserved", "utility");
  }
  if (path === "/account/memory" && (state === "memory-editor" || state === "memory-showcase")) {
    return chrome(state === "memory-editor" ? "workspace" : "focused", "none", "reserved", "utility");
  }
  if (utilityPages.has(path)) return chrome("commerce", "essential", "reserved", "utility", {
    compatibility: path === "/profile" && state !== "account-ready" || path === "/account/memory" && state !== "memory-list",
  });
  if (frameMaisonPages.has(path)) return chrome("commerce", "essential", "reserved", "maison");
  return chrome("commerce", "none", "reserved", "none", { compatibility: true });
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
  const path = normalize(pathname);
  const query = typeof search === "string" ? new URLSearchParams(search) : search;
  const keys = /^\/orders\/[^/]+\/personalize$/.test(path) ? ["ring", "version", "editor", "step"] : screenQueryKeys[path];
  return keys ? JSON.stringify([path, ...keys.map((key) => query.getAll(key))]) : path;
}

export function storefrontNavSection(pathname: string) {
  pathname = normalize(pathname);
  if (pathname.startsWith("/collection/")) return "/collection";
  if (pathname.startsWith("/design/") && pathname !== "/design/shared") return "/design";
  if (pathname.startsWith("/account/") || pathname.startsWith("/privacy/") || pathname === "/consultation") return "/profile";
  return pathname;
}
