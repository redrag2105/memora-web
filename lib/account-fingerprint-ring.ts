import { z } from "zod";
import { storefrontTemplateCodeSchema } from "./catalog/public-catalog.ts";

export const fingerprintStudioRing = z.object({
  itemNo: z.int().positive(), versionId: z.uuid(), templateId: z.uuid(),
  templateCode: storefrontTemplateCodeSchema, variantId: z.uuid(),
  name: z.string().min(1).max(500), material: z.string().min(1).max(500),
  gemstones: z.array(z.object({ slotNumber: z.int().nonnegative(), optionId: z.uuid(),
    name: z.string().min(1).max(500), certified: z.boolean() })).max(50),
});
