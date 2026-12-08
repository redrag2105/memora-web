import { z } from "zod";
import { accountCartAddSchema } from "./account-cart.ts";
import { publicRingPackageSchema } from "./public-catalog.ts";
import { certifiedStoneView } from "./public-certified-stones.ts";
import { studioRingSchema } from "./studio-retail.ts";

export const cartDesignSeed = z.object({
  draftId: z.uuid(), revision: z.iso.datetime({ offset: true }), variantId: z.uuid(), targetSize: z.number().positive(),
  personalizationPackage: publicRingPackageSchema, memoryEnabled: z.boolean(), carePlan: z.boolean(),
  standard: z.object({ optionId: z.uuid(), slotNumber: z.int().nonnegative() }).optional(),
  certified: certifiedStoneView.optional(),
});
export const cartDesignEditor = z.object({ ring: studioRingSchema, seed: cartDesignSeed });
export const cartDesignUpdate = z.strictObject({
  draftId: z.uuid(), revision: cartDesignSeed.shape.revision, selection: accountCartAddSchema,
});
export type CartDesignSeed = z.infer<typeof cartDesignSeed>;
