import { canonicalMyRingsPath } from "../my-rings-location.ts";

export type HeaderVariant = "editorial" | "commerce" | "focused" | "workspace" | "none";
export type FooterVariant = "maison" | "essential" | "micro" | "none";
export type HeaderBehavior = "morph" | "sticky" | "static";
type ChromeOwner = "frame" | "page" | "workspace";
export type StorefrontScreenState = "authentication" | "account-ready" | "checkout-complete" | "payment-processing"
  | "memory-list" | "memory-editor" | "memory-showcase" | "gateway-passage";
export type NavbarPresentation = "editorial" | "commerce";
type FrameHeader = "overlay" | "reserved" | "none";
type FrameFooter = "essential" | "micro" | "page" | "none";

const editorialPages = new Set(["/", "/about", "/blog", "/collection"]);
const utilityPages = new Set(["/orders", "/account/claims", "/account/memory"]);
const essentialPages = new Set(["/cart", "/sizing", "/privacy/biometrics", "/privacy/requests"]);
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
  const footerOwner: ChromeOwner | null = footer === "none" ? null : frameFooter === "page" ? "page" : "frame";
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
  if (redirectPages.has(path) || /^\/(?:product\/[^/]+|orders\/[^/]+(?:\/delivery)?)$/.test(path) || previewPages.has(path)) {
    return chrome("none", "none");
  }
  if (path === "/checkout") return state === "checkout-complete" ? chrome("none", "none")
    : state === "payment-processing" ? chrome("focused", "none") : chrome("focused", "micro", "none", "micro");
  if (authPages.has(path)) return chrome("focused", "none");
  if (path === "/memory/invitation") return chrome("focused", "micro", "none", "micro");
  if (path === "/demo/webar") return chrome("focused", "none", "none", "none", { immersive: true });
  if (path === "/design/shared") return chrome("focused", "micro", "reserved", "micro");
  if (path.startsWith("/design/") || /^\/orders\/[^/]+\/personalize$/.test(path)) return chrome("workspace", "none");
  if (path === "/design") return chrome("commerce", "none", "reserved", "none", { immersive: true });
  if (path === "/consultation") return chrome("workspace", "none", "reserved");
  if (isProductDetailPath(path)) return chrome("commerce", "maison", "overlay", "page", { campaign: true });
  if (/^\/collection\/[^/]+$/.test(path) || editorialPages.has(path)) return chrome("editorial", "maison", "overlay", "page", {
    campaign: path !== "/blog",
    silk: path !== "/blog",
  });
  if (path === "/profile") return state === "account-ready"
    ? chrome("commerce", "maison", "reserved", "page", { silk: true })
    : chrome("focused", "none");
  if (path === "/profile/guest-orders") return chrome("focused", "micro", "reserved", "micro");
  if (path === "/account/memory" && (state === "memory-editor" || state === "memory-showcase")) {
    return chrome(state === "memory-editor" ? "workspace" : "focused", "none", "reserved");
  }
  if (utilityPages.has(path) || canonicalMyRingsPath(path)) return chrome("commerce", "essential", "reserved", "essential", {
    compatibility: path === "/account/memory" && state !== "memory-list",
  });
  if (essentialPages.has(path)) return chrome("commerce", "essential", "reserved", "essential");
  return chrome("commerce", "none", "reserved", "none", { compatibility: true });
}

export function isProductDetailPath(pathname: string) {
  return /^\/collection\/[^/]+\/[^/]+\/?$/.test(pathname);
}

/** Query keys that identify a different screen. Other keys are local configuration or filters. */
const screenQueryKeys: Record<string, readonly string[]> = {
  "/checkout": ["ring", "purchase", "resume", "deposit", "scope"],
  "/profile": ["section"],
  "/orders": ["order", "view", "ring", "notice", "claim"],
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
  if (pathname === "/account/designs") return pathname;
  if (pathname.startsWith("/account/") || pathname.startsWith("/privacy/") || pathname === "/consultation") return "/profile";
  return pathname;
}
