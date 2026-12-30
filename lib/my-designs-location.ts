export const myDesignsPath = "/cart?tab=designs";

export function myDesignsHref(options: { design?: string; resume?: boolean } = {}) {
  const query = new URLSearchParams({ tab: "designs" });
  if (options.design) query.set("design", options.design);
  if (options.resume) query.set("resume", "1");
  return `/cart?${query}`;
}
