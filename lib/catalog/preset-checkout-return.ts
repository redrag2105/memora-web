import { isCollectionChapter } from "./published-collection";
import { publicRingTemplateIdSchema } from "./public-catalog";

const key = "memora:preset-checkout-return";
const configurationParams = ["variant", "material", "size", "package", "memory", "stones"];
export const presetCheckoutDraftParam = "checkoutDraft";
type CheckoutScope = "guest" | "account";

function configuredPreset(path: string, search?: URLSearchParams) {
  const match = /^\/collection\/([^/]+)\/([^/]+)$/.exec(path);
  if (!match || !isCollectionChapter(match[1]) || !publicRingTemplateIdSchema.safeParse(match[2]).success) return;
  const params = new URLSearchParams();
  for (const name of configurationParams) {
    const value = search?.get(name);
    if (value) params.set(name, value);
  }
  return params.size ? `${path}?${params}` : path;
}

export function rememberPresetCheckout(draftId: string, search: URLSearchParams) {
  const href = configuredPreset(window.location.pathname, search);
  if (!href || href.length > 4096) return;
  try { sessionStorage.setItem(key, JSON.stringify({ draftId, href })); } catch { /* The cart remains available. */ }
}

function readPresetEntry(draftId: string) {
  try {
    const entry = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (entry?.draftId !== draftId || typeof entry.href !== "string" || entry.href.length > 4096) return;
    const [path, query] = entry.href.split("?", 2);
    const href = configuredPreset(path, new URLSearchParams(query));
    if (!href) return;
    const scope: CheckoutScope | undefined = entry.scope === "guest" || entry.scope === "account" ? entry.scope : undefined;
    return { href, scope };
  } catch { return undefined; }
}

export function preparePresetCheckoutEdit(draftId: string, scope?: CheckoutScope) {
  const entry = readPresetEntry(draftId);
  if (!entry || !scope) return;
  try {
    sessionStorage.setItem(key, JSON.stringify({ draftId, href: entry.href, scope }));
    const url = new URL(entry.href, location.origin);
    url.searchParams.set(presetCheckoutDraftParam, draftId);
    return url.pathname + url.search;
  } catch { return undefined; }
}

export function presetCheckoutEditScope(draftId: string, pathname: string) {
  const entry = readPresetEntry(draftId);
  return entry?.href.split("?", 1)[0] === pathname ? entry.scope : undefined;
}
