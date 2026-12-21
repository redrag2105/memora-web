import type { AtelierCreativeState, AtelierPreferenceKey, AtelierTopic } from "./atelier-creative-state.ts";

export type AtelierOrigin = "PRESET_REFINEMENT" | "CREATE_FROM_SCRATCH";
export type AtelierBriefStep = "Idea" | "Direction" | "Details" | "Brief";
type Question = { label: string; ask: string; options: readonly string[]; words: RegExp };

export const atelierQuestions: Record<AtelierPreferenceKey, Question> = {
  motif: { label: "Motif or silhouette", ask: "What should give the ring its shape?", options: ["Soft curves", "Sculptural signet", "A geometric motif"],
    words: /\b(motif|moon|petals?|leaf|leaves|shell|initial|waves?|curves?|signet|geometric|oval|flowers?|canh hoa|mat trang|duong cong|hinh hoc)\b/iu },
  style: { label: "Style", ask: "How should the ring feel when you wear it?", options: ["Quiet and minimal", "Sculptural", "Vintage-inspired"],
    words: /\b(minimal|minimalist|sculptural|vintage|bold|delicate|organic|classic|modern|toi gian|co dien|hien dai)\b/iu },
  material: { label: "Metal preference", ask: "Is there a metal or tone you are drawn to?", options: ["Yellow gold", "White gold", "Rose gold", "Platinum"],
    words: /\b(gold|platinum|silver|titanium|18k|14k|vang|bac|bach kim)\b/iu },
  stone: { label: "Gemstone direction", ask: "How would you like gemstones to feature?", options: ["No stone", "One focal stone", "Several accents"],
    words: /\b(diamond|sapphire|ruby|emerald|pearl|gemstone|stone|stones|moissanite|kim cuong|da quy|khong da)\b/iu },
  size: { label: "Size preference", ask: "Do you know your MEMORA ring size?", options: ["Measure later"],
    words: /\b(size|co|kich thuoc)\s*(?:\p{L}+\s*)?\d{1,2}\b|\bmeasure later\b/iu },
  engraving: { label: "Personalization", ask: "Would you like a personal detail on the ring?", options: ["Text engraving", "A memory detail", "No personalization"],
    words: /\b(engraving|engrave|fingerprint|soundwave|inscription|inscribe|khac|van tay|song am)\b/iu },
  memory: { label: "Personal meaning", ask: "Is there a person, memory or occasion it should hold?", options: ["An anniversary", "A gift", "A personal milestone"],
    words: /\b(anniversary|wedding|birthday|gift|milestone|memories|memory|mother|meaning|occasion|ky niem|sinh nhat|qua tang)\b/iu },
  finish: { label: "Finish", ask: "What kind of finish do you prefer?", options: ["Polished", "Brushed", "Mixed finish"],
    words: /\b(polished|brushed|matte|finish|danh bong|phay xuoc)\b/iu },
};

const originalQuestions: AtelierPreferenceKey[] = ["motif", "style", "material", "stone", "memory", "engraving", "size"];
const presetTopics: Partial<Record<AtelierTopic, AtelierPreferenceKey>> = { shape: "motif", motif: "motif", style: "style", stone: "stone",
  size: "size", engraving: "engraving", material: "material", memory: "memory" };

function normalized(value: string) {
  return value.normalize("NFD").replace(/\p{Mark}/gu, "").replace(/đ/giu, "d");
}

export function readAtelierGuidance(state: AtelierCreativeState, origin: AtelierOrigin, known: readonly AtelierPreferenceKey[] = []) {
  const latest = state.messages.at(-1);
  const covered = preferenceKeys.filter((key) => state.preferences?.[key] || known.includes(key) || preferenceNote(state, key));
  const related = latest?.topic ? presetTopics[latest.topic] : undefined;
  const outsidePreset = origin === "PRESET_REFINEMENT" ? state.messages.filter(({ id, text }) =>
    !state.retainedPreset?.includes(id) &&
    /\b(from scratch|entirely new|different ring|unrelated design|replace (?:the |this )?(?:ring|silhouette|band)|pendant|earrings|bracelet|thiet ke moi|doi dang nhan)\b/iu.test(normalized(text))) : [];
  const remaining = (origin === "CREATE_FROM_SCRATCH" ? originalQuestions : related ? [related] : [])
    .filter((key) => !covered.includes(key) && !state.preferences?.[key]);
  const step: AtelierBriefStep = !latest ? "Idea" : remaining.some((key) => key === "motif" || key === "style") ? "Direction"
    : remaining.length ? "Details" : "Brief";
  return { step, question: latest && !outsidePreset.length ? remaining[0] : undefined, remaining,
    breaksPreset: outsidePreset.length > 0, outsidePreset, covered };
}

export const preferenceKeys = Object.keys(atelierQuestions) as AtelierPreferenceKey[];

export function readOriginalDirection(state: AtelierCreativeState, known: readonly AtelierPreferenceKey[], exploratory: boolean) {
  const context = readAtelierGuidance(state, "CREATE_FROM_SCRATCH", known);
  const choices = state.messages.flatMap(({ text }) => normalized(text).toLowerCase()
    .match(/\b(?:white gold|yellow gold|rose gold|platinum|silver)\b/g) ?? []);
  const metalConflict = !state.preferences?.material && new Set(choices).size > 1;
  const hasReference = state.messages.some(({ attachments }) => attachments?.length);
  const hasIntent = Boolean(state.messages.some(({ text }) => text.trim()) || hasReference ||
    Object.values(state.preferences ?? {}).some((answer) => answer?.status === "confirmed") || known.length);
  const direction = hasReference || (["style", "motif"] as const).some((key) => {
    const explicit = state.preferences?.[key];
    return explicit ? explicit.status === "confirmed" : known.includes(key) || Boolean(preferenceNote(state, key));
  });
  const question = metalConflict ? "material" : exploratory && !context.covered.includes("style") ? "style"
    : state.messages.length || exploratory ? context.remaining.find((key) => key === "style" || key === "motif")
      ?? context.remaining.find((key) => key === "material" || key === "stone") : undefined;
  const prompt = question === "motif" && hasReference ? "What should we take from your reference?"
    : question === "motif" && context.covered.includes("memory") ? "What part of the memory should shape the ring?" : undefined;
  return { question, prompt, metalConflict, ready: hasIntent && direction && !metalConflict, hasIntent,
    defaults: context.remaining.filter((key) => key === "material" || key === "stone") };
}

export function preferenceNote(state: AtelierCreativeState, key: AtelierPreferenceKey) {
  return state.messages.slice().reverse().flatMap(({ text }) => text.split(/(?<=[.!?])\s+|\n+/u))
    .find((sentence) => atelierQuestions[key].words.test(normalized(sentence)));
}

export function originalPreferences(legacy: {
  profile?: string; material?: string; gemstone?: string; size?: string; finish?: string; personalization?: string;
}) {
  return { motif: legacy.profile, material: legacy.material, stone: legacy.gemstone, size: legacy.size,
    finish: legacy.finish, engraving: legacy.personalization };
}
