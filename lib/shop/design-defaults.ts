import type { CustomMetalId } from "@/lib/showcase/custom-ring-config";

/** Map shop product slugs to default metal swatch in the studio */
export const PRODUCT_DEFAULT_METAL: Record<string, CustomMetalId> = {
  "heritage-band": "heritage-gold",
  "vow-couple": "rose-essence",
  "eternity-wave": "platinum-veil",
  "solitaire-memory": "heritage-gold",
  demo: "heritage-gold",
};

export function getDefaultMetalForProduct(productId: string): CustomMetalId {
  return PRODUCT_DEFAULT_METAL[productId] ?? "heritage-gold";
}
