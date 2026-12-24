import type { AtelierCreativeState } from "./atelier-creative-state.ts";

const form = /\b(wraparound|wrap[- ]?around|bypass|signet|classic band|closed band|open band|split band|tapered|asymmetri\w*|symmetri\w*|sculptural|geometric|organic|minimal(?:ist)?|undulating|sweeping|soft curves|bold expression|quiet elegance|natural forms|minimal geometry|rounded|angular|low profile|high profile|raised|layered|wave[- ]shaped|sculptural spikes|braided|twisted|continuous outline|flat face|slender shank|broad face|narrow tip|clockwise|counterclockwise|celestial)\b/gi;
const motif = /\b(koi fish|koi|betta fish|betta|goldfish|symbolic fish|fish|lotus|petals?|waves?|crescent moon|moon|leaves|leaf|shell|ribbon|flowers?|vine|dragon|snake|feather|eyes?)\b/gi;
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
  ["ca koi", "koi fish"], ["ca betta", "betta fish"], ["con ca", "fish"], ["nhan ca", "fish"], ["con rong", "dragon"], ["nhan rong", "dragon"],
  ["bong hoa", "flower"], ["quan quanh", "wraparound"], ["dang ho", "open band"],
  ["tach dai", "split band"], ["dang kin", "closed band"], ["bat doi xung", "asymmetrical"], ["doi xung", "symmetrical"],
  ["goc canh", "angular"], ["duong cong", "soft curves"], ["vuot thon", "tapered"],
  ["long vu", "feather"], ["hoa sen", "lotus"], ["trang luoi liem", "crescent moon"],
] as const;
const vietnamesePreferences = [
  ["vang hong", "rose gold"], ["vang trang", "white gold"], ["vang vang", "yellow gold"], ["bach kim", "platinum"], ["bang bac", "silver"],
  ["ngoc luc bao", "emerald"], ["kim cuong", "diamond"], ["van tay", "fingerprint"], ["song am", "soundwave"],
  ["danh bong", "polished"], ["xuoc mo", "brushed"], ["bua go", "hammered"], ["khac chu", "engraving"],
] as const;
const translated = (text: string, vocabulary: readonly (readonly [string, string])[]) =>
  vocabulary.filter(([term]) => new RegExp(`\\b${term}\\b`).test(fold(text))).map(([, value]) => value).join(" ");

export function isSafeShapeDirection(value: string) {
  const text = fold(value);
  return Boolean(text.trim()) &&
    !/\b(?:sterling|cz|cubic zirconia|metal|alloy|satin|enamel|resin|wood|bronze|brass|ceramic|carbon fiber|palladium|chrome|18k|14k|vang|bach kim|bang bac|vat lieu|da quy|da do|da xanh|da topaz|gia cong|do day|khac|noi dung|private|personal details)\b/.test(text) &&
    !/\b(?:polished|brushed|hammered|satin finish|matte finish|danh bong|xuoc mo|bua go|flush setting|bezel|nickname|email|phone number|ten cua|sinh nhat|ngay sinh)\b/.test(text) &&
    !/[@“”"]|https?:|\b\d{2,}\b|\b(?:gold|platinum|silver|titanium|copper|steel|diamond\w*|emerald\w*|sapphire\w*|rub(?:y|ies)|opal\w*|garnet\w*|topaz|aquamarine|onyx|peridot|moissanite\w*|gemstone\w*|stones?|pearls?|amethyst\w*|fingerprint|sound\s?wave|fp|sw|engrave\w*|inscri\w*|prongs?|drill\w*|settings?|seats?|initials?|names?|contact|birthday|address|cost|price|sku|carats?|mm|size|vnd|usd|vang hong|vang trang|vang vang|gan da|kham da|ngoc luc bao|kim cuong|kich thuoc|khac chu|van tay|song am|gia tien|so dien thoai)\b/.test(text);
}
/** Require shape evidence in addition to product identity; the same predicate guards server submission. */
export function isShapePrompt(value: string) {
  const text = fold(value);
  return value.trim().length >= 12 && value.length <= 1200 &&
    /\b(?:ring|band|shank|silhouette|contour|nhan)\b/.test(text) && isSafeShapeDirection(value) &&
    Boolean(list(text, form).length ||
      list(text, motif).some((word) => word !== "fish") ||
      /\b(?:outline|contour(?: detail)?|silhouette)\s*(?:of|:|from|inspired by)\s+\S|\b(?:shaped like|shaped as|in the form of|hinh dang|dang hinh|phac hoa|arc|uon)\b/.test(text) ||
      translated(value, vietnameseShape));
}
export type ShapeGuideProvider = { guide: typeof localGuide };
export const localShapeGuide: ShapeGuideProvider = { guide: localGuide };

/** Classify a local direction without authorizing a generation request. */
export function reviewPresetShapeDirection(value: string) {
  const text = fold(value);
  const outsidePreset = /\b(?:from scratch|completely different|unrelated|new design|replace (?:the|this) (?:ring|design)|thiet ke moi|tu dau)\b/.test(text) ||
    /\b(?:turn|convert|transform)\b.{0,45}\b(?:into|to)\b/.test(text);
  const stone = /\b(?:diamonds?|gemstones?|stones?|rub(?:y|ies)|sapphires?|emeralds?|moissanites?|pearls?|kim cuong|da quy|gan da|kham da)\b/.test(text);
  const engraving = /\b(?:fingerprint|sound\s?wave|engrav\w*|inscri\w*|van tay|song am|khac chu)\b/.test(text);
  const material = /\b(?:gold|silver|platinum|alloy|material|vang|bac|bach kim|chat lieu)\b/.test(text);
  const size = /\b(?:ring size|size\s*\d+|resize|diameter|circumference|kich co|co nhan|duong kinh|chu vi)\b/.test(text);
  const configuration = stone || engraving || material || size || !isSafeShapeDirection(value);
  const direction = outsidePreset ? [] : value.split(/[,;.!?\n]|\s+(?:and|va|và)\s+/i).map((part) => part.trim())
    .filter((part) => isSafeShapeDirection(part) &&
      /\b(?:silhouette|outline|contour|edges?|slim(?:mer)?|wider|narrower|soften|rounded|taper\w*|profile|duong vien|bo tron|thon gon)\b/.test(fold(part)));
  return { outsidePreset, stone, engraving, material, size, configuration, direction };
}

function explicitContours(notes: string) {
  return notes.split(/[.!?;\n]/).flatMap((sentence) => {
    const contour = /\b(?:shaped like|silhouette of|outline of)\s+(.+)$/i.exec(sentence)?.[1] ??
      /\bwith\s+(an?\s+.+?\s+(?:silhouette|outline|contour))\b/i.exec(sentence)?.[1];
    if (!contour) return [];
    const clauseStarts = Array.from(contour.matchAll(/\s+(?:in|with|and)\s+|,/gi), (separator) => separator.index);
    const detail = [contour.length, ...clauseStarts.reverse()].map((end) => contour.slice(0, end).trim()).find((part) =>
      part.length <= 180 && isSafeShapeDirection(part));
    return detail ? [detail] : [];
  });
}

function artisticDetails(notes: string) {
  return notes.split(/[.!?;\n,]/).flatMap((sentence) => {
    const source = sentence.trim();
    if (!source) return [];
    // Only take an explicitly described form clause, up to the first non-shape clause.
    const folded = fold(source);
    const detail = /\b(?:with|featuring|shaped like|that has|and|voi|co|them|va)\s+(.*)$/.exec(folded);
    const attachedToRing = detail && /\b(?:ring|band|shank|nhan|dai nhan)\b/.test(folded.slice(0, detail.index)) &&
      /^(?:with|featuring|shaped like|that has|voi|co)\b/.test(detail[0]);
    const start = detail ? detail.index + detail[0].length - detail[1].length : 0;
    const text = source.slice(start);
    const segments = [...fold(text).matchAll(/\s+(?:in|and|with|set with|made of|crafted in|bang|voi|gan|va)\s+/g)];
    const end = segments.find(({ index, 0: delimiter }, i) =>
      !isSafeShapeDirection(text.slice(index + delimiter.length, segments[i + 1]?.index)))?.index ?? text.length;
    const candidate = text.slice(0, end).trim();
    if (candidate.length < 5 || candidate.length > 140 || !isSafeShapeDirection(candidate) ||
        (!attachedToRing && !/\b(?:flowing|sweeping|raised|carved|curled|folded|notched|split|pierced|open|closed|layered|curved|twisted|sculpted|tapered|tail|fin|scales|petals?|edges?|duoi|vay|canh|noi|dang|khum|chon|kin|uong|uon|cong|lo|lop|vet|gap)\b/i.test(fold(candidate)))) return [];
    return [candidate];
  }).slice(-4);
}

function localGuide(creative: AtelierCreativeState, exploratory: boolean, refinement?: { base: string; from: number; direction?: string }) {
  const notes = creative.messages.map(({ text }) => text).join("\n");
  const answer = (key: "motif" | "style") => {
    const value = creative.preferences?.[key];
    return value?.status === "confirmed" ? value.value : undefined;
  };
  // Extract explicit shape phrases. Keep surrounding notes and other preferences in the local brief.
  const selectedDirection = refinement ? refinement.direction : answer("style") ?? answer("motif");
  const changeNotes = refinement ? creative.messages.slice(refinement.from).map(({ text }) => text).join("\n") : notes;
  const shapeContext = [changeNotes, selectedDirection, translated(changeNotes, vietnameseShape)].join(" ");
  const describedForm = list(shapeContext, form);
  if (describedForm.some((value) => value.startsWith("asymmetri")) && /\bbat doi xung\b/.test(fold(changeNotes))) {
    const index = describedForm.indexOf("symmetrical");
    if (index >= 0 && !/\bsymmetrical\b/i.test(changeNotes)) describedForm.splice(index, 1);
  }
  const foundMotifs = [...new Set(list(shapeContext, motif).filter((word) => !/^eyes?$/.test(word))
    .map((word) => word === "koi" || word === "betta" ? `${word} fish` : word))];
  const namedFish = foundMotifs.some((word) => /^(?:koi(?: fish)?|betta fish|goldfish|symbolic fish)$/.test(word));
  const motifs = namedFish ? foundMotifs.filter((word) => word !== "fish") : foundMotifs;
  const contours = [...new Set(explicitContours(changeNotes))].slice(-3);
  const details = artisticDetails(changeNotes);
  const references = [...new Map(creative.messages.flatMap(({ attachments }) =>
    (attachments ?? []).map((item) => [item.id, item] as const))).values()].slice(-3);
  const surfaceAreas = list(notes, area).filter((word) => word !== "band");
  const bodyFeatures = /\b(?:koi|fish)\b/i.test(shapeContext) && /\b(?:eyes?|mat ca)\b/i.test(fold(changeNotes)) ? "Preserve sculptural surfaces at the eyes." : "";
  const hasIdea = Boolean(changeNotes || references.length || exploratory || selectedDirection || refinement);
  const clearMotif = /\b(?:shaped like|silhouette of|outline of|dang hinh|co hinh dang)\b/i.test(fold(changeNotes)) && motifs.length > 0;
  const novelMotif = /\b(?:shaped like|silhouette of|outline of|dang hinh|co hinh dang)\s+\S+/i.test(fold(changeNotes)) && !clearMotif;
  const genericFish = motifs.length === 1 && motifs[0] === "fish" && !creative.preferences?.motif && !refinement;
  const answeredMotif = answer("motif");
  const customDirection = answeredMotif && !/^(?:koi(?: fish)?|betta(?: fish)?|goldfish|symbolic fish|fish)$/i.test(answeredMotif) &&
    isShapePrompt(`Ring silhouette: ${answeredMotif}`);
  const ready = !genericFish && Boolean(answer("style") || answeredMotif === "Reference outline" || customDirection || refinement?.direction ||
    describedForm.length || clearMotif || contours.length || details.length);
  const question = hasIdea && !ready ? !refinement && !genericFish && (exploratory || creative.preferences?.motif) ? "style" : "motif" : undefined;
  const chosenOutline = selectedDirection === "Reference outline" ? "the chosen outline from the visual reference"
    : selectedDirection && isSafeShapeDirection(selectedDirection) ? selectedDirection : "";
  const outline = describedForm.join(", ");
  const extraDirection = chosenOutline && chosenOutline.toLowerCase() !== outline ? `Selected direction: ${chosenOutline}.` : "";
  const directions = [
    outline && `Shape direction: ${outline}.`,
    extraDirection,
    ...contours.map((detail) => `Contour detail: ${detail}.`),
    ...details.filter((detail) => !contours.includes(detail)).map((detail) => `Contour detail: ${detail}.`),
    answeredMotif && answeredMotif !== "Reference outline" && answeredMotif !== selectedDirection && isSafeShapeDirection(answeredMotif) &&
      `Motif: ${answeredMotif}.`,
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
