import { z } from "zod";
import { accountCartAddReceiptSchema, accountCartAddSchema } from "./account-cart.ts";
import { publicRingPackageSchema } from "./public-catalog.ts";
import { certifiedStoneView } from "./public-certified-stones.ts";
import { studioRingSchema } from "./studio-retail.ts";
import { gemstoneLimit } from "./gemstone-selection.ts";

const standardSelection = z.object({ optionId: z.uuid(), slotNumber: z.int().nonnegative() });
const designStone = z.discriminatedUnion("kind", [
  standardSelection.extend({ kind: z.literal("standard") }),
  certifiedStoneView.extend({ kind: z.literal("certified") }),
]);
export type DesignStone = z.infer<typeof designStone>;

export const cartDesignSeed = z.object({
  draftId: z.uuid(), revision: z.iso.datetime({ offset: true }), variantId: z.uuid(), targetSize: z.number().positive(),
  personalizationPackage: publicRingPackageSchema, memoryEnabled: z.boolean(), carePlan: z.boolean(),
  gemstones: z.array(designStone).max(gemstoneLimit).optional(),
  standard: standardSelection.optional(),
  certified: certifiedStoneView.optional(),
});
export const cartDesignEditor = z.object({ ring: studioRingSchema, seed: cartDesignSeed });
export const cartDesignUpdate = z.strictObject({
  draftId: z.uuid(), revision: cartDesignSeed.shape.revision, selection: accountCartAddSchema,
});
export const cartDesignUpdateReceipt = accountCartAddReceiptSchema.extend({ revision: cartDesignSeed.shape.revision }).strict();
export function confirmedCartDesignUpdate(input: unknown, draftId: string, revision: string, estimatedPrice: number) {
  const receipt = cartDesignUpdateReceipt.safeParse(input).data;
  return receipt?.draftId === draftId && receipt.estimatedPrice === estimatedPrice && Date.parse(receipt.revision) > Date.parse(revision)
    ? receipt : undefined;
}
export type CartDesignSeed = z.infer<typeof cartDesignSeed>;
