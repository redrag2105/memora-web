import { presetStudioPath, presetStudioSignInLimit, safePresetProductDestination, safePresetStudioDestination } from "./catalog/preset-studio-handoff.ts";

const routes = new Map<string, readonly string[]>([
  ["/cart", ["ring"]],
  ["/checkout", ["ring", "purchase", "resume", "from"]],
  ["/order-status", ["order", "view", "page", "status", "ring", "claim", "transaction", "payment", "notice"]],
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
  if (typeof value !== "string" || value.length > 512 || !value.startsWith("/") || /[^!-~]|[\\#]/.test(value)) return;
  const question = value.indexOf("?");
  const pathname = question === -1 ? value : value.slice(0, question);
  if (/^\/design\/new\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(pathname)) {
    return question === -1 ? pathname.toLowerCase() : undefined;
  }
  if (pathname === "/profile/guest-orders") {
    const target = new URLSearchParams(question === -1 ? "" : value.slice(question + 1)).getAll("next");
    if (target.length > 1) return;
    const next = target[0] && !target[0].startsWith(pathname) ? accountDestination(target[0]) : undefined;
    return next ? `${pathname}?${new URLSearchParams({ next })}` : pathname;
  }
  const studio = presetStudioPath.test(pathname);
  if (studio) {
    const destination = safePresetStudioDestination(value, { reference: true });
    return destination && destination.length <= presetStudioSignInLimit ? destination : undefined;
  }
  if (pathname.startsWith("/collection/")) return safePresetProductDestination(value, true);
  const preset = presetPath.test(pathname);
  const queryKeys = (preset ? Object.keys(presetFields).filter((field) => field !== "preset") : routes.get(pathname))
    ?? (/^\/orders\/[\da-f-]{36}\/personalize$/i.test(pathname) ? ["ring", "version"] : undefined)
    ?? (/^\/design\/edit\/[\da-f-]{36}$/i.test(pathname) ? ["scope"] : undefined);
  if (!queryKeys) return;

  const params = new URLSearchParams(question === -1 ? "" : value.slice(question + 1));
  const accepted = new URLSearchParams();
  for (const key of queryKeys) {
    const values = params.getAll(key);
    if (values.length > ((pathname === "/cart" || pathname === "/checkout") && key === "ring" ? 2 : 1)) return;
    for (const item of values) {
      if (!(preset ? presetFields[key as keyof typeof presetFields] : /^[\w-]{1,64}$/).test(item)) return;
      accepted.append(key, item);
    }
  }
  return accepted.size ? `${pathname}?${accepted}` : pathname;
}

export function accountSignInHref(destination?: string) {
  return accountFlowHref("/profile", destination);
}

export function accountFlowHref(path: string, destination: unknown) {
  const target = accountDestination(destination);
  return target ? `${path}?${new URLSearchParams({ next: target })}` : path;
}
