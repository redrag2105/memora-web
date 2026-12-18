export const lunarCampaign = {
  id: "lunar-new-year-2027",
  name: "Lunar New Year 2027",
  editionLabel: "MEMORA · LUNAR 2027",
  headline: "A New Year, A New Memory",
  celebration: "Celebrate Tết with MEMORA",
  supporting: "A little gift for every meaningful beginning",
  proposedRate: 5,
} as const;

export type LunarWindow = { startsAt: number; endsAt: number };
export type LunarPresentation = "editorial" | "preview";

export function lunarPreviewPrice(mode: LunarPresentation | null, original: number | undefined) {
  if (mode !== "preview" || original === undefined || !Number.isSafeInteger(original) || original <= 0) return;
  const savings = Math.round(original * (lunarCampaign.proposedRate / 100));
  if (!savings) return;
  return { original, savings, total: original - savings };
}

function businessInstant(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$/.test(value)) return NaN;
  const time = Date.parse(value);
  // Date.parse normalizes impossible dates such as February 30. Reject those inputs.
  return Number.isFinite(time) && new Date(time + 7 * 3_600_000).toISOString().slice(0, 19) === value.slice(0, 19) ? time : NaN;
}

export function lunarWindow(start: string | undefined, end: string | undefined): LunarWindow | null {
  const startsAt = businessInstant(start);
  const endsAt = businessInstant(end);
  return startsAt < endsAt ? { startsAt, endsAt } : null;
}

export function lunarPresentation(window: LunarWindow | null, time: number, preview: boolean): LunarPresentation | null {
  if (preview) return "preview";
  return window && time >= window.startsAt && time < window.endsAt ? "editorial" : null;
}

const marqueeLandingPaths = new Set(["/", "/about", "/collection"]);
const collectionRedirects = new Set(["/collection/catalog", "/collection/guest-cart"]);

export function showsLunarMarquee(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return marqueeLandingPaths.has(path) || (!collectionRedirects.has(path) && /^\/collection\/[^/]+(?:\/[^/]+)?$/.test(path));
}
