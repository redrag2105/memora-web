import { presetStudioPath, presetStudioSignInLimit, safePresetProductDestination, safePresetStudioDestination } from "./catalog/preset-studio-handoff.ts";
import { cartDestinationLimit, cartDraftReturnDestination, exactOrderDraftIds } from "./catalog/order-selection.ts";
import { canonicalMyRingsPath, myRingsHref, myRingsPath, physicalRingHref, physicalRingId } from "./my-rings-location.ts";

const routes = new Map<string, readonly string[]>([
  ["/cart", ["ring", "tab", "design", "resume"]],
  ["/checkout", ["ring", "purchase", "resume", "from"]],
  ["/orders", ["order", "view", "page", "status", "ring", "claim", "transaction", "payment", "notice"]],
  ["/account/claims", ["claim", "view", "page", "status"]],
  ["/account/memory", ["card", "page", "order"]],
  ["/consultation", ["view"]],
  ["/privacy/requests", []],
]);

const presetPath = /^\/(?:collection\/(?:aurelia|rose-memory|nocturne)|design\/custom)\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const presetFields = {
  collection: /^(?:aurelia|rose-memory|nocturne)$/,
  variant: /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i,
  material: /^[A-Z0-9]{2,12}$/,
  size: /^(?=.{1,12}$)\d+(?:\.\d+)?$/,
  package: /^(?:NONE|FINGERPRINT|SOUNDWAVE)$/,
  memory: /^1$/,
  preset: /^1$/,
  stones: /^\d{1,8}:[\da-f-]{36}(?::[\da-f-]{36}:[\da-f-]{36})?(?:,\d{1,8}:[\da-f-]{36}(?::[\da-f-]{36}:[\da-f-]{36})?)*$/i,
};

export function accountDestination(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > cartDestinationLimit || !value.startsWith("/") || /[^!-~]|[\\#]/.test(value)) return;
  const question = value.indexOf("?");
  const path = question === -1 ? value : value.slice(0, question);
  const pathname = path === "/order-status" ? "/orders" : path;
  const ringsPath = canonicalMyRingsPath(pathname);
  if (ringsPath) {
    if (ringsPath === myRingsPath) {
      const selection = new URLSearchParams(question === -1 ? "" : value.slice(question + 1));
      if (!selection.size) return myRingsPath;
      const id = physicalRingId.safeParse(selection.get("selected")).data;
      return selection.size === 1 && id ? myRingsHref(id) : undefined;
    }
    const id = physicalRingId.safeParse(ringsPath.slice(myRingsPath.length + 1)).data;
    return id && question === -1 ? physicalRingHref(id) : undefined;
  }
  const cartRoute = pathname === "/checkout" || pathname === "/cart";
  const cartEdit = /^\/design\/edit\/[\da-f-]{36}$/i.test(pathname);
  if (!cartRoute && !cartEdit && pathname !== "/profile/guest-orders" && value.length > 512) return;
  if (/^\/design\/new\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(pathname)) {
    if (question === -1) return pathname.toLowerCase();
    return value.slice(question + 1) === "entry=designs" ? `${pathname.toLowerCase()}?entry=designs` : undefined;
  }
  if (pathname === "/profile/guest-orders") {
    const target = new URLSearchParams(question === -1 ? "" : value.slice(question + 1)).getAll("next");
    if (target.length > 1) return;
    const next = target[0] && !target[0].startsWith(pathname) ? accountDestination(target[0]) : undefined;
    return next ? `${pathname}?${new URLSearchParams({ next })}` : pathname;
  }
  const studio = presetStudioPath.test(pathname);
  if (studio) {
    const destination = safePresetStudioDestination(value, { reference: true, saved: true });
    return destination && destination.length <= presetStudioSignInLimit ? destination : undefined;
  }
  if (pathname.startsWith("/collection/")) return safePresetProductDestination(value, true);
  const preset = presetPath.test(pathname);
  const queryKeys = (preset ? Object.keys(presetFields).filter((field) => field !== "preset") : routes.get(pathname))
    ?? (/^\/orders\/[\da-f-]{36}\/personalize$/i.test(pathname) ? ["ring", "version"] : undefined)
    ?? (cartEdit ? ["scope", "from"] : undefined);
  if (!queryKeys) return;

  const params = new URLSearchParams(question === -1 ? "" : value.slice(question + 1));
  const accepted = new URLSearchParams();
  for (const key of queryKeys) {
    const values = params.getAll(key);
    if (cartRoute && key === "ring" && values.length) {
      const ids = exactOrderDraftIds(values);
      if (!ids.length) return;
      for (const id of ids) accepted.append(key, id);
      continue;
    }
    if (values.length > 1) return;
    if (cartEdit && key === "from" && values.length) {
      const from = cartDraftReturnDestination(values[0]);
      if (from) accepted.set("from", from);
      continue;
    }
    for (const item of values) {
      if (pathname === "/cart" && key === "tab" && item !== "deposit" && item !== "designs") return;
      if (pathname === "/cart" && (key === "design" || key === "resume")) {
        if (accepted.get("tab") !== "designs" || (key === "resume" && item !== "1")) return;
      }
      if (!(preset ? presetFields[key as keyof typeof presetFields] : /^[\w-]{1,64}$/).test(item)) return;
      accepted.append(key, item);
    }
  }
  if (pathname === "/checkout" && accepted.has("ring") && accepted.has("purchase")) return;
  const destination = accepted.size ? `${pathname}?${accepted}` : pathname;
  return destination.length <= cartDestinationLimit ? destination : undefined;
}

/** Browsing context is only used by the Back control. A protected return still uses `next`. */
export function accountEntry(value: unknown): string | undefined {
  if (value === "/" || value === "/collection" || value === "/design" || value === "/cart") return value;
  if (typeof value !== "string") return;
  if (/^\/collection\/(?:aurelia|rose-memory|nocturne)$/.test(value)) return value;
  if (value.startsWith("/collection/")) return accountDestination(value);
}

export function accountSignInHref(destination?: string, entry?: string) {
  return accountFlowHref("/profile", destination, entry);
}

export function accountFlowHref(path: string, destination: unknown, entry?: string) {
  const target = accountDestination(destination);
  const from = accountEntry(entry);
  const query = new URLSearchParams({ ...(target && { next: target }), ...(from && { from }) });
  return query.size ? `${path}?${query}` : path;
}
