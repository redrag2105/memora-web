const routes = new Map<string, readonly string[]>([
  ["/cart", ["ring"]],
  ["/checkout", ["ring", "purchase", "resume", "from"]],
  ["/order-status", ["order", "view", "page", "status", "ring", "claim", "transaction", "payment"]],
  ["/account/claims", ["claim", "view", "page", "status"]],
  ["/account/memory", ["card", "page"]],
  ["/consultation", ["view"]],
  ["/privacy/requests", []],
]);

export function accountDestination(value: unknown) {
  if (typeof value !== "string" || value.length > 512 || !value.startsWith("/") || /[^!-~]|[\\#]/.test(value)) return;
  const question = value.indexOf("?");
  const pathname = question === -1 ? value : value.slice(0, question);
  const queryKeys = routes.get(pathname)
    ?? (/^\/orders\/[\da-f-]{36}\/personalize$/i.test(pathname) ? ["ring", "version"] : undefined)
    ?? (/^\/design\/edit\/[\da-f-]{36}$/i.test(pathname) ? ["scope"] : undefined);
  if (!queryKeys) return;

  const params = new URLSearchParams(question === -1 ? "" : value.slice(question + 1));
  const accepted = new URLSearchParams();
  for (const key of queryKeys) {
    const values = params.getAll(key);
    if (values.length > ((pathname === "/cart" || pathname === "/checkout") && key === "ring" ? 2 : 1)) return;
    for (const item of values) {
      if (!/^[\w-]{1,64}$/.test(item)) return;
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
