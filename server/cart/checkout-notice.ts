import { fetchFromGateway } from "../trusted-client-ip.ts";
import type { CheckoutNotice } from "../../lib/catalog/cart-order.ts";
import { findPrivacyNotice } from "../../lib/personalization-policy-content.ts";
import { readCurrentPersonalizationPolicies } from "../../lib/personalization-policies.ts";

export function resolveCheckoutNotice(version: string, findText = findPrivacyNotice): CheckoutNotice | undefined {
  const published = findText(version);
  if (published) return { version, ...published, paragraphs: [...published.paragraphs] };
}

export async function readCheckoutNotice(gateway: string, signal: AbortSignal, resolveNotice = resolveCheckoutNotice) {
  const { privacyNoticeVersion } = await readCurrentPersonalizationPolicies(async (path) => {
    const response = await fetchFromGateway(gateway + path, {
      headers: { Accept: "application/json" }, credentials: "omit", redirect: "error", cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    });
    if (!response.ok) throw new Error("The current privacy notice could not be checked");
    return response.json();
  });
  return resolveNotice(privacyNoticeVersion);
}
