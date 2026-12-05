export const BRAND = {
  name: "Memora",
  uppercaseName: "MEMORA",
  slug: "memora",
  projectName: "memora-web",
  urlScheme: "memora",
  designCodePrefix: "MEMORA",
} as const;

const LEGACY_BRAND_SLUG = "bioring";

type StorageReader = Pick<Storage, "getItem" | "setItem">;

export function storageKey(suffix: string): string {
  return `${BRAND.slug}.${suffix}`;
}

export function legacyStorageKey(suffix: string): string {
  return `${LEGACY_BRAND_SLUG}.${suffix}`;
}

export function readAndMigrateStorageValue(
  storage: StorageReader,
  currentKey: string,
  legacyKeys: readonly string[],
): string | null {
  const current = storage.getItem(currentKey);
  if (current !== null) return current;

  for (const legacyKey of legacyKeys) {
    const legacy = storage.getItem(legacyKey);
    if (legacy === null) continue;
    storage.setItem(currentKey, legacy);
    return legacy;
  }

  return null;
}
