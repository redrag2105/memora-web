import {
  defaultRingDesign,
  isDesignComplete,
  type RingDesign,
} from "@/components/shop-3d/ring-studio-config";
import {
  BRAND,
  legacyStorageKey,
  readAndMigrateStorageValue,
  storageKey as brandStorageKey,
} from "@/lib/brand";
import { validDesignBenefits, withRingPackage } from "./ring-benefit-options";

export type SourcePlan = "shared" | "separate";

export type DraftRingItem = {
  id: string;
  name: string;
  design: RingDesign;
};

export type PrototypeDesignDraft = {
  id: string;
  version: 2;
  items: DraftRingItem[];
  sourcePlan: SourcePlan | null;
  cartEntries?: { id: string; addedAt: string }[];
  updatedAt: string;
};

export type DraftValidation = {
  valid: boolean;
  issues: string[];
};

export const PROTOTYPE_DRAFT_STORAGE_PREFIX =
  brandStorageKey("prototype.draft");
const PROTOTYPE_ACTIVE_DRAFT_PREFIX = brandStorageKey("prototype.active-draft");
const PROTOTYPE_ORDER_SELECTION_PREFIX = brandStorageKey(
  "prototype.order-selection",
);
const LEGACY_DRAFT_STORAGE_PREFIX = legacyStorageKey("prototype.draft");
const LEGACY_ACTIVE_DRAFT_PREFIX = legacyStorageKey("prototype.active-draft");
const LEGACY_ORDER_SELECTION_PREFIX = legacyStorageKey(
  "prototype.order-selection",
);

function nowIso(): string {
  return new Date().toISOString();
}

export function createPrototypeDraft(
  productId: string,
  initialDesign?: RingDesign,
  productName = "Ring 1",
): PrototypeDesignDraft {
  return {
    id: `draft-${productId}`,
    version: 2,
    items: [
      {
        id: "ring-1",
        name: productName,
        design: initialDesign ?? defaultRingDesign(productId),
      },
    ],
    sourcePlan: null,
    updatedAt: nowIso(),
  };
}

export function addProductRing(
  draft: PrototypeDesignDraft,
  design: RingDesign,
  productName: string,
): PrototypeDesignDraft {
  if (draft.items.length >= 2) return draft;
  const nextDesign = {
    ...withRingPackage(design, null),
    transform: { ...design.transform },
  } satisfies RingDesign;

  return {
    ...draft,
    items: [
      ...draft.items,
      { id: "ring-2", name: productName, design: nextDesign },
    ],
    sourcePlan: null,
    updatedAt: nowIso(),
  };
}

export function removeSecondRing(
  draft: PrototypeDesignDraft,
): PrototypeDesignDraft {
  if (draft.items.length < 2) return draft;
  return {
    ...draft,
    items: draft.items.slice(0, 1),
    sourcePlan: null,
    updatedAt: nowIso(),
  };
}

export function validatePrototypeDraft(
  draft: PrototypeDesignDraft,
): DraftValidation {
  const issues: string[] = [];
  if (draft.items.length < 1 || draft.items.length > 2) {
    issues.push("A Studio selection must contain one or two Ring Items.");
  }

  draft.items.forEach((item, index) => {
    if (!isDesignComplete(item.design)) {
      issues.push(`Ring ${index + 1} needs one personalization package.`);
    }
    if (!validDesignBenefits(item.design)) issues.push(`Check the care and Memory options for Ring ${index + 1}.`);
  });

  return { valid: issues.length === 0, issues };
}

export function touchDraft(draft: PrototypeDesignDraft): PrototypeDesignDraft {
  return { ...draft, updatedAt: nowIso() };
}

function draftStorageKey(draftId: string): string {
  return `${PROTOTYPE_DRAFT_STORAGE_PREFIX}.${draftId}`;
}

function legacyDraftStorageKey(draftId: string): string {
  return `${LEGACY_DRAFT_STORAGE_PREFIX}.${draftId}`;
}

function activeDraftKey(productId: string): string {
  return `${PROTOTYPE_ACTIVE_DRAFT_PREFIX}.${productId}`;
}

function legacyActiveDraftKey(productId: string): string {
  return `${LEGACY_ACTIVE_DRAFT_PREFIX}.${productId}`;
}

function migrateDraft(raw: string): PrototypeDesignDraft | null {
  const parsed = JSON.parse(raw) as PrototypeDesignDraft & { version?: number };
  if (
    !Array.isArray(parsed.items) ||
    parsed.items.length < 1 ||
    parsed.items.length > 2 ||
    !parsed.items.every((item) => item?.design?.productId)
  ) {
    return null;
  }

  return {
    ...parsed,
    version: 2,
    items: parsed.items.map((item, index) => ({
      ...item,
      name: item.name || `Ring ${index + 1}`,
    })),
  };
}

export function loadPrototypeDraftById(
  draftId: string,
): PrototypeDesignDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = readAndMigrateStorageValue(
      window.localStorage,
      draftStorageKey(draftId),
      [legacyDraftStorageKey(draftId)],
    );
    if (!raw) return null;
    return migrateDraft(raw);
  } catch {
    return null;
  }
}

export function loadPrototypeDraft(
  productId: string,
): PrototypeDesignDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const activeDraftId = readAndMigrateStorageValue(
      window.localStorage,
      activeDraftKey(productId),
      [legacyActiveDraftKey(productId)],
    );
    if (activeDraftId) {
      const active = loadPrototypeDraftById(activeDraftId);
      if (active) return active;
    }

    const deterministic = loadPrototypeDraftById(`draft-${productId}`);
    if (deterministic) return deterministic;

    // Migrate the original product-keyed v1 prototype in place.
    const legacyRaw = readAndMigrateStorageValue(
      window.localStorage,
      `${PROTOTYPE_DRAFT_STORAGE_PREFIX}.${productId}`,
      [`${LEGACY_DRAFT_STORAGE_PREFIX}.${productId}`],
    );
    if (!legacyRaw) return null;
    const migrated = migrateDraft(legacyRaw);
    if (!migrated) return null;
    savePrototypeDraft(migrated);
    return migrated;
  } catch {
    return null;
  }
}

export function loadPrototypeDraftForOrder(
  orderId: string,
): PrototypeDesignDraft | null {
  if (typeof window !== "undefined") {
    try {
      const snapshot = readAndMigrateStorageValue(
        window.localStorage,
        `${PROTOTYPE_ORDER_SELECTION_PREFIX}.${orderId}`,
        [`${LEGACY_ORDER_SELECTION_PREFIX}.${orderId}`],
      );
      if (snapshot) return migrateDraft(snapshot);
    } catch {
      // Fall through to the legacy product-based Order lookup.
    }
  }
  const draftId = orderId.replace(/^order-/, "draft-");
  return loadPrototypeDraftById(draftId);
}

export function savePrototypeOrderSelection(
  orderId: string,
  selection: PrototypeDesignDraft,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${PROTOTYPE_ORDER_SELECTION_PREFIX}.${orderId}`,
      JSON.stringify(selection),
    );
  } catch {
    // Keep the current in-memory flow usable if storage is unavailable.
  }
}

export function clearPrototypeDraft(draft: PrototypeDesignDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(draftStorageKey(draft.id));
    window.localStorage.removeItem(legacyDraftStorageKey(draft.id));
    new Set(draft.items.map((item) => item.design.productId)).forEach(
      (productId) => {
        const key = activeDraftKey(productId);
        if (window.localStorage.getItem(key) === draft.id) {
          window.localStorage.removeItem(key);
        }
        const legacyKey = legacyActiveDraftKey(productId);
        if (window.localStorage.getItem(legacyKey) === draft.id) {
          window.localStorage.removeItem(legacyKey);
        }
      },
    );
  } catch {
    // Starting another design still works in memory.
  }
}

export function savePrototypeDraft(draft: PrototypeDesignDraft): void {
  if (typeof window === "undefined") return;
  try {
    const productId = draft.items[0]?.design.productId;
    if (!productId) return;
    window.localStorage.setItem(
      draftStorageKey(draft.id),
      JSON.stringify(draft),
    );
    window.localStorage.setItem(activeDraftKey(productId), draft.id);
  } catch {
    // The in-memory prototype remains usable in private/quota-limited modes.
  }
}

function shortHash(value: string): string {
  let hash = 5381;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33) ^ value.charCodeAt(index);
  }
  return (hash >>> 0).toString(36).toUpperCase().padStart(7, "0").slice(-7);
}

export function buildPrototypeDesignCode(draft: PrototypeDesignDraft): string {
  const portable = {
    items: draft.items.map((item) => ({
      productId: item.design.productId,
      metal: item.design.metal,
      gemstone: item.design.gemstone,
      size: item.design.size,
      package: item.design.package,
    })),
  };
  return `${BRAND.designCodePrefix}-${shortHash(JSON.stringify(portable))}`;
}
