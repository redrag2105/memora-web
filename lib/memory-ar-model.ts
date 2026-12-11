import { z } from "zod";
import { gemstoneAppearanceSchema, type GemstonePreview } from "./catalog/gemstone-preview.ts";
import { studioSampleResponse } from "./catalog/studio-engraving.ts";
import { studioAssetSchema, type StudioRing } from "./catalog/studio-retail.ts";

const packageName = z.enum(["NONE", "FINGERPRINT", "SOUNDWAVE"]);
const surfaceType = z.enum(["PLANE", "CYLINDER"]);
const size = z.number().positive().max(100);
const title = z.string().trim().min(1).max(180);
const planarPlacement = z.object({
  centerUMm: z.number(), centerVMm: z.number(), widthMm: size, heightMm: size, rotationDeg: z.number(),
});
const engraving = planarPlacement.omit({ centerUMm: true }).extend({
  kind: packageName.exclude(["NONE"]), svgUrl: z.url().max(2048), expiresAt: z.iso.datetime({ offset: true }),
  surfaceType, centerUMm: z.number().optional(), centerAngleDeg: z.number().optional(), mappingVersion: title,
});
const matchedRing = z.object({
  ringItemId: z.uuid(), ringItemVersionId: z.uuid(), ringTemplateId: z.uuid(), templateVariantId: z.uuid(),
  templateCode: title.optional().catch(undefined), templateName: title.optional().catch(undefined),
  materialName: title.optional().catch(undefined), standardSize: size, targetSize: size,
  personalizationPackage: packageName,
  gemstones: z.array(z.object({ gemstoneOptionId: z.uuid(), quantity: z.int().positive().max(32), slotNumber: z.int().nonnegative().optional() })).max(32),
  engraving: engraving.optional().catch(undefined),
});
const receipt = z.object({ matched: z.boolean(), ring: matchedRing.optional().catch(undefined) });
const envelope = z.object({ data: receipt });

export function readMatchedMemoryRing(payload: unknown, ringId: string) {
  const match = receipt.safeParse(payload).data ?? envelope.safeParse(payload).data?.data;
  const ring = match?.ring;
  if (match?.matched && ring?.ringItemId === ringId) return ring;
}

// Older scan receipts contain quantities only. Use a slot assignment only when the catalog
// determines it uniquely. In a two-slot setting the same stone can legibly fill both slots.
export function resolveMemoryRingGemstones(ring: z.infer<typeof matchedRing>, catalog: StudioRing): GemstonePreview[] | undefined {
  const options = [...(catalog.standardStones ?? []), ...(catalog.certifiedOptions ?? [])]
    .filter(({ variantId }) => variantId === ring.templateVariantId);
  const groups = ring.gemstones.map(({ gemstoneOptionId, quantity, slotNumber }) => {
    const matches = options.filter((option) => option.optionId === gemstoneOptionId);
    const candidates = new Map(matches.map((option) => [option.slotNumber, option]));
    return { candidates, quantity, slotNumber };
  });
  const used = new Set<number>();
  const selected: GemstonePreview[] = [];
  for (const { candidates, quantity, slotNumber } of groups) {
    if (slotNumber === undefined) continue;
    const choice = candidates.get(slotNumber);
    if (quantity !== 1 || !choice || used.has(slotNumber)) return;
    used.add(slotNumber);
    selected.push({ ...gemstoneAppearanceSchema.parse(choice), slotNumber, name: choice.name ?? "Gemstone" });
  }
  let remaining = groups.filter(({ slotNumber }) => slotNumber === undefined);
  while (remaining.length) {
    const available = remaining.map((group) => ({
      group, choices: [...group.candidates.values()].filter((option) => !used.has(option.slotNumber)),
    }));
    if (available.some(({ group, choices }) => choices.length < group.quantity)) return;
    const forced = available.find(({ group, choices }) => group.quantity === choices.length);
    if (!forced) return;
    for (const choice of forced.choices) {
      used.add(choice.slotNumber);
      selected.push({ ...gemstoneAppearanceSchema.parse(choice), slotNumber: choice.slotNumber, name: choice.name ?? "Gemstone" });
    }
    remaining = remaining.filter((group) => group !== forced.group);
  }
  return selected;
}

export const memoryArModel = studioAssetSchema.pick({ modelUrl: true, gemstoneAnchorMetadata: true, engravingAnchor: true }).extend({
  ringId: z.uuid(), templateCode: title, name: title, material: title, size,
  kind: packageName, hasUnmappedGemstones: z.boolean(),
  gemstones: z.array(gemstoneAppearanceSchema.extend({ name: title, slotNumber: z.int().nonnegative() })).max(32),
  artwork: studioSampleResponse.extend({ placement: planarPlacement }).optional(),
});
export type MemoryArModel = z.output<typeof memoryArModel>;
