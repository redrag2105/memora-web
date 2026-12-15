import {
  allowsAtelierPackage, atelierGemstones,
  type AtelierForm, type AtelierFormSlug, type AtelierPackage, type AtelierSelection, type AtelierStone,
} from "./atelier-materials";

// Sample prompts for the Creative Atelier. Each is written for a published catalog model and
// describes only what that model really is: its silhouette, its anchored gemstone seats and its
// engraving surface. Nothing is generated at runtime and visitors cannot type a prompt. A prompt
// is offered only when the live catalog confirms its form, metal, package and every stone it
// names. Ideas that need models the catalog does not have yet are listed in
// docs/redesign/ATELIER_CONCEPTS.md.
export type AtelierConcept = {
  key: string;
  name: string;
  prompt: string;
  form: AtelierFormSlug;
  finish: "yellow" | "white" | "rose";
  package: AtelierPackage;
  /** Gemstone family for each seat, in seat order, matched against the catalog stone name. */
  stones: readonly string[];
};

export const atelierConcepts = [
  {
    key: "crescent-tide", name: "Crescent Tide", form: "bypass", finish: "yellow", package: "NONE", stones: ["Blue Sapphire"],
    prompt: "An open gold band that sweeps to a point, with an oval blue sapphire near the tip.",
  },
  {
    key: "two-of-us", name: "Two Stones", form: "signet-geometric", finish: "yellow", package: "NONE",
    stones: ["Lab-Grown Diamond", "Blue Sapphire"],
    prompt: "A long geometric signet with a lab-grown diamond and a blue sapphire at opposite ends.",
  },
  {
    key: "held-touch", name: "Held Touch", form: "signet-gemstone", finish: "yellow", package: "FINGERPRINT", stones: ["Blue Sapphire"],
    prompt: "A square signet engraved with a fingerprint and set with a blue sapphire at the corner.",
  },
  {
    key: "kept-voice", name: "Kept Voice", form: "bypass", finish: "rose", package: "SOUNDWAVE", stones: [],
    prompt: "A rose gold ring with two sweeping ends and a soundwave engraved along the curve.",
  },
  {
    key: "pure-line", name: "Pure Line", form: "bar", finish: "white", package: "NONE", stones: [],
    prompt: "A flat bar in white gold with a clean, unengraved face.",
  },
  {
    key: "quiet-seal", name: "Quiet Seal", form: "signet", finish: "rose", package: "FINGERPRINT", stones: [],
    prompt: "A rounded rose gold signet with a fingerprint engraved across its face.",
  },
  {
    key: "heartbeat", name: "Gold Wave", form: "bar", finish: "yellow", package: "SOUNDWAVE", stones: [],
    prompt: "A yellow gold bar with a soundwave engraved across its flat face.",
  },
] as const satisfies readonly AtelierConcept[];

/** The concept's selection from live catalog data, or nothing if any part of it is unavailable. */
export function realizeConcept(concept: AtelierConcept, forms: readonly AtelierForm[]): AtelierSelection | undefined {
  const form = forms.find(({ slug }) => slug === concept.form);
  const finish = form?.finishes.find(({ key }) => key === concept.finish);
  if (!form || !finish || !allowsAtelierPackage(form, concept.package)) return;
  const positions = atelierGemstones(form, finish.variantId);
  if (concept.stones.length > positions.length) return;
  const stones: AtelierStone[] = [];
  for (const [index, position] of positions.entries()) {
    const family = concept.stones[index];
    const stone = family ? position.standard.find(({ name }) => name.startsWith(family))
      : position.required ? position.standard[0] : undefined;
    if ((family || position.required) && !stone) return;
    if (stone) stones.push(stone);
  }
  return { form, finish, stones, package: concept.package };
}

/** Picks another offered concept at random, never the one shown now. */
export function surpriseConcept<T extends { key: string }>(offered: readonly T[], current?: string) {
  const choices = offered.filter(({ key }) => key !== current);
  return choices[Math.floor(Math.random() * choices.length)] ?? offered[0];
}

/** A short stone name for the dock: "Blue Sapphire Oval 0.70ct" → "Blue Sapphire". */
export function stoneLabel(stone: Pick<AtelierStone, "name">) {
  return stone.name.replace(/\s+\d[\d.]*\s*ct\b.*$/i, "").replace(/\s+(Oval|Round|Cushion|Princess)$/i, "");
}
