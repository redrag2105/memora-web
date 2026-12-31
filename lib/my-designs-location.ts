export const myDesignsPath = "/account/designs";

export function myDesignsHref(options: { design?: string; resume?: boolean } = {}) {
  const query = new URLSearchParams();
  if (options.design) query.set("design", options.design);
  if (options.resume) query.set("resume", "1");
  return query.size ? `${myDesignsPath}?${query}` : myDesignsPath;
}
