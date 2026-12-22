import type { AtelierCreativeState } from "./atelier-creative-state.ts";

const form = /\b(wraparound|wrap[- ]?around|bypass|signet|classic band|closed band|open band|split band|tapered|asymmetri\w*|symmetri\w*|sculptural|geometric|organic|minimal(?:ist)?|undulating|sweeping|soft curves|bold expression|quiet elegance|natural forms|minimal geometry|rounded|angular|low profile|high profile|raised|layered|wave[- ]shaped|sculptural spikes|braided|twisted|continuous outline|flat face|slender shank|broad face|narrow tip|clockwise|counterclockwise|celestial)\b/gi;
const motif = /\b(koi fish|koi|betta fish|goldfish|symbolic fish|fish|lotus|petals?|waves?|crescent moon|moon|leaves|leaf|shell|ribbon|flowers?|vine|dragon|snake|feather|eyes?)\b/gi;
const metals = /\b(rose gold|yellow gold|white gold|platinum|silver|titanium)\b/gi;
const stones = /\b(emeralds?|sapphires?|rub(?:y|ies)|diamonds?|moissanites?|amethysts?|pearls?|opals?|garnets?)\b/gi;
const area = /\b(eye(?:s)?|shoulders?|crown|edge|tips?|band)\b/gi;
const size = /\b(?:ring )?size\s*\d+(?:[.,]\d+)?\b/gi;
const personalization = /\b(fingerprint|sound\s?wave|engraving|engrave|engraved|inscri(?:be|ption))\b/gi;
const finish = /\b(polished|brushed|hammered|satin finish|matte finish)\b/gi;
const stoneCut = /\b(?:round|oval|square|princess|cushion|pear)\s+(?:cut|diamond|gemstone|sapphire|ruby|emerald)\b/gi;
const stoneSetting = /\b(?:four[- ]prong|prong setting|flush setting|bezel setting|rim setting)\b/gi;
const stoneDimension = /\b\d+(?:[.,]\d+)?\s*(?:mm|carats?)\b/gi;
const list = (input: string, pattern: RegExp) => [...new Set((input.match(pattern) ?? []).map((word) => word.toLowerCase()))];
const humanize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const fold = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
const vietnameseShape = [
  ["ca koi", "koi fish"], ["con ca", "fish"], ["quan quanh", "wraparound"], ["dang ho", "open band"],
  ["tach dai", "split band"], ["dang kin", "closed band"], ["bat doi xung", "asymmetrical"], ["doi xung", "symmetrical"],
  ["goc canh", "angular"], ["duong cong", "soft curves"], ["vuot thon", "tapered"],
  ["long vu", "feather"], ["hoa sen", "lotus"], ["trang luoi liem", "crescent moon"],
] as const;
const vietnamesePreferences = [
  ["vang hong", "rose gold"], ["vang trang", "white gold"], ["vang vang", "yellow gold"],
  ["ngoc luc bao", "emerald"], ["kim cuong", "diamond"], ["van tay", "fingerprint"], ["song am", "soundwave"],
  ["danh bong", "polished"], ["xuoc mo", "brushed"], ["bua go", "hammered"], ["khac chu", "engraving"],
] as const;
const translated = (text: string, vocabulary: readonly (readonly [string, string])[]) =>
  vocabulary.filter(([term]) => new RegExp(`\\b${term}\\b`).test(fold(text))).map(([, value]) => value).join(" ");

/** Generation text is reviewed locally. Private notes and reference bytes stay out of the fixture job. */
export function isShapePrompt(value: string) {
  const text = fold(value);
  return value.trim().length >= 12 && value.length <= 1200 && /\b(?:ring|band|shank|silhouette|contour|nhan)\b/.test(text) &&
    !/\b(?:polished|brushed|hammered|satin finish|matte finish|danh bong|xuoc mo|bua go|flush setting|bezel)\b/.test(text) &&
    !/[@“”"]|https?:|\b\d{2,}\b|\b(?:gold|platinum|silver|titanium|copper|steel|diamond\w*|emerald\w*|sapphire\w*|rub(?:y|ies)|opal\w*|garnet\w*|topaz|aquamarine|onyx|peridot|moissanite\w*|gemstone\w*|stones?|pearls?|amethyst\w*|fingerprint|sound\s?wave|fp|sw|engrave\w*|inscri\w*|prongs?|drill\w*|settings?|seats?|initials?|names?|contact|birthday|address|cost|price|sku|carats?|mm|size|vnd|usd|vang hong|vang trang|vang vang|gan da|kham da|ngoc luc bao|kim cuong|kich thuoc|khac chu|van tay|song am|gia tien|so dien thoai)\b/.test(text);
}
export type ShapeGuideProvider = { guide: typeof localGuide };
export const localShapeGuide: ShapeGuideProvider = { guide: localGuide };

function explicitContours(notes: string) {
  return notes.split(/[.!?;\n]/).flatMap((sentence) => {
    const contour = /\b(?:shaped like|silhouette of|outline of)\s+(.+)$/i.exec(sentence)?.[1] ??
      /\bwith\s+(an?\s+.+?\s+(?:silhouette|outline|contour))\b/i.exec(sentence)?.[1];
    if (!contour) return [];
    const clauseStarts = Array.from(contour.matchAll(/\s+(?:in|with|and)\s+|,/gi), (separator) => separator.index);
    const detail = [contour.length, ...clauseStarts.reverse()].map((end) => contour.slice(0, end).trim()).find((part) =>
      part.length <= 180 && !/\bprivate\b/i.test(part) && isShapePrompt(`Ring contour: ${part}`));
    return detail ? [detail] : [];
  });
}

function localGuide(creative: AtelierCreativeState, exploratory: boolean, refinement?: { base: string; from: number; direction?: string }) {
  const notes = creative.messages.map(({ text }) => text).join("\n");
  const answer = (key: "motif" | "style") => {
    const value = creative.preferences?.[key];
    return value?.status === "confirmed" ? value.value : undefined;
  };
  // Extract explicit shape phrases. Keep surrounding notes and other preferences in the local brief.
  const selectedDirection = refinement ? refinement.direction : answer("motif") ?? answer("style");
  const changeNotes = refinement ? creative.messages.slice(refinement.from).map(({ text }) => text).join("\n") : notes;
  const shapeContext = [changeNotes, selectedDirection, translated(changeNotes, vietnameseShape)].join(" ");
  const describedForm = list(shapeContext, form);
  if (describedForm.some((value) => value.startsWith("asymmetri")) && /\bbat doi xung\b/.test(fold(changeNotes))) {
    const index = describedForm.indexOf("symmetrical");
    if (index >= 0 && !/\bsymmetrical\b/i.test(changeNotes)) describedForm.splice(index, 1);
  }
  const foundMotifs = [...new Set(list(shapeContext, motif).filter((word) => !/^eyes?$/.test(word))
    .map((word) => word === "koi" ? "koi fish" : word))];
  const namedFish = foundMotifs.some((word) => /^(?:koi(?: fish)?|betta fish|goldfish|symbolic fish)$/.test(word));
  const motifs = namedFish ? foundMotifs.filter((word) => word !== "fish") : foundMotifs;
  const contours = [...new Set(explicitContours(changeNotes))].slice(-3);
  const references = [...new Map(creative.messages.flatMap(({ attachments }) =>
    (attachments ?? []).map((item) => [item.id, item] as const))).values()].slice(-3);
  const surfaceAreas = list(notes, area).filter((word) => word !== "band");
  const bodyFeatures = /\b(?:koi|fish)\b/i.test(shapeContext) && /\b(?:eyes?|mat ca)\b/i.test(fold(changeNotes)) ? "Preserve sculptural surfaces at the eyes." : "";
  const hasIdea = Boolean(changeNotes || references.length || exploratory || selectedDirection || refinement);
  const clearMotif = /\b(?:shaped like|silhouette of|outline of|dang hinh|co hinh dang)\b/i.test(fold(changeNotes)) && motifs.length > 0;
  const novelMotif = /\b(?:shaped like|silhouette of|outline of|dang hinh|co hinh dang)\s+\S+/i.test(fold(changeNotes)) && !clearMotif;
  const genericFish = motifs.length === 1 && motifs[0] === "fish" && !creative.preferences?.motif && !refinement;
  const ready = !genericFish && Boolean(selectedDirection || describedForm.length || clearMotif || contours.length);
  const question = hasIdea && !ready ? !refinement && exploratory && !creative.preferences?.style ? "style" : "motif" : undefined;
  const chosenOutline = selectedDirection === "Reference outline" ? "the chosen outline from the visual reference"
    : selectedDirection && isShapePrompt(`Ring direction: ${selectedDirection}`) ? selectedDirection : "";
  const outline = describedForm.join(", ");
  const extraDirection = chosenOutline && chosenOutline.toLowerCase() !== outline ? `Selected direction: ${chosenOutline}.` : "";
  const directions = [
    outline && `Shape direction: ${outline}.`,
    extraDirection,
    ...contours.map((detail) => `Contour detail: ${detail}.`),
    motifs.length && `Motif: ${motifs.join(", ")}.`,
    bodyFeatures,
  ].filter(Boolean).join(" ");
  const prompt = [refinement ? "Create a new ring body using this refined direction." : "Create a bare ring body.", directions,
    refinement && `Previous reviewed shape: ${refinement.base}`,
  ].filter(Boolean).join(" ").slice(0, 1200);
  const preference = (key: "material" | "stone" | "size" | "engraving", fallback: string) => {
    const chosen = creative.preferences?.[key];
    return chosen?.status === "confirmed" ? chosen.value : fallback;
  };
  const preferenceText = `${notes}\n${translated(notes, vietnamesePreferences)}`;
  return {
    name: motifs.length ? `${humanize(motifs[0])} ring` : references.length ? "Reference-led ring" : "Original ring",
    ready, hasIdea, question, prompt, references, novelMotif, motifs, describedForm,
    motifUndecided: creative.preferences?.motif?.status === "undecided",
    privateNote: refinement ? changeNotes : creative.messages.at(-1)?.text,
    privateDirection: selectedDirection,
    preferences: {
      material: preference("material", list(preferenceText, metals).map(humanize).join(" / ")),
      stone: preference("stone", list(preferenceText, stones).map(humanize).join(" / ")),
      size: preference("size", list(notes, size).map(humanize).join(" / ")),
      engraving: preference("engraving", list(preferenceText, personalization).length ? "Personalization mentioned" : ""),
      finish: list(preferenceText, finish).map(humanize).join(" / "),
      cut: list(preferenceText, stoneCut).map((value) => humanize(value.split(" ")[0])).join(" / "),
      setting: list(preferenceText, stoneSetting).map(humanize).join(" / "),
      stoneDimensions: list(preferenceText, /\b(?:\d+(?:[.,]\d+)?\s*(?:mm|carats?))(?=\s+(?:stone|gem|diamond|sapphire|ruby|emerald))/gi).join(" / ") ||
        (/\b(?:gemstones?|diamonds?|rub(?:y|ies)|sapphires?|emeralds?)\b/i.test(preferenceText) ? list(preferenceText, stoneDimension).join(" / ") : ""),
      placement: surfaceAreas.join(", "),
    },
  } as const;
}
