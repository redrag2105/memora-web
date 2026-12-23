import type { StudioConfigurationSnapshot, StudioDraftRing, StudioDraftWorkspace } from "@/lib/catalog/studio-draft";
import { studioRingSchema, type StudioRing } from "@/lib/catalog/studio-retail";
import { loadSavedRings, verifySavedRingCertificates, type StudioSavedRing } from "./published-ring-picker";
import type { StudioOwner } from "./use-studio-owner";

type CatalogKey = Pick<StudioRing, "templateId" | "templateCode" | "chapter">;
export type StudioRingItem = { id: string; catalog?: CatalogKey; keepsakeDesignId?: string } & (
  { ring: StudioRing; restored?: StudioConfigurationSnapshot; freshness?: string; saved?: never } |
  { saved: StudioSavedRing; ring?: never; restored?: never; freshness?: never });

export function studioItemCatalog(item: StudioRingItem) {
  const catalog = item.ring ?? item.catalog;
  if (!catalog) return;
  const { templateId, templateCode, chapter } = catalog;
  return { templateId, templateCode, chapter };
}

export type StudioMutationSnapshot = {
  current: StudioDraftWorkspace;
  persist: (workspace?: StudioDraftWorkspace) => boolean;
};

export function changeStudioRing(checkpoint: StudioMutationSnapshot, id: string, change: (ring: StudioDraftRing) => StudioDraftRing) {
  checkpoint.current = { ...checkpoint.current, rings: checkpoint.current.rings.map((ring) => ring.id === id ? change(ring) : ring) };
  checkpoint.persist(checkpoint.current);
}

export function studioRingChecked(ring: StudioDraftRing, checkCart: boolean): StudioDraftRing {
  return ring.kind === "design" ? { ...ring, checkCart: checkCart || undefined } : ring;
}

export function studioRingSaved(ring: StudioDraftRing, draftId: string): StudioDraftRing {
  const { id, templateId, templateCode, chapter, keepsakeDesignId } = ring;
  return { kind: "cart", id, templateId, templateCode, chapter, draftId, keepsakeDesignId };
}

export async function restoreStudioWorkspace(record: StudioDraftWorkspace, owner: StudioOwner, signal: AbortSignal, initialRing?: StudioRing) {
  const saved = record.rings.some(({ kind }) => kind === "cart") ? loadSavedRings(signal, owner) : Promise.resolve([]);
  const freshness = crypto.randomUUID();
  const resolved = await Promise.all(record.rings.map(async (entry): Promise<StudioRingItem | undefined> => {
    const { id, templateId, chapter, keepsakeDesignId } = entry;
    if (entry.kind === "cart") {
      const match = (await saved).find(({ draftId, templateCode: code }) => draftId === entry.draftId &&
        (!entry.templateCode || code === entry.templateCode));
      return match ? { id, keepsakeDesignId, saved: await verifySavedRingCertificates(match, signal, owner) } : undefined;
    }
    const catalog = { templateId: entry.templateId, templateCode: entry.templateCode, chapter };
    if (initialRing && initialRing.templateId === templateId && initialRing.templateCode === entry.templateCode &&
        initialRing.chapter === chapter && initialRing.standardStones !== undefined) {
      return { id, keepsakeDesignId, ring: initialRing, restored: entry.configuration, freshness };
    }
    const response = await fetch(`/api/catalog/studio?ring=${templateId}&part=gemstones`, {
      cache: "no-store", credentials: "omit", redirect: "error", signal,
    });
    if (response.status === 404) {
      return { id, keepsakeDesignId, ring: { ...catalog, name: "Unavailable ring", variants: [], packages: [], certifiedSlots: [], standardStones: [] },
        restored: entry.configuration, freshness };
    }
    if (!response.ok) throw new Error("The current catalog could not be checked. Try resuming again.");
    const ring = studioRingSchema.parse(await response.json());
    if (ring.templateId !== catalog.templateId || ring.templateCode !== catalog.templateCode) throw new Error("This draft no longer matches the catalog.");
    return { id, keepsakeDesignId, ring: { ...ring, chapter }, restored: entry.configuration, freshness };
  }));
  const items = resolved.filter((item) => item !== undefined);
  if (!items.length) throw new Error("This draft is no longer available.");
  return { items, active: items.some(({ id }) => id === record.active) ? record.active : items[0].id,
    missingCartRing: items.length !== resolved.length };
}
