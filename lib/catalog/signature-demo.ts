import { supportsDigitalSignature, validateTargetEngraving, type ApprovedRingCapability, type EngravingService } from "./mf01-configuration.ts";
import { validateSignatureText } from "./personal-signature-editor.ts";
import type { RecordingEnvelope } from "../soundwave-audio.ts";
import type { EngravingExampleKind } from "../engraving-examples.ts";
import type { PublicRingPackage } from "./public-catalog.ts";
import type { SurfaceEngraving } from "../design-geometry/surface-placements.ts";

export const demoServices = ["FINGERPRINT", "SOUNDWAVE", "TEXT"] as const;
export const serviceNames = { FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave", TEXT: "Text engraving" };
export const zoneNames = { face: "Ring face", shoulder: "Outer shoulder", inside: "Inside band" };
export const demoFonts = { serif: "Classic serif", sans: "Modern sans" };
export const demoFrames = { NATURAL: "Natural", CIRCLE: "Circle", HEART: "Heart", SQUARE: "Rounded square" };
export const demoProfiles = { gallery: "Three-zone sample", narrow: "Single-service sample" };
export const demoFees = { FINGERPRINT: 600_000, SOUNDWAVE: 500_000, TEXT: 250_000 };

type Zone = keyof typeof zoneNames;
type DemoChoice =
  | { service: "FINGERPRINT"; zone: Zone; frame: keyof typeof demoFrames; prepared: boolean; fingerprintPreference?: SurfaceEngraving["fingerprintPreference"] }
  | { service: "SOUNDWAVE"; zone: Zone; method: "now" | "later"; recording?: { blob: Blob; envelope: RecordingEnvelope }; prepared: boolean }
  | { service: "TEXT"; zone: Zone; font: keyof typeof demoFonts; text: string; prepared: boolean };
export type { DemoChoice };
export type SignatureDemo = {
  profile: keyof typeof demoProfiles;
  choices: readonly DemoChoice[];
  noEngravingSelected?: boolean;
  retainedChoices?: Partial<Record<EngravingService, DemoChoice>>;
  memory: boolean;
  focus?: EngravingExampleKind;
  styles?: Partial<Record<EngravingExampleKind, string>>;
};

const combinations = demoServices.reduce<EngravingService[][]>(
  (sets, service) => [...sets, ...sets.map((set) => [...set, service])], [[]],
);
const zones = [
  { id: "face", services: ["FINGERPRINT", "SOUNDWAVE"], styleIds: Object.keys(demoFrames) },
  { id: "shoulder", services: ["FINGERPRINT", "SOUNDWAVE", "TEXT"], styleIds: Object.keys(demoFrames), fontIds: Object.keys(demoFonts) },
  { id: "inside", services: ["SOUNDWAVE", "TEXT"], fontIds: Object.keys(demoFonts) },
] as const satisfies readonly { id: Zone; services: readonly EngravingService[]; styleIds?: string[]; fontIds?: string[] }[];
const fixtureZones = zones.map((zone) => ({ ...zone, conflictsWith: [], blockedBySlots: [] }));
const fixtureCapabilities: Record<SignatureDemo["profile"], NonNullable<ApprovedRingCapability["engraving"]>> = {
  gallery: { combinations, zones: fixtureZones },
  narrow: { combinations: combinations.filter((set) => set.length <= 1), zones: fixtureZones },
};
export const emptySignatureDemo: SignatureDemo = { profile: "gallery", choices: [], memory: false };
export function engravingKind(service?: string): EngravingExampleKind | undefined {
  if (service === "FINGERPRINT") return "fingerprint";
  if (service === "SOUNDWAVE") return "soundwave";
}

export function demoPreviewKinds(state: SignatureDemo, supported: readonly PublicRingPackage[]) {
  const selected = demoServices.filter((service) => state.choices.some((choice) => choice.service === service));
  const ordered = [...selected.filter((service) => service !== "TEXT" && supported.includes(service)),
    ...selected.filter((service) => service === "TEXT" || !supported.includes(service))];
  return ordered.flatMap((service) => engravingKind(service) ?? []);
}

export function demoLivePackage(state: SignatureDemo, supported: readonly PublicRingPackage[]): PublicRingPackage | undefined {
  if (!state.choices.length) return state.noEngravingSelected && supported.includes("NONE") ? "NONE" : undefined;
  if (state.choices.length !== 1) return undefined;
  const [choice] = state.choices;
  if (choice.service === "TEXT" || !supported.includes(choice.service) ||
      choice.zone !== newDemoChoice(choice.service).zone) return undefined;
  if (choice.service === "SOUNDWAVE" && choice.method === "now") return undefined;
  return choice.service;
}

export function demoCatalogReturnPackage(state: SignatureDemo, supported: readonly PublicRingPackage[]) {
  const direct = demoLivePackage(state, supported);
  if (direct) return direct;
  // The catalog can carry a single package. Leave ambiguous combinations for explicit review.
  const compatible = state.choices.flatMap((choice) => demoLivePackage({ ...state, choices: [choice] }, supported) ?? []);
  return compatible.length === 1 ? compatible[0] : undefined;
}

export function signatureDemoZones(service: EngravingService) {
  return zones.filter((zone) => zone.services.some((supported) => supported === service)).map(({ id }) => id);
}

export function newDemoChoice(service: EngravingService): DemoChoice {
  switch (service) {
    case "FINGERPRINT": return { service, zone: "face", frame: "NATURAL", prepared: false };
    case "SOUNDWAVE": return { service, zone: "shoulder", method: "later", prepared: false };
    case "TEXT": return { service, zone: "inside", font: "serif", text: "", prepared: false };
  }
}

export function demoMemoryEligible(choices: SignatureDemo["choices"]) {
  return supportsDigitalSignature(choices.map(({ service }) => service));
}

export function replaceDemoChoices(state: SignatureDemo, choices: SignatureDemo["choices"]): SignatureDemo {
  const retainedChoices = { ...state.retainedChoices };
  for (const choice of state.choices) {
    if (!choices.some(({ service }) => service === choice.service)) retainedChoices[choice.service] = choice;
  }
  for (const { service } of choices) delete retainedChoices[service];
  return { ...state, choices, retainedChoices, noEngravingSelected: !choices.length && (state.choices.length > 0 || state.noEngravingSelected),
    memory: state.memory && demoMemoryEligible(choices) };
}

export function replaceDemoChoice(state: SignatureDemo, choice: DemoChoice): SignatureDemo {
  return replaceDemoChoices(state, state.choices.map((current) => current.service === choice.service ? choice : current));
}

export const demoTextLimit = 18;
const originalEngravingTextStorageLimit = 160;
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
export function demoTextCount(value: string) {
  return Array.from(graphemes.segment(value)).length;
}

export function validateDemoText(choice: Extract<DemoChoice, { service: "TEXT" }>) {
  return validateSignatureText(choice.text, { zoneId: choice.zone, fontId: choice.font }, {
    zoneId: choice.zone, fontId: choice.font, maxGraphemes: demoTextLimit,
    allowsGrapheme: (value) => /^[\p{Script=Latin}\p{Mark}0-9 .,&'’!?-]+$/u.test(value),
  });
}

export function inspectOriginalEngravingText(value: string, zone: Zone, font: keyof typeof demoFonts) {
  const normalized = value.normalize("NFC").replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  // A line break occupies the same grapheme budget as the space used for glyph validation.
  const text = lines.join(" ");
  const count = demoTextCount(text);
  const { state } = validateDemoText({ service: "TEXT", zone, font, text, prepared: false });
  return { count, state: count > demoTextLimit ? "too-long" as const
    : normalized.length > originalEngravingTextStorageLimit ? "too-complex" as const
    : lines.length > 2 || lines.length === 2 && lines.some((line) => !line.trim()) ? "lines" as const : state };
}

export function signatureDemoIssues(state: SignatureDemo) {
  const issues = validateTargetEngraving({
    state: "selected",
    services: state.choices.map((choice) => ({
      service: choice.service,
      zoneId: choice.zone,
      ...(choice.service === "TEXT" && { fontId: choice.font }),
      ...(choice.service === "FINGERPRINT" && { styleId: choice.frame }),
    })),
  }, [], fixtureCapabilities[state.profile]);
  if (!issues.length) return {};
  return Object.fromEntries(state.choices.flatMap((choice) => {
    if (issues.some(({ kind }) => kind === "unsupported")) {
      return [[choice.service, "This fixture supports one engraving at a time. Remove a service or use the three-zone sample."]];
    }
    const other = state.choices.find((item) => item.service !== choice.service && item.zone === choice.zone);
    if (other) return [[choice.service, `${serviceNames[other.service]} also uses ${zoneNames[choice.zone].toLowerCase()}. Choose a different zone.`]];
    if (!signatureDemoZones(choice.service).includes(choice.zone)) return [[choice.service, "Choose a zone supported by this service."]];
    return [];
  })) as Partial<Record<EngravingService, string>>;
}

export function demoSignatureStatus(choice: DemoChoice) {
  if (!choice.prepared) return choice.service === "TEXT" ? "Selected · Setup pending" : "Selected · Sample preview";
  if (choice.service === "FINGERPRINT") return "Preview prepared · In-store capture after first deposit";
  if (choice.service === "SOUNDWAVE") return choice.method === "later"
    ? "Deferred · Record after first deposit" : choice.recording ? "Recording prepared in this tab" : "Selected · Recording pending";
  return "Text preview prepared in this tab";
}

export function signatureDemoEstimate(state: SignatureDemo) {
  const total = state.choices.reduce((amount, { service }) => amount + demoFees[service], 7_200_000);
  const prepared = Boolean(state.choices.length || state.noEngravingSelected) && state.choices.every((choice) => choice.prepared &&
    (choice.service !== "TEXT" || validateDemoText(choice).state === "valid") &&
    (choice.service !== "SOUNDWAVE" || choice.method === "later" || Boolean(choice.recording)));
  return { total, ready: prepared && !Object.keys(signatureDemoIssues(state)).length };
}
