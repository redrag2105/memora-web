import { presetStudioPath, presetStudioSignInLimit, presetStudioUrlLimit, safePresetProductDestination, safePresetStudioDestination } from "./preset-studio-handoff.ts";

const storageKey = "memora:pending-studio-handoff";
const lifetime = 30 * 60 * 1000;
const maxPending = 4;
type HandoffStorage = Pick<Storage, "getItem" | "setItem">;
type PendingHandoff = { reference: string; canonical: string; expires: number };

function pendingHandoffs(storage: HandoffStorage, now: number): PendingHandoff[] {
  const raw = storage.getItem(storageKey);
  if (!raw || raw.length > (presetStudioUrlLimit + 180) * maxPending) return [];
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return []; }
  const records: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
  return records.slice(0, maxPending).filter((record): record is PendingHandoff => {
    if (!record || typeof record !== "object") return false;
    const { reference, canonical, expires } = record as Partial<PendingHandoff>;
    return typeof reference === "string" && typeof canonical === "string" && canonical.length <= presetStudioUrlLimit &&
      typeof expires === "number" && Number.isSafeInteger(expires) && expires > now && expires <= now + lifetime;
  });
}

export function storePresetStudioSignIn(storage: HandoffStorage, destination: string, reference: string, now = Date.now()) {
  const studio = presetStudioPath.test(destination.split("?", 1)[0]);
  const canonical = studio ? safePresetStudioDestination(destination, { saved: true }) : safePresetProductDestination(destination);
  if (!canonical) return;
  if (canonical.length <= presetStudioSignInLimit) return canonical;
  const path = canonical.split("?", 1)[0];
  const short = studio ? safePresetStudioDestination(`${path}?preset=1&handoff=${reference}`, { reference: true })
    : safePresetProductDestination(`${path}?handoff=${reference}`, true);
  if (!short) return;
  try {
    const records = pendingHandoffs(storage, now).filter((record) => record.reference !== reference);
    storage.setItem(storageKey, JSON.stringify([{ reference, canonical, expires: now + lifetime }, ...records].slice(0, maxPending)));
    return short;
  } catch { return; }
}

export function readPresetStudioSignIn(storage: HandoffStorage, templateId: string, reference: string, now = Date.now(), productPath?: string) {
  try {
    const record = pendingHandoffs(storage, now).find((handoff) => handoff.reference === reference);
    if (!record) return;
    const canonical = productPath ? safePresetProductDestination(record.canonical) : safePresetStudioDestination(record.canonical, { saved: true });
    const path = canonical?.split("?", 1)[0] ?? "";
    if (productPath ? path === productPath : presetStudioPath.exec(path)?.[1].toLowerCase() === templateId.toLowerCase()) return canonical;
  } catch { return; }
}
