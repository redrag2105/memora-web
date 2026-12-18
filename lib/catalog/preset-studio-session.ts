import { presetStudioPath, presetStudioSignInLimit, safePresetProductDestination, safePresetStudioDestination } from "./preset-studio-handoff.ts";

const storageKey = "memora:pending-studio-handoff";
const lifetime = 30 * 60 * 1000;
type HandoffStorage = Pick<Storage, "getItem" | "setItem">;

export function storePresetStudioSignIn(storage: HandoffStorage, destination: string, reference: string, now = Date.now()) {
  const studio = presetStudioPath.test(destination.split("?", 1)[0]);
  const canonical = studio ? safePresetStudioDestination(destination) : safePresetProductDestination(destination);
  if (!canonical) return;
  if (canonical.length <= presetStudioSignInLimit) return canonical;
  const path = canonical.split("?", 1)[0];
  const short = studio ? safePresetStudioDestination(`${path}?preset=1&handoff=${reference}`, { reference: true })
    : safePresetProductDestination(`${path}?handoff=${reference}`, true);
  if (!short) return;
  try {
    storage.setItem(storageKey, JSON.stringify({ reference, canonical, expires: now + lifetime }));
    return short;
  } catch { return; }
}

export function readPresetStudioSignIn(storage: HandoffStorage, templateId: string, reference: string, now = Date.now(), productPath?: string) {
  try {
    const raw = storage.getItem(storageKey);
    if (!raw || raw.length > 5000) return;
    const record = JSON.parse(raw) as { reference?: unknown; canonical?: unknown; expires?: unknown } | null;
    if (record?.reference !== reference || typeof record.canonical !== "string" ||
        typeof record.expires !== "number" || record.expires <= now || record.expires > now + lifetime) return;
    const canonical = productPath ? safePresetProductDestination(record.canonical) : safePresetStudioDestination(record.canonical);
    const path = canonical?.split("?", 1)[0] ?? "";
    if (productPath ? path === productPath : presetStudioPath.exec(path)?.[1].toLowerCase() === templateId.toLowerCase()) return canonical;
  } catch { return; }
}
