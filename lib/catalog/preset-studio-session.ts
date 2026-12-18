import { presetStudioPath, presetStudioSignInLimit, safePresetStudioDestination } from "./preset-studio-handoff.ts";

const storageKey = "memora:pending-studio-handoff";
const lifetime = 30 * 60 * 1000;
type HandoffStorage = Pick<Storage, "getItem" | "setItem">;

export function storePresetStudioSignIn(storage: HandoffStorage, destination: string, reference: string, now = Date.now()) {
  const canonical = safePresetStudioDestination(destination);
  if (!canonical) return;
  if (canonical.length <= presetStudioSignInLimit) return canonical;
  const path = canonical.split("?", 1)[0];
  const short = safePresetStudioDestination(`${path}?preset=1&handoff=${reference}`, { reference: true });
  if (!short) return;
  try {
    storage.setItem(storageKey, JSON.stringify({ reference, canonical, expires: now + lifetime }));
    return short;
  } catch { return; }
}

export function readPresetStudioSignIn(storage: HandoffStorage, templateId: string, reference: string, now = Date.now()) {
  try {
    const raw = storage.getItem(storageKey);
    if (!raw || raw.length > 5000) return;
    const record = JSON.parse(raw) as { reference?: unknown; canonical?: unknown; expires?: unknown } | null;
    if (record?.reference !== reference || typeof record.canonical !== "string" ||
        typeof record.expires !== "number" || record.expires <= now || record.expires > now + lifetime) return;
    const canonical = safePresetStudioDestination(record.canonical);
    const path = canonical?.split("?", 1)[0] ?? "";
    if (presetStudioPath.exec(path)?.[1].toLowerCase() === templateId.toLowerCase()) return canonical;
  } catch { return; }
}
