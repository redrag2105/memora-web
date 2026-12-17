import { isCollectionChapter } from "./published-collection";
import { publicRingTemplateIdSchema } from "./public-catalog";

const key = "memora:preset-checkout-return";
const configurationParams = ["variant", "material", "size", "package", "memory", "stones"];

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

export function readPresetCheckout(draftId: string) {
  try {
    const entry = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (entry?.draftId !== draftId || typeof entry.href !== "string" || entry.href.length > 4096) return;
    const [path, query] = entry.href.split("?", 2);
    return configuredPreset(path, new URLSearchParams(query));
  } catch { return undefined; }
}
