import { studioDraftLifetime } from "./studio-draft.ts";

/** Compare domain data only. Keep array order unless a caller normalizes a set. */
export function designFingerprint(value: unknown): string {
  return JSON.stringify(value, (_, item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    return Object.fromEntries(Object.keys(item).sort().filter(key =>
      !["updatedAt", "createdAt", "savedAt", "configurationCursor", "reviewedId", "priceVersionId"].includes(key)
    ).map(key => [key, item[key]]));
  });
}

// Reuse the draft codecs, but isolate recovery from My Designs and its "latest" indexes.
// Session storage survives reload in this tab. A checkpoint change invalidates the old backup.
export function studioBackup(storage: Pick<Storage, "getItem" | "setItem" | "removeItem">, key: string, base: string | null) {
  const slot = "memora:recovery:v1:" + key;
  let version: number | null = null;
  if (base !== null) {
    try { version = JSON.parse(base)?.updatedAt; } catch { version = -1; }
    if (!Number.isSafeInteger(version)) version = -1;
  }
  return {
    getItem(name: string) {
      if (name !== key) return null;
      const raw = storage.getItem(slot);
      if (!raw) return null;
      try {
        const entry = JSON.parse(raw);
        if (entry?.version === version && typeof entry.value === "string") {
          const age = Date.now() - JSON.parse(entry.value).updatedAt;
          if (age >= 0 && age < studioDraftLifetime) return entry.value as string;
        }
      } catch { /* Ignore a malformed backup without losing the explicit draft. */ }
      storage.removeItem(slot);
      return null;
    },
    setItem(name: string, value: string) {
      if (name === key) storage.setItem(slot, JSON.stringify({ version, value }));
    },
    removeItem(name: string) {
      if (name === key) storage.removeItem(slot);
    },
  };
}
