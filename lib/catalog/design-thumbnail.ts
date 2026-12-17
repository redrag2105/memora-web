import { z } from "zod";
import { gemstoneLimit } from "./gemstone-selection.ts";
import { storefrontTemplateCodeSchema } from "./public-catalog.ts";

const visualStone = z.object({ slotNumber: z.int().nonnegative(), optionId: z.uuid(), certified: z.boolean() });

export const designPreviewSchema = z.object({
  templateCode: storefrontTemplateCodeSchema.optional(),
  templateId: z.uuid().optional(),
  variantId: z.uuid(),
  stones: z.array(visualStone).max(gemstoneLimit).refine((stones) => new Set(stones.map(({ slotNumber }) => slotNumber)).size === stones.length),
}).refine(({ templateCode, templateId }) => Boolean(templateCode || templateId));
export type DesignPreviewDescriptor = z.infer<typeof designPreviewSchema>;

export function designCatalogUrl(design: DesignPreviewDescriptor) {
  const query = new URLSearchParams(design.templateCode ? [["template", design.templateCode]] : [["ring", design.templateId ?? ""]]);
  return `/api/catalog/cart-images?${query}`;
}

export function describeCartDesign(template: string | { templateId: string }, variantId: string, stones: readonly {
  slotNumber: number; gemstoneOptionId: string; certifiedGemstoneId?: string;
}[]): DesignPreviewDescriptor | undefined {
  return designPreviewSchema.safeParse({ ...(typeof template === "string" ? { templateCode: template } : template), variantId, stones: stones.map((stone) => ({
    slotNumber: stone.slotNumber, optionId: stone.gemstoneOptionId, certified: Boolean(stone.certifiedGemstoneId),
  })).sort((a, b) => a.slotNumber - b.slotNumber) }).data;
}

export function designPreviewKey(descriptor: DesignPreviewDescriptor) {
  const slots = [...descriptor.stones].sort((a, b) => a.slotNumber - b.slotNumber);
  return JSON.stringify([descriptor.templateId ?? descriptor.templateCode, descriptor.variantId, slots.map(({ slotNumber, optionId, certified }) => [slotNumber, optionId, certified])]);
}
