import { certifiedPricePair, distinctGemstoneChoices, gemstoneChoiceSchema, type GemstoneChoice } from "./gemstone-selection.ts";
import type { StudioGemstonePosition } from "./studio-gemstones.ts";
import { isStudioSize } from "./studio-size.ts";
import type { PublicRingPackage } from "./public-catalog.ts";

export type ConfigurationIssueKind = "incomplete" | "unknown" | "unsupported" | "unavailable" | "incompatible";
export type ConfigurationIssue = { kind: ConfigurationIssueKind; field: "variant" | "size" | "stone" | "engraving"; slotNumber?: number };

export function publishedEngravingChoice(available: readonly PublicRingPackage[], requested?: PublicRingPackage, unresolved = false) {
  if (!unresolved) return available.find((pack) => pack === requested);
}

export function reviewPresetSize(size: string, variant?: { minSize: number; maxSize: number; inStock?: boolean }) {
  if (!variant) return { kind: "unknown", field: "variant" } as const;
  if (variant.inStock === false) return { kind: "unavailable", field: "variant" } as const;
  if (!size.trim()) return { kind: "incomplete", field: "size" } as const;
  if (!isStudioSize(size, variant)) return { kind: "incompatible", field: "size" } as const;
}

export function presetStoneOption(positions: readonly StudioGemstonePosition[], stone: GemstoneChoice) {
  const slot = positions.find(({ slotNumber }) => slotNumber === stone.slotNumber);
  return stone.certifiedGemstoneId
    ? slot?.certified.find(({ optionId }) => optionId === stone.optionId)
    : slot?.standard.find(({ optionId }) => optionId === stone.optionId);
}

export function reviewPresetStones(catalogKnown: boolean, positions: readonly StudioGemstonePosition[],
  requested: readonly GemstoneChoice[], certificateRechecks: readonly number[] = []) {
  const effective: GemstoneChoice[] = [];
  const issues: ConfigurationIssue[] = [];
  if (!catalogKnown) return { requested, effective, issues: [{ kind: "unknown", field: "stone" }] as ConfigurationIssue[], requiresResolution: true };
  if (!distinctGemstoneChoices(requested)) {
    return { requested, effective, issues: [{ kind: "incompatible", field: "stone" }] as ConfigurationIssue[], requiresResolution: true };
  }
  for (const choice of requested) {
    const option = presetStoneOption(positions, choice);
    const kind = !gemstoneChoiceSchema.safeParse(choice).success || !certifiedPricePair(choice) ? "incompatible"
      : !option ? "incompatible"
        : "inStock" in option && option.inStock === false ? "unavailable"
          : choice.certifiedGemstoneId && certificateRechecks.includes(choice.slotNumber) ? "unknown" : undefined;
    if (kind) issues.push({ kind, field: "stone", slotNumber: choice.slotNumber });
    else effective.push(choice);
  }
  for (const slot of positions) {
    if (slot.required && !requested.some(({ slotNumber }) => slotNumber === slot.slotNumber)) {
      issues.push({ kind: "incomplete", field: "stone", slotNumber: slot.slotNumber });
    }
  }
  return { requested, effective, issues, requiresResolution: issues.length > 0 };
}

export function distinctCertifiedUnits(ids: readonly string[]) {
  return new Set(ids.map((id) => id.toLowerCase())).size === ids.length;
}
