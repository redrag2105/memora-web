import "server-only";

import { validatePresetStudioHandoff, type readPresetStudioHandoff } from "@/lib/catalog/preset-studio-handoff";
import { readPublicCertifiedStones } from "@/lib/catalog/public-certified-stones";
import type { StudioRing } from "@/lib/catalog/studio-retail";
import { readMemoraPublicApi } from "@/lib/memora-public-api";

export function resolvePresetStudio(
  input: NonNullable<ReturnType<typeof readPresetStudioHandoff>>, ring: StudioRing,
) {
  const pending = new Map<string, Promise<unknown>>();
  const read = (path: string) => {
    const existing = pending.get(path);
    if (existing) return existing;
    const request = readMemoraPublicApi(path);
    pending.set(path, request);
    return request;
  };
  let checks = 0;
  return validatePresetStudioHandoff(input, ring, async (variantId, stone) => {
    // Leave unusually large inventories to the existing exact-configuration estimate.
    if (checks++ >= 8) return "unknown";
    try {
      let offset = 0;
      let withheld = 0;
      for (let page = 0; page < 5; page++) {
        const result = await readPublicCertifiedStones({ templateId: ring.templateId, variantId, slotNumber: stone.slotNumber, offset }, read);
        if (!result) return "unavailable";
        withheld += result.withheld;
        const match = result.items.find(({ id }) => id === stone.certifiedGemstoneId);
        if (match) return match.optionId === stone.optionId && match.priceVersionId === stone.priceVersionId ? "current" : "unavailable";
        if (result.nextOffset === null) return withheld ? "unknown" : "unavailable";
        offset = result.nextOffset;
      }
    } catch { return "unknown"; }
    return "unknown";
  });
}
