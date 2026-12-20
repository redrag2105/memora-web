export const signatureDemoParam = "engravingDemo";

export function signatureDemoEnabled(value: unknown) {
  return process.env.NODE_ENV === "development" && (value === undefined || value === "1");
}

export function signatureDemoHref(href: string, enabled = true) {
  const url = new URL(href, "https://memora.invalid");
  if (enabled) url.searchParams.set(signatureDemoParam, "1");
  else url.searchParams.set(signatureDemoParam, "0");
  return url.pathname + url.search + url.hash;
}
