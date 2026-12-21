import type { AtelierCreativeState } from "./atelier-creative-state.ts";

const form = /\b(wraparound|wrap[- ]?around|bypass|signet|open band|split band|tapered|asymmetri\w*|sculptural|geometric|organic|minimal(?:ist)?|undulating|sweeping|soft curves|bold expression|quiet elegance|natural forms|minimal geometry|rounded|angular|low profile|high profile|raised|layered|wave[- ]shaped)\b/gi;
const motif = /\b(koi fish|koi|fish|lotus|petals?|waves?|crescent moon|moon|leaves|leaf|shell|ribbon|flowers?|vine|dragon|snake|feather|eyes?)\b/gi;
const metals = /\b(rose gold|yellow gold|white gold|platinum|silver|titanium)\b/gi;
const stones = /\b(emeralds?|sapphires?|rub(?:y|ies)|diamonds?|moissanites?|amethysts?|pearls?|opals?|garnets?)\b/gi;
const area = /\b(eye(?:s)?|shoulders?|crown|edge|tips?|band)\b/gi;
const size = /\b(?:ring )?size\s*\d+(?:[.,]\d+)?\b/gi;
const personalization = /\b(fingerprint|sound\s?wave|engraving|engrave|engraved|inscri(?:be|ption))\b/gi;
const list = (input: string, pattern: RegExp) => [...new Set((input.match(pattern) ?? []).map((word) => word.toLowerCase()))];
const humanize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** Generation text is reviewed locally. Private notes and reference bytes stay out of the fixture job. */
export function isShapePrompt(value: string) {
  return value.trim().length >= 12 && value.length <= 1200 && /\b(?:ring|band|shank|silhouette|contour)\b/i.test(value) &&
    !/[@"'“”‘’]|\b\d{2,}\b|\b(?:gold|platinum|silver|titanium|copper|steel|diamond\w*|emerald\w*|sapphire\w*|rub(?:y|ies)|opal\w*|garnet\w*|topaz|aquamarine|onyx|peridot|moissanite\w*|gemstone\w*|stones?|pearls?|amethyst\w*|fingerprint|sound\s?wave|fp|sw|engrave\w*|engraving\w*|inscri\w*|prongs?|drill\w*|settings?|seats?|initials?|names?|contact|birthday|address|cost|price|sku|carats?|mm|size|vnd|usd)\b/i.test(value);
}
export type ShapeGuideProvider = { guide: typeof localGuide };
export const localShapeGuide: ShapeGuideProvider = { guide: localGuide };

function localGuide(creative: AtelierCreativeState, exploratory: boolean, base?: string) {
  const notes = creative.messages.map(({ text }) => text).join("\n");
  const answer = (key: "motif" | "style") => {
    const value = creative.preferences?.[key];
    return value?.status === "confirmed" ? value.value : undefined;
  };
  // Default prompt extraction uses only known shape descriptors, never copies private note sentences.
  const describedForm = list([notes, answer("style"), answer("motif")].join(" "), form);
  const motifs = list([notes, answer("motif")].join(" "), motif).filter((word) => !/^eyes?$/.test(word));
  const references = [...new Map(creative.messages.flatMap(({ attachments }) =>
    (attachments ?? []).map((item) => [item.id, item] as const))).values()].slice(-3);
  const surfaceAreas = list(notes, area).filter((word) => word !== "band");
  const hasIdea = Boolean(creative.messages.length || exploratory || answer("motif") || answer("style") || base);
  const selectedDirection = answer("motif") ?? answer("style");
  const confirmedDirection = Boolean(selectedDirection);
  const ready = Boolean(describedForm.length || confirmedDirection || base);
  const question = hasIdea && !ready ? exploratory && !creative.preferences?.style ? "style" : "motif" : undefined;
  const outline = describedForm.join(", ") || (references.length ? "the chosen outline from the visual reference" : confirmedDirection ? "the chosen silhouette" : "");
  // Unknown typed artistic details can be added explicitly in the reviewed, editable prompt.
  const prompt = [
    "Create a continuous bare ring form.",
    outline && `Shape direction: ${outline}.`,
    motifs.length && `Motif: ${motifs.join(", ")}.`,
    surfaceAreas.length && `Define continuous sculptural surfaces at the ${surfaceAreas.join(", ")}.`,
    base && `Previous reviewed shape: ${base}`,
  ].filter(Boolean).join(" ").slice(0, 1200);
  const preference = (key: "material" | "stone" | "size" | "engraving", fallback: string) => {
    const chosen = creative.preferences?.[key];
    return chosen?.status === "confirmed" ? chosen.value : fallback;
  };
  return {
    name: motifs.length ? `${humanize(motifs[0])} ring` : references.length ? "Reference-led ring" : "Original ring",
    ready, hasIdea, question, prompt, references,
    preferences: {
      material: preference("material", list(notes, metals).map(humanize).join(" / ")),
      stone: preference("stone", list(notes, stones).map(humanize).join(" / ")),
      size: preference("size", list(notes, size).map(humanize).join(" / ")),
      engraving: preference("engraving", list(notes, personalization).length ? "Personalization mentioned" : ""),
      placement: surfaceAreas.join(", "),
    },
  } as const;
}
