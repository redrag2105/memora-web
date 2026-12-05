import type { PrototypeSavedCartItem } from "./cart";
import { validDesignBenefits } from "./ring-benefit-options.ts";
import { isCertifiedStoneId, isKnownCertifiedStone } from "./certified-gemstones.ts";

/** Uses the same portable item format for Studio saves and cart selections. */
export function buildCartSyncToken(
  items: readonly PrototypeSavedCartItem[],
): string {
  if (!items.length) throw new Error("Select at least one ring to sync.");
  const bytes = new TextEncoder().encode(JSON.stringify(items));
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export function cartSyncQrValue(token: string, origin?: string): string {
  const value = origin
    ? `${origin}/cart#sync=${encodeURIComponent(token)}`
    : `memora://cart/sync/${encodeURIComponent(token)}`;
  // QR byte capacity at error correction M is 2331. Leave space for framing.
  if (new TextEncoder().encode(value).length > 2300) {
    throw new Error(
      "These items exceed one QR's capacity. Select fewer items and try again.",
    );
  }
  return value;
}

export function parseCartSyncToken(token: string): PrototypeSavedCartItem[] {
  try {
    if (token.length > 2300) throw new Error();
    const binary = atob(token.replaceAll("-", "+").replaceAll("_", "/"));
    const json = new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(binary, (character) => character.charCodeAt(0)),
    );
    const items: PrototypeSavedCartItem[] = JSON.parse(json);
    if (!Array.isArray(items) || !items.length || items.length > 50)
      throw new Error();
    const ids = new Set<string>();
    for (const item of items) {
      if (
        !item ||
        [item.id, item.selectionId, item.ringItemId, item.productId].some(
          (field) => typeof field !== "string" || !field || field.length > 256,
        ) ||
        ids.has(item.id)
      )
        throw new Error();
      ids.add(item.id);
      const design = item.design;
      if (
        !design ||
        design.productId !== item.productId ||
        typeof design.metal !== "string" ||
        typeof design.gemstone !== "string" ||
        (isCertifiedStoneId(design.gemstone) && !isKnownCertifiedStone(design.gemstone)) ||
        !["5", "6", "7", "8", "9", "10", "11", "12"].includes(design.size) ||
        !["none", "fingerprint", "soundwave"].includes(design.package ?? "") ||
        !validDesignBenefits(design) ||
        !["inner", "outer"].includes(design.placement) ||
        !design.transform ||
        ![
          design.transform.orbit,
          design.transform.scale,
          design.transform.rotate,
        ].every(Number.isFinite) ||
        design.transform.scale <= 0 ||
        !Number.isFinite(Date.parse(item.addedAt))
      )
        throw new Error();
    }
    return items;
  } catch {
    throw new Error(
      "This cart QR is invalid or incomplete. Generate a new QR on the original device.",
    );
  }
}
